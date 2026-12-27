import { Box3, Vector3 } from 'three'

// Finished faces in metres, using the walker's floor coordinates (+Y = Three.js -Z).
export const bedroomDoor = {
  left:.72, right:.84, start:4.8132, end:5.7276,
  hinge:.814, leafEnd:4.8702, tip:1.7374
}
export const closetDoor = { left:2.6688, right:3.5832, y:4.7116, leafLeft:3.53, leafRight:3.575, tip:5.62 }
export const livingStart = 4.7878

// Keep the full jamb depth so a camera crossing the threshold still sees the kitchen.
const bedroomOpening = new Box3(
  new Vector3(bedroomDoor.left, 0, -bedroomDoor.end),
  new Vector3(bedroomDoor.right, 2.12, -bedroomDoor.start)
)

export function kitchenVisibleFromBedroom(eye, frustum, kitchen) {
  const { min, max } = kitchen
  return frustum.intersectsBox(bedroomOpening) && frustum.intersectsBox(kitchen) &&
    visibleAcrossPartition(eye, min.x, min.z, max.x, max.z)
}

// Project the target's horizontal bounds onto the partition. Keep a small
// margin for moving characters. The wall and open door meshes mask the edges.
export function visibleAcrossPartition(eye, x0, z0, x1, z1) {
  const wall = (bedroomDoor.left + bedroomDoor.right) / 2
  if (eye.x > wall && eye.z > -2.96) return false
  if (eye.x > wall ? x1 >= wall : x0 <= wall) return true
  const a = (wall-eye.x)/(x0-eye.x)
  const b = (wall-eye.x)/(x1-eye.x)
  const min = eye.z + Math.min(a*(z0-eye.z), b*(z0-eye.z))
  const max = eye.z + Math.max(a*(z1-eye.z), b*(z1-eye.z))
  return min < -bedroomDoor.start+.04 && max > -bedroomDoor.end-.04
}
