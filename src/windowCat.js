// Stagger the two outings. Waypoints are contact points for the paws, in
// metres in Three's Y-up coordinate system. Everything is sampled by time:
// looking away midway through a jump never freezes the cat in mid-air.
import { MathUtils } from 'three'

const { PI, sin, cos, atan2, hypot } = Math
const { lerp, smoothstep, clamp } = MathUtils
const turn = 2 * PI
const playTime = 62
export const outingInterval = playTime + 53
export const hutArrival = playTime + 7
export const napPreview = playTime + 22
const tunnelZ = -6.465
const sofa = [-2.431, .477, tunnelZ]
const green = [-2.669, 1.625, -5.217]
const windowTree = [-2.669, 1.363, -7.814]
const floor = (x,z) => [x,0,z]

// Precompute cubic coefficients and distance along each curve for footfall
// timing. Sampling by absolute time also works after a long offscreen pause.
function run(knots, strideLength = .61) {
  const legs = []
  let duration=0, distance=0
  for (let i=1;i<knots.length;i++) {
    const [,x,z,vx,vz]=knots[i-1], [dt,x1,z1,ux,uz]=knots[i]
    const ax=3*(x1-x)/dt-2*vx-ux, az=3*(z1-z)/dt-2*vz-uz
    const bx=ux-vx-2*ax, bz=uz-vz-2*az
    const arc=[distance]
    for (let j=0;j<16;j++) {
      const u=(j+.5)/16
      distance+=hypot(vx+u*(2*ax+u*bx),vz+u*(2*az+u*bz))*dt/16
      arc.push(distance)
    }
    legs.push({start:duration,dt,x,z,vx,vz,ax,az,bx,bz,arc})
    duration+=dt
  }
  function sample(t,root,state) {
    let i=legs.length-1
    while (i && legs[i].start>t) i--
    const {start,dt,x,z,vx,vz,ax,az,bx,bz,arc}=legs[i]
    const u=clamp((t-start)/dt,0,1), k=Math.min(15,Math.floor(16*u))
    const p=root.position
    p.x=x+dt*u*(vx+u*(ax+u*bx/3))
    p.z=z+dt*u*(vz+u*(az+u*bz/3))
    const dx=vx+u*(2*ax+u*bx), dz=vz+u*(2*az+u*bz)
    root.rotation.y=atan2(dx,dz)
    state.phase+=lerp(arc[k],arc[k+1],16*u-k)/strideLength
    state.stride=smoothstep(Math.min(t,duration-t),0,.105)
    state.bank=clamp((dx*(az+u*bz)-dz*(ax+u*bx))*.08/dt,-.14,.14)*state.stride
    state.pitch=.075*sin(turn*state.phase)*state.stride
  }
  return {duration,sample,distance}
}

// Snowball circles the tunnel in the open strips around it. Each knot
// gives seconds from the last point, X, Z, then velocity in m/s.
const lap = run([
  [0,-1.826,-5.903,1.52,.32],
  [.67,-.30,-5.861,2.48,0],
  [.42,.402,-6.29,.16,-1.7],
  [.46,-.112,-7.043,-1.92,-.42],
  [.72,-1.726,-7.041,-1.34,.38],
  [.38,-1.903,-6.225,.15,1.79],
  [.32,-1.5,-5.90,2.14,.08],
  [.61,-.142,-5.819,1.91,-.03],
  [.36,.378,-6.128,.015,-1.46],
  [.46,-.433,tunnelZ,-.36,0]
])

// The open door is along the near wall. Follow the same clear strip back
// between the desk and bed, reversing the tangents as well as the points.
const hall = floor(-.39,-5.404)
const mat = floor(2.42,-7.39)
const den = [2.502,.056,-7.94]
const cushion = [2.49,.4565,-7.99]
const crossing = [
  [0,hall[0],hall[2],.44,0],
  [1.52,.86,-5.34,1.04,0],
  [1.05,1.884,-5.344,.86,-.16],
  [.83,2.298,-5.871,.12,-.87],
  [1.16,2.323,-6.965,.06,-.88],
  [.91,mat[0],mat[2],0,-.18]
]
const inbound = run(crossing,.383)
const outbound = run(crossing.map(([,x,z,vx,vz],i) =>
  [crossing[i+1]?.[0] ?? 0,x,z,-vx,-vz]).reverse(),.383)

