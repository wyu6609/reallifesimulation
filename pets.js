import { Frustum, Matrix4, Sphere, Vector3 } from 'three'
import { visibleAcrossPartition } from './floorPlan.js'
import { createCats } from './src/cats.js'

// The apartment meshes contain baked colours. On a possible hit, test them
// against the same ray so a tap can't pet a cat through a partition or desk.
export function createPets(scene, cache) {
  const cats = createCats(scene, cache)
  const hits = []
  const route = new Sphere(new Vector3(-1.18,1,-6.5),2.5)
  let moving = false
  const frustum = new Frustum(), clip = new Matrix4()
  for (const cat of cats) {
    cat.root.updateMatrixWorld(true)
    cat.bounds = new Sphere(cat.root.position.clone(), .47)
    cat.bounds.center.y += .2
    cat.hiddenTime = 0
  }

  function update(time, dt, camera, low = false) {
    const eye = camera.position
    camera.updateWorldMatrix(true,false)
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    moving = false
    let active = false
    for (const pet of cats) {
      const root = pet.root
      if (pet.walk) {
        pet.walk.sample(time)
        pet.bounds.center.copy(root.position)
        pet.bounds.center.y += .2
        // Keep the clock running if a sprint or a tree jump could enter view.
        if (frustum.intersectsSphere(route) && visibleAcrossPartition(eye,-3.1,-8.2,.65,-4.8)) active = true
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
