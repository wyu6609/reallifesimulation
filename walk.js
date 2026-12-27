// The web camera uses Blender's floor coordinates. Yaw turns right from +Y.
import walls from './barriers.json' with {type: 'json'}

export const windowPose = {x:-1.763, y:7.529, yaw:.31, pitch:.035}
export const fridgePose = {x:.357, y:3.733, yaw:-2.154, pitch:-.116}
export const bathEntryPose = {x:-.695, y:2.224, yaw:2.116, pitch:-.335}
// Close-up links keep the guided tour and room menu at their normal eye lines.
export const detailViews = new Map([
  ['front-door', {x:-.15055, y:1.63052, yaw:3.27452, pitch:-.26154}],
  ['bath-header', {x:-.05, y:1.35, yaw:1.538, pitch:.42}],
  ['hall', {x:.27, y:.615, yaw:-.007, pitch:.002}],
  ['sofa', {x:.31, y:6.57, yaw:-1.605, pitch:-.278}],
  ['lounge', {x:-1.91, y:3.255, yaw:-.28, pitch:-.091}],
  ['cabinets', {x:-1.933, y:3.953, yaw:-2.88, pitch:-.306}],
  ['range', {x:-.904, y:3.561, yaw:-1.51, pitch:-.211}],
  ['sink', {x:-1.612, y:3.35, yaw:-.22, pitch:-.44}],
  ['drawers', {x:2.468, y:7.467, yaw:-1.353, pitch:-.697}],
  ['chair', {x:2.49, y:6.942, yaw:-.58425, pitch:-.61}],
  ['doors', {x:2.19, y:6.56, yaw:3.185, pitch:-.231}],
  ['island', {x:-.07, y:6.102, yaw:-2.5525, pitch:-.057}],
  ['counter', {x:-.618, y:6.21, yaw:-2.447, pitch:-.43}],
  ['ceiling', {x:-2.154, y:7.743, yaw:-3.09591, pitch:.21614}],
  ['doorway', {x:2.491, y:6.547, yaw:-2.1434, pitch:.176}],
  ['zoomies', {x:.525, y:6.235, yaw:-1.50, pitch:-.372}],
  ['play', {x:.412, y:6.707, yaw:-1.73, pitch:-.47}],
  ['bed', {x:2.098, y:5.495, yaw:.626, pitch:-.58}],
  ['nap', {x:2.29, y:7.01, yaw:.213, pitch:-.24, eyeHeight:.56}],
  ['hut', {x:2.134, y:6.437, yaw:.371, pitch:-.78}],
  ['hallway', {x:-.737, y:3.82, yaw:2.126, pitch:-.276}],
  ['laundry', {x:-.729, y:2.85, yaw:1.80, pitch:-.328}],
  ['magnets', {x:-1.444, y:3.944, yaw:Math.PI, pitch:-.17}],
  ['coffee', {x:-2.132, y:3.30, yaw:Math.PI, pitch:-.615}],
  ['breakfast', {x:-1.857, y:3.969, yaw:-3.095, pitch:-.287}],
  ['tub', {x:1.79, y:1.38, yaw:2.02, pitch:-.285}],
  ['tub-end', {x:2.814, y:.366, yaw:-1.342, pitch:-.745}],
  ['litter', {x:2.21, y:2.34, yaw:-1.48, pitch:-1.12}]
])
// The hall closet fronts are on x=.54, 60 cm in front of the bath jamb.
export const bathJambX = 1.14

export const stops = [
  { name: 'Entry',          x: .285,  y: .52,   yaw: -.09,  pitch: -.065 },
  { name: 'Bathroom',       x: .372,  y: 1.36,  yaw: 1.539, pitch: -.18 },
  { name: 'Kitchen',        x: -.795, y: 3.48, yaw: -1.532,pitch: -.174 },
  { name: 'Living room',    x: .268,  y: 5.187, yaw: -.859, pitch: -.215 },
  { name: 'Bedroom',        x: 1.868, y: 5.254, yaw: .09,   pitch: -.22 },
  { name: 'Walk-in closet', x: 3.162, y: 5.18, yaw: 3.17, pitch: -.166 },
  { name: "Standing desk", x: 2.448, y: 6.25, yaw: -1.043, pitch: -.339 },
  { name: 'Front door', x: -.035, y: 2.414, yaw: 3.197, pitch: -.225 },
  { name: 'Computer desk',x: -.355, y: 6.494, yaw: .03, pitch: -.196 }
]

