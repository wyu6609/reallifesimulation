import { Frustum, Matrix4, Sphere, Vector3 } from 'three'
import { createCats } from './src/cats.js'

// A segment from the eye to the padded silhouette must pass through the
// bedroom doorway. Test both X faces of the silhouette, including the tail.
function inRoom(eye, p) {
  const wall = .78
  if (eye.x > wall && eye.z > -2.96) return false
  if ((eye.x - wall) * (p.x - wall) >= 0) return true
  const a = (wall-eye.x)/(p.x-eye.x-.32)
  const b = (wall-eye.x)/(p.x-eye.x+.32)
  const dz = p.z-eye.z
  const min = eye.z + Math.min(a*(dz-.32), b*(dz-.32))
  const max = eye.z + Math.max(a*(dz+.32), b*(dz+.32))
  return min < -4.55 && max > -5.52
}

// The apartment meshes contain baked colours. On a possible hit, test them
// against the same ray so a tap can't pet a cat through a partition or desk.
export function createPets(scene, cache) {
  const cats = createCats(scene, cache)
  const hits = []
  const floorRoute = new Sphere(new Vector3(-1.06,.71,-6.89),1.46)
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
        // Keep a view of the floor ticking even while the hammock is offscreen.
        if (eye.x<.78 && eye.z<-4.4 && frustum.intersectsSphere(floorRoute)) active = true
      }
      // Neither the vanity nor its reflected view can see the animals.
      // Absolute time keeps Loki's glance synced even across room changes.
      root.visible = inRoom(eye, root.position) && frustum.intersectsSphere(pet.bounds)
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