// Lay out the path and the turns once. A pause before each jump gives the
// legs time to gather and the head time to line up with the landing.
function route(home, ninja, spot) {
  const start = [home.x, home.y, home.z]
  const inside = spot === 'inside'
  let time = spot ? (inside ? .8 : 7.35) : (ninja ? 27 : 3)
  let at = start, yaw = home.yaw, phase = 0
  const steps = []
  const aim = p => atan2(p[0]-at[0], p[2]-at[2])
  function step(duration, to, angle, kind, beats = 0) {
    const delta = atan2(sin(angle-yaw),cos(angle-yaw))
    steps.push({ at, to, yaw, delta, kind, phase, beats, time, duration })
    at = to
    time += duration
    phase += beats
    yaw += delta
  }
  function wait(seconds, sniff = false) {
    step(seconds,at,yaw,sniff ? 'sniff' : 'rest')
  }
  function face(angle) {
    const theta = Math.abs(atan2(sin(angle-yaw),cos(angle-yaw)))
    if (theta > .001) step(.16+.23*theta,at,angle,'turn',theta*.78)
  }
  function walk(to, seconds, kind = 'walk') {
    face(aim(to))
    step(seconds,to,yaw,kind,hypot(to[0]-at[0],to[2]-at[2])/.383)
  }
  function jump(to, seconds) {
    face(aim(to))
    wait(.27)
    step(seconds,to,yaw,'jump')
    wait(.22)
  }
  const entry = floor(-.433,tunnelZ), exit = floor(-1.872,tunnelZ)
  const corner = [-1.60,home.y,-4.666]
  const sling = floor(-.593,-7.02)
  wait(.72)
  if (ninja) {
    walk(corner,.57)
    jump(hall,.70)
  } else {
    jump(sling,.63)
  }
  if (spot) {
    // Stagger the narrow passage in both directions. The first arrival
    // takes the lower bunk and waits until the jumper is well on the way out.
    if (!ninja) walk(hall,1.96)
    face(PI/2)
    step(inbound.duration,mat,PI,'inbound',inbound.distance/.383)
    wait(.56,true)
    if (inside) {
      // Sniff the doorway, turn in the open, then back in under the lintel.
      face(-.176)
      step(1.26,den,-.06,'back',-1.22)
    } else {
      jump(cushion,.486)
      face(-.27)
    }
    step((inside ? 39 : 32)-time,at,yaw,'nap')
    if (inside) {
      step(.94,mat,-.176,'emerge',1.22)
    } else {
      jump(mat,.486)
    }
    face(0)
    step(outbound.duration,hall,-PI/2,'outbound',outbound.distance/.383)
  } else {
    if (ninja) {
      walk(floor(-.158,-2.274),3.23)
      wait(.77,true)
      walk(entry,3.94)
    } else {
      walk(entry,1.13)
      wait(.48,true)
    }
    walk(exit,1.48,'run')
    jump(sofa,.52)
    wait(ninja ? .86 : 1.34,true)
    jump(green,.66)
    face(2.18)
    wait(ninja ? 2.4 : 1.45)
    jump(sofa,.66)
    wait(.44)
    if (!ninja) {
      jump(floor(-1.826,-5.903),.54)
      face(atan2(1.52,.32))
      step(lap.duration,entry,-PI/2,'lap',lap.distance/.61)
      walk(exit,1.21,'run')
      jump(sofa,.52)
      jump(windowTree,.63)
      face(.99)
      wait(2.77)
      jump(sofa,.63)
      wait(.44)
    }
    jump(floor(-1.922,tunnelZ),.56)
    walk(entry,1.41,'run')
    if (ninja) walk(hall,1.48)
  }
  if (ninja) {
    jump(corner,.70)
    walk(start,.57)
  } else {
    walk(sling,spot ? 1.96 : 1.25)
    jump(start,.63)
  }
  face(home.yaw)
  wait(.76)
  return { steps, end:time, inside }
}

