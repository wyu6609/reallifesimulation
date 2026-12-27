import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Raycaster, Scene, Vector3 } from 'three'
import { createPets } from '../pets.js'
import { createResident } from '../resident.js'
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

test('Snowball clears the desk, lands, takes a walk and returns to the lower hammock', () => {
  const scene = new Scene(), camera = new PerspectiveCamera(82, 1.4)
  const pets = createPets(scene)
  const cat = scene.getObjectByName('Snowball'), shadow = scene.getObjectByName('Shadow')
  const home = new Vector3(-1.166, 1.133, -7.618)
  const upper = new Vector3(-1.108, 1.448, -8.075)
  const previous = home.clone()
  camera.position.set(-.84, 1.55, -5.24)
  camera.lookAt(-1, .89, -6.96)
  let landed = false, walked = 0, jumping = false
  for (let i=0; i<=660; i++) {
    pets.update(i/30, 1/30, camera, i%2===0)
    const p = cat.position
    assert.ok(p.distanceTo(previous)<.17, 'no discontinuous jumps')
    assert.ok(p.y>=-1e-8 && p.y<1.3)
    assert.ok(shadow.position.equals(upper))
    if (p.y===0) {
      assert.ok(p.x>-1.5 && p.x<-.46 && p.z> -7.21 && p.z< -5.68)
      if (previous.y===0) walked+=p.distanceTo(previous)
      landed = true
    } else if (p.y>.25 && p.y<1) jumping = true
    previous.copy(p)
  }
  assert.ok(landed && jumping && walked>2.75)
  assert.ok(home.equals(cat.position))
  assert.equal(pets.moving,false)

  // Jump ahead from an offscreen interval. A narrow camera sees the cat on
  // the floor but excludes its old perch, so stale culling bounds would fail.
  camera.fov = 25
  camera.updateProjectionMatrix()
  camera.position.set(-1.48, 1.43, -5.68)
  camera.lookAt(-.69,.2,-6.48)
  pets.update(33+10.82, 1/60, camera, true)
  assert.ok(cat.visible && pets.moving)
  assert.ok(!shadow.visible)
  const mouth = cat.getObjectByName('Mouth')
  scene.updateMatrixWorld(true)
  const direction = mouth.parent.getWorldPosition(new Vector3()).sub(camera.position).normalize()
  assert.equal(pets.tap(new Raycaster(camera.position, direction)),true)
  pets.update(33+11.02,.2,camera,true)
  assert.ok(mouth.scale.x>.9)
})
