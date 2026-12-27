// Snowball's route uses Three.js coordinates in metres. Tangents are velocities
// in m/s so the paws, heading and banking follow the same path at any frame rate.
import { MathUtils } from 'three'

const { PI, sin, cos, atan2, hypot } = Math
const { lerp, smoothstep, clamp } = MathUtils
const turn = 2*PI
const green = [-2.669,1.674,-5.217], seat = [-2.41,.444,-6.35], tan = [-2.669,1.412,-7.814]
const start = [-.34,0,-6.23], spring = [-1.86,0,-6.30]
const landing = [-1.75,0,-5.965], finish = [-.49,0,-6.121]

// Seconds since last knot, X, Z, dX, dZ. The long straight passes through
// the open tube, leaving room to turn in the strip beside the sofa.
const pass = [
  [.26, .04,-5.87, 1.55,.34],
  [.24, .315,-6.05, .38,-1.61],
  [.25, .245,-6.458, -.86,-1.18],
  [.26, -.19,-6.60, -2.54,0],
  [.45, -1.45,-6.60, -2.41,0]
]
const straight = [.56, .04,-5.87, 1.55,.34]

function heading(a,b) {
  return atan2(b[0]-a[0],b[2]-a[2])
}

// Precompute cubic coefficients and distance along each curve for footfall
// timing. Sampling by absolute time also works after a long offscreen pause.
function run(knots,reverse=false) {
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
    state.phase=lerp(arc[k],arc[k+1],16*u-k)/.61
    state.stride=smoothstep(Math.min(t,duration-t),0,.105)
    state.bank=clamp((dx*(az+u*bz)-dz*(ax+u*bx))*.08/dt,-.14,.14)*state.stride
    // Lower the whole gait and trail the tail while passing the rims.
    state.tube=smoothstep(p.x,-1.86,-1.59)*(1-smoothstep(p.x,-.60,-.21))*
      (1-smoothstep(Math.abs(p.z+6.60),.12,.46))
    // Let the tip follow the centre line until it has cleared the far ring.
    state.trail=(1-smoothstep(p.x,-1.55,-1.45))*(1-smoothstep(Math.abs(p.z+6.60),.04,.215))
    state.curl=(reverse ? -1.15 : clamp(atan2(-dz,-dx),-1.15,1.15))*state.trail
    if(reverse) state.trail=Math.max(state.trail,smoothstep(p.x,-.65,-.5)*
      (1-smoothstep(p.x,-.3,-.12))*(1-smoothstep(Math.abs(p.z+6.60),.12,.32)))
    p.y=.037*state.tube
    state.pitch=.075*sin(turn*state.phase)*state.stride
  }
  return {duration,sample}
}

const chase=run([
  [0,start[0],start[2],1.23,2.04], ...pass,
  [.21,-1.82,-6.53,-.64,.87],
  [.29,-1.83,-6.061,.65,1.14],
  [.30,-1.33,-5.847,2.47,.08],
  straight,...pass.slice(1),
  [.316,spring[0],spring[2],-1.093,1.46]
])
const sprint=run([
  [0,landing[0],landing[2],1.32,2.65],
  [.21,-1.33,-5.801,2.47,.08],
  straight,
  [.38,.296,-6.245,.095,-1.9],
  [.425,.02,-7.04,-1.61,-.765],
  [.404,-.89,-7.072,-2.6,.049],
  [.38,-1.736,-7.03,-1.259,.35],
  [.21,-1.93,-6.823,.05,1.343],
  [.21,-1.71,-6.60,1.763,0],
  [.65,-.125,-6.60,2.068,0],
  [.31,.272,-6.375,.30,1.365],
  [.32,.139,-5.947,-1.628,.56],
  [.39,finish[0],finish[2],-.94,-2.08]
],true)

