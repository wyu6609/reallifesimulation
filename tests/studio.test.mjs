import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, PerspectiveCamera, Raycaster, Scene, Vector3 } from 'three'
import { createResident } from '../resident.js'
import { createStudio } from '../studio.js'
import { keyboard, monitor } from '../src/island.js'

test('The studio desktop faces the typist and keycaps travel under her fingertips',t=>{
  const old=globalThis.document
  t.after(()=>{ if(old) globalThis.document=old;else delete globalThis.document })
  const noop=()=>{}
  const words=[]
  const ctx=new Proxy({
    createLinearGradient:()=>({addColorStop:noop}),
    fillText:s=>words.push(s)
  },{get:(target,key)=>target[key]??noop})
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  const scene=new Scene()
  const resident=createResident(scene),studio=createStudio(scene)
  const camera=new PerspectiveCamera(68,1.6)
  camera.position.set(2.22,1.575,-6.25)
  camera.lookAt(1.34,1.21,keyboard.z)
  const ray=new Raycaster(new Vector3(1.8,monitor.y,monitor.z),new Vector3(-1,0,0))
  const [screen]=ray.intersectObject(studio.screen)
  assert.ok(screen.uv.x>.499 && screen.uv.x<.501 && screen.uv.y>.499 && screen.uv.y<.501)
  assert.ok(words.includes('This PC') && words.includes('Packaging') && words.includes('logi'))
  const bounds=new Box3().setFromObject(studio.keyboard)
  assert.ok(bounds.min.x>keyboard.x-.08 && bounds.max.x<keyboard.x+.08)
  assert.ok(bounds.min.z>keyboard.z-.218 && bounds.max.z<keyboard.z+.218)
  assert.ok(bounds.max.y>=keyboard.y && bounds.max.y<keyboard.y+.002)
  assert.ok(words.includes('Q') && words.includes('Enter') && words.includes('F12'))
  const positions=studio.keyboard.geometry.attributes.position
  const rest=positions.array.slice()
  let left=false,right=false
  for(let i=0;i<240;i++) {
    const time=i/60
    resident.update(time,1/60,camera,false)
    studio.update(time,1/60,camera,false)
    if(time>3.5) assert.deepEqual(positions.array,rest,'All keys released during the reading pause')
    for(let j=0;j<positions.count;j++) {
      if(positions.getY(j)===rest[j*3+1]) continue
      assert.ok(positions.getY(j)<rest[j*3+1] && positions.getY(j)>rest[j*3+1]-1.66)
      if (positions.getX(j)<0) left=true
      else right=true
    }
  }
  assert.ok(left && right)
  camera.position.set(-.4,1.575,keyboard.z)
  studio.update(5,.016,camera,false)
  assert.equal(studio.root.visible,false)
})
