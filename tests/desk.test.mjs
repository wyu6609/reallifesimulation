import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3, PerspectiveCamera, Raycaster, Scene, Vector2, Vector3} from 'three'
import {createDesk} from '../desk.js'

test('The desktop fits the wall, the curved panel is clickable and only nearby visible hardware animates', t=>{
  // The actual mesh builder, shader geometry, frustum and ray tests run in
  // Node. Stand in for canvas painting and image requests only.
  const previous=globalThis.document
  t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document})
  const noop=()=>{}
  const gradient=()=>({addColorStop:noop})
  const context=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},
    {get:(target,key)=>target[key]??noop})
  globalThis.document={
    createElement:()=>({getContext:()=>context}),
    createElementNS:()=>({addEventListener:noop})
  }
  const desk=createDesk(new Scene())
  const camera=new PerspectiveCamera(68,1.6,.028,78)
  const middle=desk.screen.getWorldPosition(new Vector3())
  const bounds=new Box3().setFromObject(desk.root)
  assert.ok(middle.distanceTo(new Vector3(.12,1.417,-8.05))<.001)
  assert.ok(bounds.min.x>-.824 && bounds.max.x<.72 && bounds.min.z>=-8.42)
  assert.equal(desk.root.getObjectByName('PC fans').count,6)
  // The broad pane faces the player, square with the front of the desk.
  const normal=new Vector3().fromBufferAttribute(desk.glass.geometry.attributes.normal,0)
  assert.ok(normal.transformDirection(desk.glass.matrixWorld).z>.99999)
  const tower=new Box3().setFromObject(desk.root.getObjectByName('Gaming PC'),true)
  const gap=.587-.085/2-tower.max.x
  assert.ok(gap>.015 && gap<.03)
  assert.ok(tower.min.z> -8.42 && tower.max.z< -7.95)
  camera.position.set(.12,1.575,-7.32)
  camera.lookAt(middle)
  assert.equal(desk.update(1,.016,camera,true),true)
  const ray=new Raycaster()
  ray.setFromCamera(new Vector2(),camera)
  const [hit]=ray.intersectObject(desk.root,true)
  assert.equal(hit.object,desk.screen)
  assert.ok(hit.uv.distanceTo(new Vector2(.5,.5))<.001)
  camera.position.set(-.12,1.575,-.4)
  camera.lookAt(middle)
  assert.equal(desk.update(2,.016,camera,false),false)
  assert.equal(desk.root.visible,true)
  camera.position.set(2.03,1.575,-1.3)
  camera.lookAt(middle)
  assert.equal(desk.update(3,.016,camera,false),false)
  assert.equal(desk.root.visible,false)
})