// Sample the root before culling. Only visible cats need their bones posed.
export function windowCat(root, home) {
  const ninja = home.seated
  const play = route(home,ninja)
  const lower = route(home,ninja,'inside')
  const upper = route(home,ninja,'roof')
  const state = { sample, moving:false, perch:1, lift:0, stand:0, stride:0, phase:0,
    sprint:false, bank:0, curl:0, sill:0, nap:0, fold:0, air:0, pitch:0, sniff:0, crouch:0, tuck:0, seated:ninja }

  function sample(time) {
    const elapsed = time % outingInterval
    const swap = Math.floor(time / outingInterval) % 2 === 1
    const bedroom = elapsed >= playTime
    const t = bedroom ? elapsed-playTime : elapsed
    const { steps, end, inside } = bedroom ? (swap === ninja ? lower : upper) : play
    const start = steps[0].time
    const p = root.position
    state.moving = state.sprint = false
    state.seated = ninja
    state.nap = state.fold = state.sill = 0
    state.bank = state.curl = state.air = state.stride = state.pitch = state.sniff = state.crouch = state.tuck = 0
    if (t <= start || t >= end) {
      state.perch = ninja ? 0 : 1
      p.set(home.x,home.y,home.z)
      root.rotation.y = home.yaw
      state.lift = state.stand = state.phase = 0
      return
    }
    const stand = smoothstep(t,start,start+.7)*(1-smoothstep(t,end-.74,end))
    let i = 0
    while (steps[i+1] && steps[i+1].time <= t) i++
    const { at, to, yaw, delta, time:since, duration, kind, phase, beats } = steps[i]
    const u = (t-since)/duration
    const jump = kind==='jump'
    const q = jump ? u : smoothstep(u,0,1)
    p.set(lerp(at[0],to[0],q), lerp(at[1],to[1],q), lerp(at[2],to[2],q))
    root.rotation.y = yaw+delta*q
    state.phase = phase+beats*q
    state.sprint = kind==='lap'
    state.stand = stand
    state.moving = kind!=='rest' || stand<1
    if (kind==='inbound' || kind==='outbound' || kind==='lap') {
      state.phase = phase
      const path = kind==='lap' ? lap : kind==='inbound' ? inbound : outbound
      path.sample(t-since,root,state)
    } else if (kind==='nap') {
      state.nap = smoothstep(Math.min(t-since,duration-(t-since)),0,1.1)
      state.stand = 1-state.nap
      state.seated = false
      state.moving = state.nap < 1
    } else if (jump) {
      p.y += 4.905*duration*duration*u*(1-u)
      state.air = sin(PI*u)
      state.pitch = state.air*(to[1]>at[1] ? -.57 : .54)
    } else if (kind==='sniff') state.sniff=sin(PI*u)**2
    else if (beats) {
      state.stride = smoothstep(u,0,.18)*smoothstep(1-u,0,.18)*(kind==='turn' ? .37 : 1)
    }

    // Keep heels, ears and the trailing tail clear of the 36 cm bore.
    state.curl = smoothstep(-p.x,1.59,1.77)*(1-smoothstep(p.y,.21,.54))
    if (kind==='run') {
      const d = p.x * Math.sign(to[0]-at[0])
      const mid = -1.304*Math.sign(to[0]-at[0])
      state.crouch = smoothstep(d-mid,-.81,-.58)*smoothstep(mid-d,-.56,-.43)
      state.tuck = to[0]>at[0] ? smoothstep(p.x,-1.822,-1.68)*smoothstep(1-u,0,.135) :
        smoothstep(u,0,.19)
      const out = to[0]>at[0] ? smoothstep(mid-d,-.66,-.58) : smoothstep(mid-d,-.567,-.527)
      p.y += .045*smoothstep(d-mid,-.65,-.53)*out
    }
    if (steps[i-1]?.kind==='run' && at[0]<-1.8) state.tuck=1-smoothstep(t-since,0,.19)
    if (bedroom) {
      // Fold the tail around the flank before turning. Keep the head low
      // through the small door and lift onto the pad as the first feet cross.
      state.fold = smoothstep(-p.z,6.97,7.38)*smoothstep(p.x,2.15,2.3)
      if (inside) {
        state.crouch = smoothstep(-p.z,7.33,7.72)*state.stand
        if (kind==='back' || kind==='emerge') {
          p.y = den[1]*smoothstep(-p.z,7.55,7.66)
          // The front paws stay on the floor until they reach the sill.
          state.sill = 100*p.y*(1-smoothstep(-p.z,7.76,7.85))
        }
      }
    }
    // Compress just before takeoff and absorb the landing before turning.
    const launch = steps[i+1]?.kind==='jump' ? duration*(1-u) : jump ? -u*duration : 1
    const land = steps[i-1]?.kind==='jump' ? u*duration : jump ? (u-1)*duration : 1
    const compression = (1-smoothstep(launch,.055,.27))*smoothstep(launch,-.09,.055)
      + smoothstep(land,-.06,.061)*(1-smoothstep(land,.061,.22))
    state.moving ||= compression>0
    state.perch = smoothstep(p.y,1.01,1.132)
    state.lift = 10.6*state.stand - 5.4*compression - 6.6*state.crouch +
      .52*cos(2*turn*state.phase)*state.stride
  }
  return state
}

