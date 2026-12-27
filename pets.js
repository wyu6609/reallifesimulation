import { Box3, Frustum, Matrix4, Sphere, Vector3 } from 'three'
import { visibleAcrossPartition } from './floorPlan.js'
import { createCats } from './src/cats.js'

// The apartment meshes contain baked colours. On a possible hit, test them
// against the same ray so a tap can't pet a cat through a partition or desk.
export function createPets(scene, cache) {
  const cats = createCats(scene, cache)
  const hits = []
  const lounge = new Box3(new Vector3(-2.97,0,-8.13),new Vector3(.62,2.25,-4.07))
  const hall = new Box3(new Vector3(-.72,0,-5.54),new Vector3(.13,.55,-2.02))
  const bedroom = new Box3(new Vector3(.08,0,-8.2),new Vector3(2.71,1.08,-5.04))
  let moving = false
  const frustum = new Frustum(), clip = new Matrix4()
  for (const cat of cats) {
    cat.root.updateMatrixWorld(true)
    cat.bounds = new Sphere(cat.root.position.clone(), .47)
    cat.bounds.center.y += .2
    cat.hiddenTime = 0
  }

  function update(time, dt, camera, low = false, outingOffset = 0) {
    const eye = camera.position
    camera.updateWorldMatrix(true,false)
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    moving = false
    // A view of an empty part of the route may soon have a visitor.
    let active = (frustum.intersectsBox(lounge) && visibleAcrossPartition(eye,-2.97,-8.13,.62,-4.07)) ||
      (frustum.intersectsBox(hall) && visibleAcrossPartition(eye,-.72,-5.54,.13,-2.02)) ||
      (frustum.intersectsBox(bedroom) && visibleAcrossPartition(eye,.08,-8.2,2.71,-5.04))
    for (const pet of cats) {
      const root = pet.root
      if (pet.walk) {
        pet.walk.sample(time + outingOffset)
        pet.bounds.center.copy(root.position)
        pet.bounds.center.y += .2
      }
      // Neither the vanity nor its reflected view can see the animals.
      // Absolute time keeps Loki's glance synced even across room changes.
      const {x,z}=root.position
      root.visible = visibleAcrossPartition(eye, x-.32, z-.32, x+.32, z+.32) &&
        frustum.intersectsSphere(pet.bounds)
      if (root.visible) {
        active = true
        if (pet.walk?.moving) moving = true
        pet.update(time, dt + pet.hiddenTime, eye, low)
        pet.hiddenTime = 0
      } else {
        pet.hiddenTime += dt
      }
    }
    return active
  }
  function tap(raycaster) {
    const far = raycaster.far
    try {
      let nearest = null
      raycaster.far = Math.min(far, 3.75)
      for (const cat of cats) {
        if (!cat.root.visible) continue
        hits.length = 0
        cat.root.updateMatrixWorld(true)
        raycaster.intersectObject(cat.root, true, hits)
        if (hits.length && hits[0].distance <= raycaster.far) {
          nearest = cat
          raycaster.far = hits[0].distance
        }
      }
      if (!nearest) return false
      raycaster.far -= .005
      hits.length = 0
      for (const mesh of scene.children) {
        if (!mesh.visible || !mesh.geometry?.attributes.baked) continue
        raycaster.intersectObject(mesh, false, hits)
        if (hits.length) return false
      }
      nearest.pet()
      return true
    } finally {
      hits.length = 0
      raycaster.far = far
    }
  }
  return { update, tap, get moving(){ return moving } }
}
