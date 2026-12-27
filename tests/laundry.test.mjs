import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, BoxGeometry, Mesh, Raycaster, Scene, Vector3 } from 'three'
import { createLaundry } from '../src/laundry.js'
import { detailViews } from '../walk.js'

const view=detailViews.get('laundry')
function setup(reduced=false) {
  const scene=new Scene()
  // Include the offset lever in the exported door's swept bounds.
  const door=new Mesh(new BoxGeometry(.1105,2.086,.763).translate(-.01225,1.054,-.383))
  door.position.set(.495,0,-2.137)
  scene.add(door)
  const laundry=createLaundry(scene,door,reduced)
  return {laundry,door,stack:scene.getObjectByName('Laundry stack')}
}

test('Both drums fit behind the louvers and rest on the raised sill',()=>{
  const {stack,laundry}=setup()
  assert.equal(stack.visible,false)
  laundry.reset(true)
  assert.equal(stack.visible,true)
  assert.equal(stack.children.length,1)
  const {min,max}=new Box3().setFromObject(stack)
  assert.ok(min.x>.556 && max.x<1.116)
  assert.ok(min.z> -2.9015 && max.z< -2.1385)
  assert.ok(Math.abs(min.y-.025)<1e-6 && max.y<2.108)
  assert.ok(Math.abs(max.z-min.z-.686)<1e-6)
  assert.equal(stack.children[0].material.isMeshBasicMaterial,true)
})

test('Tap the panel to open, then tap the exposed machines to close',()=>{
  const {laundry,door,stack}=setup()
  const eye=new Vector3(view.x,1.575,-view.y)
  const toward=z=>new Raycaster(eye,new Vector3(.495,1.17,z).sub(eye).normalize())
  assert.equal(laundry.prompt(view),'Open laundry')
  assert.ok(laundry.hit(view,toward(-2.52)))
  assert.ok(!laundry.hit(view,toward(-3.15)))
  assert.equal(laundry.toggle(view),null)
  assert.ok(laundry.update(.25))
  assert.ok(door.rotation.y>0 && door.rotation.y<Math.PI/2)
  assert.ok(laundry.update(.35))
  assert.equal(laundry.update(.1),false)
  assert.ok(door.rotation.y>Math.PI/2)
  assert.equal(laundry.prompt(view),'Close laundry')
  assert.ok(laundry.hit(view,toward(-2.52)))
  assert.ok(!laundry.hit({...view,x:1.8},toward(-2.52)))
  laundry.toggle(view)
  laundry.update(.6)
  assert.equal(door.rotation.y,0)
  assert.equal(stack.visible,false)
})

test('The swing stays clear of the walker and leaves a path around the open door',()=>{
  const {laundry,door}=setup()
  const inside={x:.02,y:2.58}
  assert.match(laundry.toggle(inside),/Step back/)
  assert.equal(laundry.update(.55),false)
  laundry.toggle(view)
  assert.ok(laundry.blocked(inside.x,inside.y))
  laundry.update(.55)
  assert.equal(laundry.blocked(inside.x,inside.y),false)
  assert.match(laundry.toggle(inside),/Step back/)
  assert.ok(laundry.blocked(0,2.14))
  assert.ok(!laundry.blocked(-.63,2.14))
  laundry.reset()
  assert.equal(door.rotation.y,0)
  assert.equal(laundry.blocked(0,2.14),false)
})

test('Reduced motion displays the requested state immediately',()=>{
  const {laundry,stack}=setup(true)
  laundry.toggle(view)
  assert.ok(stack.visible)
  assert.equal(laundry.update(.01),false)
  laundry.toggle(view)
  assert.ok(!stack.visible)
})

test('A closed closet skips the appliance draw and lets passersby ignore the prompt',()=>{
  const {laundry,stack}=setup()
  laundry.update(.016)
  assert.equal(stack.visible,false)
  assert.equal(laundry.prompt({...view,yaw:0}),'')
  laundry.reset(true)
  assert.ok(stack.children[0].material.color.r===1)
  assert.equal(laundry.prompt({x:-.37,y:1.78,yaw:0}),'Close laundry')
})