// Local skeleton units are centimetres. A four-beat gait alternates a
// weight-bearing stance with a quicker forward swing and a soft paw lift.
export function walkPaws(legs, state, alignLeg) {
  const { stand, stride, phase, air, pitch, lift } = state
  const sit = state.seated ? 1-stand : 0
  for (const leg of legs) {
    const { side, front, thigh, shin, foot } = leg
    const perch = state.perch*stand
    const x = side*lerp(front ? 4.86 : 5.97,4.38,perch)
    const z = (front ? 9.3 : -10)*(1-.39*perch)
    const rest = (front ? state.seated ? 0 : 5.8+side : 6)*(1-stand)
    // A sprint pairs the forefeet and shortens their ground contact.
    const step = (phase+(front ? state.sprint ? .42 : .23 : 0)+(side>0 ? state.sprint ? .095 : .5 : 0))%1
    const stance = state.sprint ? .32 : .56
    const swing = Math.max(0,(step-stance)/(1-stance))
    const reach = (step<stance ? stance/2-step : stance*(smoothstep(swing,0,1)-.5))*
      (state.sprint ? 61 : 38.3)*stride
    const height = (state.sprint ? 5.1 : 3.8)*sin(PI*swing)**2*stride
    const hip = 8.43+lift-z*pitch+sit*(front ? 11.4 : .55)
    const paw = 2.24+.45*(stand+sit)+height+air*(front ? 8.1 : 8.5)-z*pitch*.57*air
      - (front ? state.sill : 0)
    const forward = rest+reach*(1-.82*state.perch)*(1-.51*state.crouch)+(front ? 7.2 : -5.8)*air
    thigh.position.set(x,hip,z)
    const knee = lerp(lerp(paw,hip,.45)-.5, front ? 10.6 : 4.52, sit)
    shin.position.set(x,knee,z+.44*forward+(front ? -2.4 : 3.8)*stand)
    foot.position.set(x,paw,z+forward)
    foot.rotation.x = air*(front ? -.18 : .57)
    alignLeg(thigh,shin,foot)
  }
}
