import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Raycaster, Scene, Vector3 } from 'three'
import { createCats } from '../src/cats.js'
import { hutArrival, napPreview, outingInterval } from '../src/windowCat.js'
import { bedroomDoor } from '../floorPlan.js'
import { detailViews } from '../walk.js'
import { createPets } from '../pets.js'

test('The roaming cats take turns in the hut and on its roof, then retrace the doorway',()=>{
  const walkers = createCats(new Scene()).filter(cat=>cat.walk)
  assert.deepEqual(walkers.map(cat=>cat.root.name).sort(),['Ninja','Snowball'])
  for (const {root,walk} of walkers) {
    const home = root.position.clone(), previous = home.clone()
    const naps = []
    let jumps = 0, inAir = false, crossings = 0, resting = false
    for (let frame=0; frame<=2*outingInterval*60; frame++) {
      walk.sample(frame/60)
      const p = root.position
      assert.ok(p.distanceTo(previous)<.105,'continuous motion including both loop boundaries')
      if ((p.x-bedroomDoor.left)*(previous.x-bedroomDoor.left)<=0 && p.x!==previous.x) {
        assert.ok(-p.z>bedroomDoor.leafEnd+.2 && -p.z<bedroomDoor.end-.2)
        assert.equal(p.y,0)
        crossings++
      }
      if (p.x>2 && p.z< -7.3 && walk.air>0 && !inAir) jumps++
      inAir = walk.air>0
      if (walk.nap===1 && !resting) {
        assert.ok(Math.abs(p.x-2.502)<.02 && Math.abs(p.z+8)<.07)
        assert.equal(walk.stand,0)
        assert.equal(walk.seated,false)
        assert.ok(Math.abs(p.y-.055)<.005 || Math.abs(p.y-.453)<.005)
        naps.push(p.y<.3?'inside':'roof')
      }
      resting = walk.nap===1
      if (frame%(outingInterval*60)===0) assert.ok(p.equals(home))
      previous.copy(p)
    }
    assert.equal(crossings,4)
    assert.equal(jumps,2,'one jump up and one down')
    assert.deepEqual(naps,root.name==='Ninja'?['roof','inside']:['inside','roof'])
  }
})

test('An empty hut view stays active, and both sleepers fit, close their eyes and respond to touch',()=>{
  const scene = new Scene(), pets = createPets(scene)
  const view = detailViews.get('nap')
  const camera = new PerspectiveCamera(84,.56)
  camera.position.set(view.x,view.eyeHeight,-view.y)
  camera.rotation.set(view.pitch,-view.yaw,0,'YXZ')
  const v = new Vector3()
  assert.equal(pets.update(0,1/60,camera,true,hutArrival),true,'an empty hut can receive visitors')
  for (const offset of [napPreview,napPreview+outingInterval]) {
    for (const name of ['Snowball','Ninja']) {
      pets.update(0,1/60,camera,false,offset)
      const cat = scene.getObjectByName(name)
      assert.ok(cat.visible && !pets.moving)
      assert.ok(cat.getObjectByName('Irides').morphTargetInfluences[0]>.99)
      const mesh = cat.children.find(c=>c.isSkinnedMesh)
      scene.updateMatrixWorld(true)
      for (let i=0;i<mesh.geometry.attributes.position.count;i++) {
        if (mesh.geometry.attributes.skinIndex.getX(i)===3) continue // reaction heart
        mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld)
        if (cat.position.y>.4) assert.ok(v.y>.448,'paws clear the padded roof')
        else if (v.z< -7.798) {
          assert.ok(v.x>2.33 && v.x<2.674 && v.z> -8.17,'inside all three walls')
          assert.ok(v.y>.046 && v.y<.358,'between the pad and lintel')
        }
      }
      const mouth = cat.getObjectByName('Mouth')
      const direction = mouth.parent.getWorldPosition(v).sub(camera.position).normalize()
      assert.ok(pets.tap(new Raycaster(camera.position,direction)))
      pets.update(.2,.2,camera,true,offset)
      assert.ok(mouth.scale.x>.9)
      pets.update(2.1,1.9,camera,true,offset)
    }
  }
})

test('Ninja clears the extended island wall on both legs of the trip',()=>{
  const cat = createCats(new Scene()).find(c=>c.root.name==='Ninja')
  const mesh = cat.root.children.find(c=>c.isSkinnedMesh)
  const v = new Vector3()
  let samples = 0
  for (let frame=0; frame<outingInterval*24; frame++) {
    const time = frame/24
    cat.walk.sample(time)
    const {x,z} = cat.root.position
    if (!cat.walk.air || z< -5.4 || x< -1.52 || x>-.51) continue
    cat.update(time,1/24)
    cat.root.updateMatrixWorld(true)
    samples++
    for (let i=0;i<mesh.geometry.attributes.position.count;i++) {
      mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld)
      assert.ok(v.x< -1.08 || v.x>-.94 || v.z< -4.788 || v.z> -4.0678)
    }
  }
  assert.ok(samples>40)
})