// Each key = seconds from the previous key, x, y, unwrapped yaw, pitch.
// Repeated positions hold still while looking around. Cross the foot of
// the bed before turning toward the single door into the walk-in closet.
function view(seconds, index) {
  const s = stops[index]
  return [seconds, s.x, s.y, s.yaw, s.pitch]
}
const path = [
  view(0,0), view(.46,0),
  [.9, .106,1.052, .68,-.095],
  view(.97,1), view(.48,1),
  [1.13, 1.55,1.36, 1.397,-.24],
  [.95, 1.55,1.36, 2.18,-.32],
  [.94, 1.55,1.36, 2.18,-.32],
  [1.1, .35,1.36, 1.47,-.174],
  [1.13, -.052,1.809, 2.32,-.203],
  view(1.06,7), view(1.33,7),
  [1.21, -.113,3.252, -2.308, -.192],
  view(1.16,2), view(.9,2),
  [1.24, -1.314,3.49, -.682,-.254],
  [.95, -1.766,3.54, -1.45,-.162],
  [.91, -1.766,3.54, -2.185,-.139],
  [.35, -1.766,3.54, -2.185,-.139],
  [1.49, -1.703,3.562, -1.038,-.265],
  [1.03, -1.653,3.616, .16,-.268],
  [1.36, -1.549,3.583, 1.821,-.178],
  [.84, -1.549,3.583, 1.821,-.178],
  [1.06, -1.057,3.648, .572,-.137],
  [1.04, -.414,3.925, .091,-.066],
  [.88, .042,4.868, -.018,-.104],
  view(1.03,3), view(.45,3),
  [1.6, -.657,6.087, -1.383,-.367],
  [.49, -.657,6.087, -1.383,-.367],
  [1.72, -.881,5.842, .411,-.155],
  view(1.3,8),view(1.24,8),
  [.95, -.118,6.851, .014,-.17],
  [.69, -.118,6.851, .162,-.359],
  [1.03, -.118,6.851, 1.037,-.085],
  [1.36, .204,5.928, 2.564,-.129],
  [1.05, .309,5.305, 1.834,-.142],
  [.75, .987,5.287, 1.424,-.137],
  view(1.33,4), view(.48,4),
  [1.34, 1.888,6.103, -.343,-.205],
  view(1.55,6),view(2.45,6),
  [1.96, 1.888,6.103, .984,-.307],
  [1.12, 1.941,5.249, 1.65,-.109],
  [.9, 2.679,5.201, 1.961,-.12],
  view(1.17,5),view(.57,5),
  [1.14, 3.156,4.325, 3.11,-.244],
  [1.26, 3.156,4.325, 3.22,.149],
  [.81, 3.156,4.325, 3.22,.149]
]

// Unwrap each heading before computing tangents, so the foyer-to-kitchen
// transition takes the shorter arc across the back of the entrance.
for (let i=1; i<path.length; i++) {
  const delta=path[i][3]-path[i-1][3]
  path[i][3] -= 2*Math.PI*Math.round(delta/(2*Math.PI))
}

// Use shape-preserving cubic curves to ease into a stop without overshooting
// the tight corners. Calculate all tangents once before the first walk.
const slopes = path.map((b,i) => {
  const d = [0,0,0,0,0]
  if (i && i+1 < path.length) {
    const a = path[i-1], c = path[i+1]
    for (let j=1; j<=4; ++j) {
      const inSpeed = (b[j]-a[j])/b[0]
      const outSpeed = (c[j]-b[j])/c[0]
      if (inSpeed*outSpeed > 0) {
        const w1 = 2*c[0]+b[0], w2 = c[0]+2*b[0]
        d[j] = (w1+w2)/(w1/inSpeed+w2/outSpeed)
      }
    }
  }
  return d
})

function curve(i, j, t) {
  const a = path[i-1], b = path[i], delta = b[j]-a[j]
  const d0 = b[0]*slopes[i-1][j], d1 = b[0]*slopes[i][j]
  return a[j] + t*(d0 + t*(3*delta - 2*d0 - d1 + t*(d0+d1-2*delta)))
}

