import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Raycaster, Scene, Vector3 } from 'three'
import { createPets } from '../pets.js'
import { createResident } from '../resident.js'
import { islandCat, islandSeat } from '../src/island.js'

test('The four cats keep their perches and Loki follows typing pauses and taps', () => {
  const scene = new Scene(), camera = new PerspectiveCamera(68, 1.6)
  const pets = createPets(scene)
  const loki = scene.getObjectByName('Loki')
  assert.deepEqual(loki.position.toArray(), [islandCat.x, islandCat.y, islandCat.z])
  for (const [name, height] of [['Ninja', .92], ['Snowball', .877], ['Shadow', 1.381]]) {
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
