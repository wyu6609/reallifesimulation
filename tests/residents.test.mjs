import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Raycaster, Scene, Vector3 } from 'three'
import { createPets } from '../pets.js'
import { createResident } from '../resident.js'
import { outingInterval } from '../src/windowCat.js'
import { islandCat, islandSeat } from '../src/island.js'

test('The four cats start on their perches and Loki follows typing pauses and taps', () => {
  const scene = new Scene(), camera = new PerspectiveCamera(68, 1.6)
  const pets = createPets(scene)
  const loki = scene.getObjectByName('Loki')
  assert.deepEqual(loki.position.toArray(), [islandCat.x, islandCat.y, islandCat.z])
  for (const [name, height] of [['Ninja', .92], ['Snowball', 1.133], ['Shadow', 1.448]]) {
    assert.ok(Math.abs(scene.getObjectByName(name).position.y - height) < .01, name)
  }

  camera.position.set(2.04, 1.54, -6.23)
  camera.lookAt(loki.position)
  assert.equal(pets.update(2, 1/60, camera, true), true)
  const head = loki.getObjectByName('Mouth').parent
  assert.ok(head.rotation.x > .25, 'watching the keys')
  pets.update(8, 1/60, camera, true)
  assert.ok(head.rotation.x < -.25, 'looking up at the typist')

  scene.updateMatrixWorld(true)
  const direction = head.getWorldPosition(new Vector3()).sub(camera.position).normalize()
  const ray = new Raycaster(camera.position, direction)
  assert.equal(pets.tap(ray), true)
  assert.equal(ray.far, Infinity)
  pets.update(8.2, .2, camera, true)
  assert.ok(loki.getObjectByName('Mouth').scale.x > .9)

  camera.position.set(1.25, 1.58, -1.34)
  camera.lookAt(loki.position)
  assert.equal(pets.update(9, .03, camera, true), false)
  assert.equal(pets.tap(ray), false)
})

test('The companion is visible at the workstation but hidden behind the bedroom wall', () => {
  const scene = new Scene(), camera = new PerspectiveCamera(68, 1.6)
  const companion = createResident(scene)
  const target = new Vector3(islandSeat.x, 1.24, islandSeat.z)
  camera.position.set(2.04, 1.54, -6.23)
  camera.lookAt(target)
  assert.equal(companion.update(1, 1/60, camera, false), true)
  const ray = new Raycaster(camera.position, target.clone().sub(camera.position).normalize())
  assert.equal(companion.tap(ray), true)

  camera.position.set(0, 1.54, -7)
  camera.lookAt(target)
  assert.equal(companion.update(2, 1/60, camera, false), false)
  assert.equal(companion.tap(ray), false)
})

test('Taps through the bedroom and walk-in closet clear the new openings but stop at the jambs', () => {
  const scene = new Scene(), camera = new PerspectiveCamera(68, 1.6)
  const companion = createResident(scene)
  const target = new Vector3(islandSeat.x, 1.24, islandSeat.z)
  for (const [x,y,clear] of [[.71,5.515,true], [.2,3.115,false], [3,4.3,true], [2.88,4.05,false]]) {
    camera.position.set(x,1.54,-y)
    camera.lookAt(target)
    companion.update(1,1/60,camera,false)
    const ray = new Raycaster(camera.position, target.clone().sub(camera.position).normalize())
    assert.equal(companion.tap(ray), clear, 'view from '+x+', '+y)
  }
})