const radius = .18

const codes = {
  KeyW:1, KeyS:2, KeyA:4, KeyD:8,
  ArrowLeft:16, ArrowRight:32, ArrowUp:64, ArrowDown:128
}
function clampPitch(value) {
  return Math.max(-1.425,Math.min(1.425,value))
}

export function setup(canvas, stick, knob, wake, onTour) {
  let doorBlocker
  function blocked(x,y) {
    if(doorBlocker?.(x,y)) return true
    for (let i=0; i<walls.length; ++i) {
      const w = walls[i]
      if (x>w[0]-radius && x<w[2]+radius && y>w[1]-radius && y<w[3]+radius) return true
    }
    return false
  }
  const pose = {x:0,y:0,yaw:0,pitch:0}
  function place(s) {
    pose.x=s.x
    pose.y=s.y
    pose.yaw=s.yaw
    pose.pitch=s.pitch
  }
  place(stops[0])

  let bits=0, stickID=null, dragID=null, stickX=0, stickY=0
  let originX, originY, travel, cursorX, cursorY, sensitivity
  let floating=false, touchDrag=false, looking=false, firstLook
  let touchSpeed=1, invertY=false
  let segment=0, elapsed=0

  function resetStick() {
    if (floating) stick.style.translate=''
    floating=false
    stickID=null
    stickX=stickY=0
    knob.style.transform='translate(0px,0px)'
  }
  function clear() {
    bits=0
    if (dragID!==null && canvas.hasPointerCapture(dragID)) canvas.releasePointerCapture(dragID)
    const owner=floating ? canvas : stick
    if (stickID!==null && owner.hasPointerCapture(stickID)) owner.releasePointerCapture(stickID)
    dragID=null
    resetStick()
  }
  function stop() {
    if (segment) {
      segment=0
      onTour(false)
    }
  }
  function jump(index) {
    if (!stops[index]) return
    stop()
    clear()
    place(stops[index])
    wake()
  }
  function tour() {
    clear()
    place(stops[0])
    elapsed=0
    const started=!segment
    segment=1
    if (started) onTour(true)
    wake()
  }
  function advance(dt) {
    elapsed += dt
    while (elapsed >= path[segment][0]) {
      elapsed -= path[segment][0]
      if (++segment === path.length) {
        const last = path[path.length-1]
        pose.x=last[1]
        pose.y=last[2]
        pose.yaw=last[3]
        pose.pitch=last[4]
        stop()
        return false
      }
    }
    const t=elapsed/path[segment][0]
    pose.x=curve(segment,1,t)
    pose.y=curve(segment,2,t)
    pose.yaw=curve(segment,3,t)
    pose.pitch=curve(segment,4,t)
    return true
  }
  function update(dt) {
    dt=Math.min(.1, Math.max(0,dt))
    if (segment) return advance(dt)
    if (!(bits || stickX || stickY)) return false
    const turn=((bits>>5)&1)-((bits>>4)&1)
    const tilt=((bits>>6)&1)-((bits>>7)&1)
    pose.yaw += turn*dt*1.9
    pose.pitch = clampPitch(pose.pitch+tilt*dt*1.4)
    const side=((bits>>3)&1)-((bits>>2)&1)+stickX
    const forward=(bits&1)-((bits>>1)&1)-stickY
    if (side || forward) {
      // Take shorter steps over the apron. Keep the tour at normal speed.
      const crossing=pose.x>(pose.y<.52 ? 1.50 : 1.88) && pose.x<3 && pose.y<1.20
      const scale=(crossing ? .78 : 1.92)*dt/Math.max(1,Math.sqrt(side*side+forward*forward))
      // The short substeps prevent clipping through thin doors. Resolve each
      // axis independently so glancing contact slides along the surface.
      const n=Math.max(1,Math.ceil(dt*1.92/.072))
      const s=Math.sin(pose.yaw), c=Math.cos(pose.yaw)
      const dx=(forward*s + side*c)*scale/n, dy=(forward*c - side*s)*scale/n
      for (let k=0;k<n;k++) {
        if (dx && !blocked(pose.x+dx,pose.y)) pose.x+=dx
        if (dy && !blocked(pose.x,pose.y+dy)) pose.y+=dy
      }
    }
    return true
  }

  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented ||
        e.target?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName) ||
        document.querySelector('dialog[open]')) return
    if (e.code==='KeyR') {
      if (!e.repeat) jump(0)
      return
    }
    const mask=codes[e.code]
    if (!mask) return
    e.preventDefault()
    stop()
    bits|=mask
    wake()
  })
  window.addEventListener('keyup', e => { bits &= ~codes[e.code] })
  window.addEventListener('blur',clear)
  document.addEventListener('visibilitychange', () => { if (document.hidden) clear() })

  canvas.addEventListener('pointerdown',e => {
    if (e.button!==0) return
    const touch=e.pointerType==='touch'
    if (touch && stickID===null) {
      const box=canvas.getBoundingClientRect()
      if (e.clientX<box.left+box.width/2 && e.clientY>box.top+box.height/2 && startStick(e,true)) return
    }
    if (dragID!==null) return
    stop()
    canvas.setPointerCapture(e.pointerId)
    dragID=e.pointerId
    touchDrag=touch
    looking=!touch
    cursorX=e.clientX
    cursorY=e.clientY
    sensitivity=Math.min(.006,Math.max(.0022,2.25/Math.max(1,Math.min(canvas.clientWidth,canvas.clientHeight))))
    wake()
  })
  canvas.addEventListener('pointermove',e => {
    if (e.pointerId===stickID) return steer(e)
    if (e.pointerId!==dragID) return
    const dx=e.clientX-cursorX, dy=e.clientY-cursorY
    if (!looking) {
      // Match the canvas tap threshold so small finger movements still count as taps.
      if (Math.abs(dx)+Math.abs(dy)<=8) return
      looking=true
      firstLook?.()
      firstLook=null
    }
    const speed=touchDrag ? sensitivity*touchSpeed : sensitivity
    pose.yaw+=dx*speed
    pose.pitch=clampPitch(pose.pitch+dy*speed*(touchDrag && invertY ? 1 : -1))
    cursorX=e.clientX
    cursorY=e.clientY
    wake()
  })
  function steer(e) {
    if (e.pointerId!==stickID) return
    const dx=e.clientX-originX, dy=e.clientY-originY
    const length=Math.sqrt(dx*dx+dy*dy)
    const travelFraction=Math.min(length/travel,1)
    const out=length ? Math.max(0,travelFraction-.16)/(.84*length) : 0
    stickX=dx*out
    stickY=dy*out
    const thumb=length ? travel*travelFraction/length : 0
    knob.style.transform='translate('+dx*thumb+'px,'+dy*thumb+'px)'
    wake()
  }
  function startStick(e, float) {
    const box=stick.getBoundingClientRect()
    if (!box.width) return false
    stop()
    // Keep floating gestures on the canvas so a stationary tap can still interact.
    floating=float
    const owner=floating ? canvas : stick
    owner.setPointerCapture(e.pointerId)
    stickID=e.pointerId
    originX=box.left+box.width/2
    originY=box.top+box.height/2
    if (floating) {
      stick.style.translate=(e.clientX-originX)+'px '+(e.clientY-originY)+'px'
      originX=e.clientX
      originY=e.clientY
    }
    travel=.32*box.width
    steer(e)
    return true
  }
  stick.addEventListener('pointerdown',e => {
    if (stickID!==null || e.button!==0) return
    e.preventDefault()
    startStick(e,false)
  })
  stick.addEventListener('pointermove',steer)
  function release(e) {
    if (e.pointerId===dragID) dragID=null
    if (e.pointerId===stickID) resetStick()
  }
  for (const type of ['pointercancel','pointerup','lostpointercapture']) {
    canvas.addEventListener(type,release)
    stick.addEventListener(type,release)
  }

  return {pose,update,jump,tour,stop,clear,
    setTouchLook({sensitivity,invertY:invert}){
      if (Number.isFinite(sensitivity)) touchSpeed=Math.max(.5,Math.min(2,sensitivity))
      if (typeof invert==='boolean') invertY=invert
    },
    onFirstLook(callback){firstLook=callback},
    setDoorBlocker(test){doorBlocker=test}
  }
}
