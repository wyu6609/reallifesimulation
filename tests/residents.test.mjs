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

test('Snowball runs both ways through the tube and lands on each tree, sofa and hammock', () => {
  const scene = new Scene(), camera = new PerspectiveCamera(82, 1.4)
  const pets = createPets(scene)
  const cat = scene.getObjectByName('Snowball'), shadow = scene.getObjectByName('Shadow')
  const home = new Vector3(-1.166, 1.133, -7.618)
  const upper = new Vector3(-1.108, 1.448, -8.075)
  const previous = home.clone()
  camera.position.set(-.84, 1.55, -5.24)
  camera.lookAt(-1, .89, -6.96)
  const landings = [
    new Vector3(-2.669,1.674,-5.217), new Vector3(-2.41,.444,-6.35),
    new Vector3(-2.669,1.412,-7.814), home
  ]
  const crossings = []
  let distance = 0, contact = 0
  for (let i=0; i<=27*60; i++) {
    pets.update(i/60,1/60,camera,i%2===0)
    const p = cat.position
    assert.ok(p.distanceTo(previous)<.105, 'no discontinuous jumps')
    assert.ok(p.y>=0 && p.y<1.9)
    assert.ok(shadow.position.equals(upper))
    if (p.y<.05 && previous.y<.05) {
      distance+=p.distanceTo(previous)
      assert.ok(p.x> -2 && p.x<.49 && p.z> -7.25 && p.z< -5.64)
      if (Math.abs(p.z+6.6)<.2 && (p.x+1.16)*(previous.x+1.16)<0) {
        assert.ok(Math.abs(p.z+6.6)<.01 && p.y>=.01)
        crossings.push(Math.sign(p.x-previous.x))
      }
    }
    if (contact<landings.length && p.equals(landings[contact])) contact++
    previous.copy(p)
  }
  assert.ok(distance>15)
  assert.deepEqual(crossings,[-1,-1,1])
  assert.equal(contact,4)
  assert.ok(home.equals(cat.position))
  assert.equal(pets.moving,false)

  // The nose, paws and trailing tail must fit the 19 cm bore at both rims.
  const mesh = cat.children.find(child=>child.isSkinnedMesh)
  const v = new Vector3()
  for (const time of [6.13,6.3,6.49,6.61,8.84,9.2,9.26,18.93,19.2,19.48]) {
    camera.position.set(.32,1.5,-6.6)
    camera.lookAt(-1.16,.2,-6.6)
    pets.update(time,1/60,camera,false)
    assert.ok(cat.visible)
    cat.updateMatrixWorld(true)
    for (let j=0;j<mesh.geometry.attributes.position.count;j++) {
      mesh.getVertexPosition(j,v).applyMatrix4(mesh.matrixWorld)
      if (v.x< -1.54 || v.x> -.78 || Math.abs(v.z+6.60)>.22) continue
      assert.ok(Math.hypot(v.y-.2,v.z+6.60)<.19,'tube clearance at '+time)
    }
  }

  // Jump ahead from an offscreen interval. A narrow camera sees the cat on
  // the floor but excludes its old perch, so stale culling bounds would fail.
  camera.fov = 25
  camera.updateProjectionMatrix()
  camera.position.set(.25,1.35,-5.462)
  camera.lookAt(-.01,.2,-7.05)
  pets.update(27+17.75,1/60,camera,true)
  assert.ok(cat.visible && pets.moving)
  assert.ok(!shadow.visible)
  const mouth = cat.getObjectByName('Mouth')
  scene.updateMatrixWorld(true)
  const direction = mouth.parent.getWorldPosition(new Vector3()).sub(camera.position).normalize()
  assert.equal(pets.tap(new Raycaster(camera.position, direction)),true)
  pets.update(27+17.95,.2,camera,true)
  assert.ok(mouth.scale.x>.9)
})
