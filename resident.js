import * as T from 'three'
import { bedroomDoor, closetDoor, visibleAcrossPartition } from './floorPlan.js'
import { createCompanion } from './src/companion.js'
import { islandSeat } from './src/island.js'

// Static contact shadow for the two planted feet. One small alpha texture
// replaces a second lighting pass for the live skeleton.
function floorContact() {
  const size = 64
  const pixels = new Uint8Array(size * size)
  for (let j=0;j<size;j++) for (let i=0;i<size;i++) {
    const x = ((i+.5)/size-.5)*.62
    const z = (.5-(j+.5)/size)*.62
    let shade = .29*Math.exp(-23*(x*x+z*z))
    for (let side=-1;side<=1;side+=2) {
      const dx = x-.026*side+.055
      const dz = z-.106*side+.096*side*dx
      shade += .59*Math.exp(-118*dx*dx-738*dz*dz)
    }
    const fade = Math.min(1,Math.max(0,(.31-Math.max(Math.abs(x),Math.abs(z)))*25))
    pixels[j*size+i] = Math.round(255 * fade * shade)
  }
  const mask = new T.DataTexture(pixels,size,size,T.RedFormat)
  mask.minFilter = mask.magFilter = T.LinearFilter
  mask.needsUpdate = true
  const material = new T.ShaderMaterial({
    uniforms:{mask:{value:mask}}, transparent:true, depthWrite:false,
    vertexShader:'varying vec2 coord; void main(){ coord=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:'uniform sampler2D mask; varying vec2 coord; void main(){ gl_FragColor=vec4(.032,.018,.018,texture2D(mask,coord).r); }'
  })
  const shadow = new T.Mesh(new T.PlaneGeometry(.62,.62),material)
  shadow.name = 'Desk floor contact'
  shadow.rotation.x = -Math.PI/2
  shadow.position.set(islandSeat.x,.003,islandSeat.z)
  shadow.updateMatrix()
  shadow.matrixAutoUpdate = false
  return shadow
}

export function createResident(scene) {
  const anchor = new T.Group()
  anchor.name = 'Bedroom workstation'
  scene.add(anchor)
  const animate = createCompanion(anchor)
  const resident = anchor.children[0]
  anchor.add(floorContact())
  const bounds = new T.Box3(new T.Vector3(1.26,0,islandSeat.z-.35),new T.Vector3(2.02,1.94,islandSeat.z+.35))
  const projection = new T.Matrix4(), frustum = new T.Frustum()
  const hits = []
  let last = -Infinity

  function update(time,dt,camera,low) {
    const eye = camera.position
    if (visibleAcrossPartition(eye, bounds.min.x, bounds.min.z, bounds.max.x, bounds.max.z)) {
      camera.updateWorldMatrix(true,false)
      projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      anchor.visible = frustum.setFromProjectionMatrix(projection).intersectsBox(bounds)
    } else anchor.visible = false
    if (!anchor.visible) {
      last = -Infinity
      return false
    }
    // Keep the cat, head and fingers on the same absolute clock. Skipped
    // poses need no catch-up steps when the visitor returns to the room.
    const distanceSq = (eye.x-islandSeat.x)**2 + (eye.z-islandSeat.z)**2
    const hz = distanceSq>9 ? (low ? 12 : 24) : (low ? 30 : 60)
    if (animate.reacting() || Math.floor(time*hz)!==Math.floor(last*hz)) {
      animate(time,dt)
      last=time
    }
    return true
  }

  function tap(raycaster) {
    const ray=raycaster.ray
    if (!anchor.visible || !ray.intersectsBox(bounds)) return false
    const {origin, direction}=ray
    if (origin.x < bedroomDoor.right) {
      // A ray towards the desk must clear both jambs and the open leaf.
      const yAt = x => -origin.z - Math.max(0,x-origin.x)*direction.z/direction.x
      if (yAt(bedroomDoor.left) < bedroomDoor.start || yAt(bedroomDoor.right) > bedroomDoor.end ||
          yAt(bedroomDoor.hinge) < bedroomDoor.leafEnd) return false
    } else if (-origin.z < closetDoor.y) {
      const x=origin.x+(-closetDoor.y-origin.z)*direction.x/direction.z
      if (x < closetDoor.left || x > closetDoor.leafLeft) return false
    } else if (origin.x > closetDoor.leafRight && -origin.z < closetDoor.tip) {
      const y=-origin.z-(closetDoor.leafRight-origin.x)*direction.z/direction.x
      if (y < closetDoor.tip) return false
    }
    // Only pay for a precise skin/garment test on a tap inside the broad box.
    resident.updateWorldMatrix(true,true)
    hits.length=0
    raycaster.intersectObject(resident,true,hits)
    if (!hits.length) return false
    animate.react(ray.origin)
    return true
  }
  return {update,tap}
}
