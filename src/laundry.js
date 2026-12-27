import { Matrix4, Ray } from 'three'
import { createLaundryStack } from './laundryStack.js'

const openAngle = Math.PI * 92 / 180
const duration = .52
const reach = 1.95

export function createLaundry(scene, door, reduced = false) {
  const stack = createLaundryStack()
  const machine = stack.children[0]
  stack.visible = false
  machine.material.color.setScalar(.13)
  scene.add(stack)
  const hingeX = door.position.x, hingeY = -door.position.z
  const inverse = new Matrix4(), local = new Ray()
  door.geometry.computeBoundingBox()
  const panel = door.geometry.boundingBox
  const length = -panel.min.z
  const clearance = .18 + Math.max(-panel.min.x,panel.max.x) // include the handle
  let progress = 0, target = 0

  function pose(amount) {
    progress = amount
    door.rotation.y = openAngle * amount * amount * (3 - 2 * amount)
    door.updateMatrixWorld()
    stack.visible = amount > 0
    machine.material.color.setScalar(.13 + .87 * Math.min(1,door.rotation.y))
  }
  function reset(open = false) {
    target = open ? 1 : 0
    if (progress !== target) pose(target)
  }

  // Distance to the panel segment nearest the walker. Reserve the entire
  // swept sector during motion so a quick sidestep cannot clip the door.
  function intersects(x, y, sweeping) {
    const dx = hingeX - x, dy = y - hingeY
    if (Math.abs(dx) > length + clearance || Math.abs(dy) > length + clearance) return false
    const angle = sweeping ? Math.min(openAngle, Math.max(0, Math.atan2(dx,dy))) : door.rotation.y
    const a = Math.sin(angle), b = Math.cos(angle)
    const along = Math.min(length, Math.max(0, dx * a + dy * b))
    return (dx - along * a) ** 2 + (dy - along * b) ** 2 < clearance ** 2
  }
  function blocked(x,y) {
    return (target || progress) ? intersects(x,y,progress !== target) : false
  }
  function toggle(p) {
    if (intersects(p.x,p.y,true)) return 'Step back to swing the laundry door'
    target = 1 - target
    if (reduced) pose(target)
    return null
  }
  function update(dt) {
    if (progress === target) return false
    pose(target ? Math.min(1,progress + dt/duration) : Math.max(0,progress - dt/duration))
    return true
  }
  function nearby(p) {
    // The bedroom and bathroom back onto this alcove.
    return p.x < hingeX && Math.hypot(p.x-hingeX,p.y-hingeY-length/2) <= reach
  }
  function prompt(p) {
    if (!nearby(p) || progress !== target) return ''
    const x = hingeX - p.x, y = hingeY - p.y
    const sx = Math.sin(p.yaw), sy = Math.cos(p.yaw)
    const facing = (dx,dy) => dx*sx + dy*sy > .78 * Math.hypot(dx,dy)
    // A side-on view down the hall shouldn't continually suggest opening.
    if (!target && sx < .35) return ''
    if (!facing(x,y+length/2) &&
        !(target && (facing(x-length/2,y) || facing(x-length,y)))) return ''
    return target ? 'Close laundry' : 'Open laundry'
  }
  function hit(p, raycaster) {
    if (!nearby(p) || progress !== target) return false
    // A single box includes gaps between the narrow slats. Apply the same
    // local-space test to the washer and dryer only when exposed.
    const test = object => {
      object.updateWorldMatrix(true,false)
      local.copy(raycaster.ray).applyMatrix4(inverse.copy(object.matrixWorld).invert())
      return local.intersectsBox(object.geometry.boundingBox)
    }
    return test(door) || (!!target && test(machine))
  }
  return { reset, blocked, toggle, update, prompt, hit }
}