test('Snowball and Ninja run through the tube without duplicates, visit the sofa and trees and go home', () => {
  const scene = new Scene(), camera = new PerspectiveCamera(82,1.4)
  const pets = createPets(scene)
  assert.deepEqual(scene.children.map(c=>c.name).sort(),['Loki','Ninja','Shadow','Snowball'])
  const cat = scene.getObjectByName('Snowball'), ninja = scene.getObjectByName('Ninja')
  const shadow = scene.getObjectByName('Shadow'), upper = new Vector3(-1.108,1.448,-8.075)
  const green = new Vector3(-2.669,1.625,-5.217), seat = new Vector3(-2.431,.477,-6.465)
  const tan = new Vector3(-2.669,1.363,-7.814)
  camera.position.set(-.84,1.55,-5.24)
  camera.lookAt(-1,.89,-6.96)

  function track(actor, landings) {
    const previous = actor.position.clone()
    const state = { crossings:[], contact:0, distance:0, update }
    function update() {
      const p = actor.position
      assert.ok(p.distanceTo(previous)<.105,'no discontinuous jumps')
      assert.ok(p.y>=0 && p.y<1.9)
      if (p.y<.05 && previous.y<.05) {
        state.distance+=p.distanceTo(previous)
        assert.ok(p.x> -2 && p.x<.49 && p.z> -7.25 && p.z< (actor===cat ? -5.64 : -2.25))
        assert.ok(p.x> -1.60 || p.z< -5.5,'clear of the island chair')
        if (Math.abs(p.z+6.465)<.2 && (p.x+1.304)*(previous.x+1.304)<0) {
          assert.ok(Math.abs(p.z+6.465)<.01 && p.y>=.01)
          state.crossings.push(Math.sign(p.x-previous.x))
        }
      }
      if (state.contact<landings.length && p.distanceTo(landings[state.contact])<.0001) state.contact++
      previous.copy(p)
    }
    return state
  }
  const home = cat.position.clone(), counter = ninja.position.clone()
  const snow = track(cat,[seat,green,seat,tan,seat,home])
  const tux = track(ninja,[new Vector3(-.158,0,-2.274),seat,green,seat,counter])
  for (let i=0; i<=62*60; i++) {
    pets.update(i/60,1/60,camera,i%2===0)
    snow.update()
    tux.update()
    assert.ok(shadow.position.equals(upper))
    assert.ok(ninja.position.distanceTo(cat.position)>.48,'staggered outings')
  }
  assert.ok(snow.distance>15 && tux.distance>11)
  assert.deepEqual(snow.crossings,[-1,-1,1])
  assert.deepEqual(tux.crossings,[-1,1])
  assert.equal(snow.contact,6)
  assert.equal(tux.contact,5)
  assert.ok(home.equals(cat.position) && counter.equals(ninja.position))
  assert.equal(pets.moving,false)

  // Check the posed models at both rims and in the middle, including the
  // ears and trailing tail. A centre-point test alone misses those collisions.
  camera.position.set(.32,1.5,-6.465)
  camera.lookAt(-1.304,.2,-6.465)
  const v = new Vector3()
  for (const [actor,times] of [
    [cat,[8.14,8.43,8.68,8.92,23.94,24.18,24.52,34.54,34.85,35.22]],
    [ninja,[40.78,41.08,41.43,41.77,52.13,52.42,52.75]]
  ]) {
    const mesh = actor.children.find(child=>child.isSkinnedMesh)
    for (const time of times) {
      pets.update(time,1/60,camera,false)
      assert.ok(actor.visible)
      actor.updateMatrixWorld(true)
      let inside = 0
      for (let j=0;j<mesh.geometry.attributes.position.count;j++) {
        mesh.getVertexPosition(j,v).applyMatrix4(mesh.matrixWorld)
        if (v.x< -1.664 || v.x> -.944) continue
        assert.ok(Math.hypot(v.y-.194,v.z+6.465)<.18,'tube clearance at '+time)
        inside++
      }
      assert.ok(inside>0,'sample actually covers the tunnel')
    }
  }

  // Jump ahead from an offscreen interval. A narrow camera sees Snowball
  // on the floor but excludes the old perch, so stale culling bounds fail.
  camera.fov = 25
  camera.updateProjectionMatrix()
  camera.position.set(.25,1.35,-5.462)
  camera.lookAt(-.43,.2,-6.465)
  pets.update(outingInterval+6.95,1/60,camera,true)
  assert.ok(cat.visible && pets.moving)
  assert.ok(!shadow.visible)
  const mouth = cat.getObjectByName('Mouth')
  scene.updateMatrixWorld(true)
  const direction = mouth.parent.getWorldPosition(new Vector3()).sub(camera.position).normalize()
  assert.equal(pets.tap(new Raycaster(camera.position,direction)),true)
  pets.update(outingInterval+7.15,.2,camera,true)
  assert.ok(mouth.scale.x>.9)
})