export function windowCat(root,home) {
  const bed=[home.x,home.y,home.z]
  const state={sample,moving:false,perch:1,lift:0,stand:0,stride:0,phase:0,
    air:0,pitch:0,sniff:0,tube:0,bank:0,trail:0,curl:0}
  const spans=[]
  let end=3.3
  function add(duration,pose) {
    spans.push({start:end,duration,pose})
    end+=duration
  }
  function pivot(point,from,to,duration) {
    const angle=atan2(sin(to-from),cos(to-from))
    add(duration,(u)=>{
      const q=smoothstep(u,.21,.79)
      root.position.fromArray(point)
      root.rotation.y=from+angle*q
      state.perch=1
      state.stride=.35*sin(PI*q)
      state.phase=q*3
      state.sniff=sin(PI*u)**2
    })
  }
  function jump(a,b,duration) {
    const yaw=heading(a,b)
    add(duration,(u)=>{
      // Different launch and landing elevations share one gravity term.
      const y=lerp(a[1],b[1],u)+.5*9.81*duration*duration*u*(1-u)
      root.position.set(lerp(a[0],b[0],u),y,lerp(a[2],b[2],u))
      root.rotation.y=yaw
      state.air=sin(PI*u)
      state.pitch=state.air*((a[1]<b[1]?-.43:.38)+.66*(u-.5))
      state.perch=(a[1] ? 1-smoothstep(u,0,.28) : 0)+(b[1] ? smoothstep(u,.72,1) : 0)
    })
  }
  function dash(curve) {
    add(curve.duration,(_,t)=>curve.sample(t,root,state))
  }

  pivot(bed,home.yaw,heading(bed,start),.95)
  jump(bed,start,.68)
  dash(chase)
  jump(spring,green,.74)
  pivot(green,heading(spring,green),heading(green,seat),1.9)
  jump(green,seat,.675)
  pivot(seat,heading(green,seat),heading(seat,tan),.33)
  jump(seat,tan,.65)
  pivot(tan,heading(seat,tan),heading(tan,landing),1.9)
  jump(tan,landing,.698)
  dash(sprint)
  jump(finish,bed,.72)
  pivot(bed,heading(finish,bed),home.yaw,1.2)

  function sample(time) {
    const t=time%27, p=root.position
    state.moving=t>spans[0].start && t<end
    state.stride=state.phase=state.air=state.pitch=state.sniff=state.tube=state.bank=state.trail=state.curl=0
    if (!state.moving) {
      p.fromArray(bed)
      root.rotation.y=home.yaw
      state.perch=1
      state.lift=state.stand=state.crouch=0
      return
    }
    let i=spans.length-1
    while(i && t<spans[i].start) i--
    const {start,duration,pose}=spans[i], elapsed=t-start
    state.perch=0
    pose(elapsed/duration,elapsed)
    state.stand=smoothstep(t,spans[0].start,spans[0].start+.54)*smoothstep(end-t,0,.54)
    // Load the hindquarters before takeoff and absorb each landing.
    const airborne=state.air>0
    const edge=airborne ? Math.min(elapsed,duration-elapsed) : -Math.min(elapsed,duration-elapsed)
    const crouch=smoothstep(edge,-.23,-.045)*(1-smoothstep(edge,-.045,.12))
    state.crouch=crouch
    state.lift=(10.6-5.3*crouch)*state.stand-5.2*state.tube+
      1.45*sin(turn*state.phase)*state.stride
  }
  return state
}

// Short paired contacts, led by the front paws, alternate with the hind
// push. In flight the front paws reach forward and the hind legs tuck up.
export function walkPaws(legs, state, alignLeg) {
  const {stand,stride,phase,air,pitch,lift}=state
  for(const leg of legs) {
    const {side,front,thigh,shin,foot}=leg
    const x=side*(front ? 4.86 : 5.97), z=front ? 9.3 : -10
    const rest=(front ? 5.8+side : 6)*(1-stand)
    const step=(phase+(front ? .42 : 0)+(side>0 ? .095 : 0))%1
    const swing=Math.max(0,(step-.32)/.68)
    const reach=(step<.32 ? .16-step : .32*(smoothstep(swing,0,1)-.5))*61*stride
    const height=5.1*sin(PI*swing)**2*stride
    const hip=8.43+lift-z*pitch
    const paw=2.24+.45*stand+height+air*(front ? 6.7 : 7.4)-z*pitch*.57*air
    const forward=rest+reach*(1-.72*state.perch)+(front ? 7.2 : -5.8)*air
    thigh.position.set(x,hip,z)
    shin.position.set(x,lerp(paw,hip,.45)-.5,z+.44*forward+(front ? -2.4 : 3.8)*stand)
    foot.position.set(x,paw,z+forward)
    foot.rotation.x=air*(front ? -.18 : .57)
    alignLeg(thigh,shin,foot)
  }
}
