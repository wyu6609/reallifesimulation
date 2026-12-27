import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,BufferGeometry,Float32BufferAttribute,Mesh,PerspectiveCamera,Vector3} from 'three'
import {createExterior,reflectedWindow} from '../exterior.js'
import {windowPose} from '../walk.js'
import walls from '../barriers.json' with {type:'json'}

test('The window shortcut fits between the furniture and the reflection covers the pane',()=>{
  const {x,y}=windowPose
  for(const [a,b,c,d] of walls)assert.ok(Math.max(a-x,x-c,b-y,y-d)>=.18)
  const cam=new PerspectiveCamera()
  const box=new Box3(new Vector3(-3.50,.66,-8.53),new Vector3(-.73,2.26,-8.51))
  reflectedWindow(cam,new Vector3(x,1.575,-y),box)
  cam.updateMatrixWorld()
  for(const corner of [box.min,box.max]){
    const p=new Vector3(corner.x,corner.y,-8.512).project(cam)
    const sign=corner===box.min?1:-1
    assert.ok(Math.abs(p.x-sign)<1e-5 && Math.abs(p.y+sign)<1e-5)
    assert.ok(p.z< -1,'clip the pane itself out of the reflection')
  }
})

test('The exterior starts, splits the glass once and skips work away from both windows',t=>{
  const previous=globalThis.matchMedia
  globalThis.matchMedia=()=>({matches:false})
  t.after(()=>{if(previous)globalThis.matchMedia=previous;else delete globalThis.matchMedia})
  const g=new BufferGeometry()
  const pos=[],styles=[]
  for(const [z,type] of [[-8.48,1],[-8.512,3],[-8.528,3]]){
    pos.push(0,0,z,1,0,z,0,1,z)
    for(let i=0;i<3;i++)styles.push(0,0,type)
  }
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setAttribute('surface',new Float32BufferAttribute(styles,3))
  g.setIndex([0,1,2,3,4,5,6,7,8])
  const frame=new Mesh(g)
  const {windows,update}=createExterior(frame,null,new Vector3(1,0,0))
  assert.deepEqual([...g.index.array],[0,1,2])
  assert.deepEqual([...windows.getObjectByName('View through the apartment windows').geometry.index.array],[3,4,5])
  const district=windows.children[0]
  assert.equal(district.children.length,2)
  for(const {geometry} of district.children){
    assert.ok(geometry.index.count>0)
    assert.ok(geometry.attributes.position.array.every(Number.isFinite))
    assert.equal(geometry.attributes.position.count,geometry.attributes.midnight.count)
    assert.equal(geometry.attributes.position.count,geometry.attributes.noon.count)
  }
  const weather={clouds:1,rain:.5,snow:0,fog:0,wind:0}
  const eye=new Vector3(-1.7,1.575,-7.55)
  const draw=visible=>update(weather,1,0,{intersectsBox:()=>visible},false,null,null,eye,false)
  assert.equal(draw(false),0)
  assert.equal(windows.visible,false)
  assert.ok(draw(true)>0)
  frame.visible=false
  assert.equal(draw(true),0)
})
