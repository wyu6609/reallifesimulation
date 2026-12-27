// Snowball's short circuit of the clear rug-sized space between the desk,
// dining chair and kitchen. Coordinates are metres in the Y-up scene.
import { MathUtils } from 'three'

const { PI, sin, cos, atan2, hypot } = Math
const { lerp, smoothstep } = MathUtils
const floorX = -1.36, floorZ = -6.618
const turn = 2 * PI
const width = .343, depth = .6
const down = 6.4, flight = .66, walkStart = 7.44, walkEnd = 14.2, up = 15.94

// Estimate arc length once. Footfalls follow distance instead of elapsed
// seconds, so the paws slow down with the body on the tight corners.
const arc = new Float32Array(65)
for (let i = 1; i <= 64; i++) {
  const mid = (i - .5) * turn / 64
  arc[i] = arc[i-1] + hypot(width * sin(mid), depth * cos(mid)) * turn / 64
}

// Sample the root before culling. Only visible cats need their bones posed.
export function windowCat(root, home) {
  const heading = atan2(floorX-home.x, floorZ-home.z)
  const s = sin(heading), c = cos(heading)
  const state = { sample, moving:false, perch:1, lift:0, stand:0, stride:0, phase:0, air:0, pitch:0, sniff:0 }

  function sample(time) {
    const t = time % 33
    const p = root.position
    state.moving = t > 5 && t < 18.35
    if (!state.moving) {
      state.perch = 1
      p.set(home.x,home.y,home.z)
      root.rotation.y = home.yaw
      state.lift = state.stand = state.stride = state.phase = state.air = state.pitch = state.sniff = 0
      return
    }
    const stand = smoothstep(t,5,5.85)*(1-smoothstep(t,17.63,18.35))
    const jump = t <= down + flight ? down : up
    const rising = jump === up
    const launch = smoothstep(t,jump-.36,jump-.085)*(1-smoothstep(t,jump-.085,jump+.08))
    const land = smoothstep(t,jump+flight-.07,jump+flight+.09)*(1-smoothstep(t,jump+flight+.09,jump+flight+.36))
    state.air = state.stride = state.phase = state.pitch = state.sniff = 0
    state.stand = stand
    if (t < down || t > up+flight) {
      // Rise and pivot before the drop, then settle onto the same cushion.
      const turnTime = t < down ? smoothstep(t,5.36,6.13) : smoothstep(t,16.89,17.99)
      root.rotation.y = t < down ? lerp(home.yaw,heading,turnTime) : lerp(heading+PI,home.yaw,turnTime)
      p.set(home.x,home.y,home.z)
      state.stride = .24*sin(PI*turnTime)
      state.phase = 2*turnTime
    } else if (t <= down+flight || t >= up) {
      const u = (t-jump)/flight
      const q = rising ? 1-u : u
      // Ballistic vertical velocity with distinct takeoff and landing heights.
      p.set(lerp(home.x,floorX,q), home.y*(1-q)+.5*9.81*flight*flight*q*(1-q), lerp(home.z,floorZ,q))
      root.rotation.y = rising ? heading+PI : heading
      state.air = sin(PI*u)
      state.pitch = state.air*(rising ? -.57 : .54)
    } else {
      const u = smoothstep(t,walkStart,walkEnd)
      const angle = u*turn
      const x = width*(1-cos(angle)), z = depth*sin(angle)
      p.set(floorX+c*x+s*z,0,floorZ-s*x+c*z)
      const pivot = smoothstep(t,walkEnd,up-.32)
      const yaw = atan2(width*sin(angle),depth*cos(angle))
      root.rotation.y = heading + yaw + (angle>PI ? turn : 0) - PI*pivot
      const k = Math.min(63,Math.floor(64*u))
      state.phase = lerp(arc[k],arc[k+1],64*u-k)/.383 + 3*pivot
      state.stride = smoothstep(t,walkStart,walkStart+.46)*(1-smoothstep(t,walkEnd-.46,walkEnd))+.6*sin(PI*pivot)
      state.sniff = smoothstep(u,.29,.44)*(1-smoothstep(u,.52,.68))
    }
    // Shift weight toward the clear front of the sling. Keep the crown
    // and rising tail clear of the upper bed during the pivot.
    state.perch = smoothstep(p.y,.72,1.12)
    p.z += .024*stand*state.perch
    state.lift = 10.6*stand - 5.4*(launch+land) + .52*cos(2*turn*state.phase)*state.stride
  }
  return state
}

// Local skeleton units are centimetres. A four-beat gait alternates a
// weight-bearing stance with a quicker forward swing and a soft paw lift.
export function walkPaws(legs, state, alignLeg) {
  const { stand, stride, phase, air, pitch, lift } = state
  for (const leg of legs) {
    const { side, front, thigh, shin, foot } = leg
    const x = side*(front ? 4.86 : 5.97), z = front ? 9.3 : -10
    const rest = (front ? 5.8+side : 6)*(1-stand)
    const step = (phase+(front ? .23 : 0)+(side>0 ? .5 : 0))%1
    const swing = Math.max(0,(step-.56)/.44)
    const reach = (step<.56 ? .28-step : .56*(smoothstep(swing,0,1)-.5))*38.3*stride
    const height = 3.8*sin(PI*swing)**2*stride
    const hip = 8.43+lift-z*pitch
    const paw = 2.24+.45*stand+height+air*(front ? 6.7 : 7.4)-z*pitch*.57
    const forward = rest+reach*(1-.72*state.perch)+(front ? 7.2 : -5.8)*air
    thigh.position.set(x,hip,z)
    shin.position.set(x,lerp(paw,hip,.45)-.5, z+.44*forward+(front ? -2.4 : 3.8)*stand)
    foot.position.set(x,paw,z+forward)
    foot.rotation.x = air*(front ? -.18 : .57)
    alignLeg(thigh,shin,foot)
  }
}
