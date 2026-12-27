import * as THREE from 'three'
import { visibleAcrossPartition } from './floorPlan.js'
import { buildStation } from './src/desk/station.js'
import { reduceMotion } from './src/desk/surface.js'

// Original display artwork baked from Simulation's avatar and wallpaper
// painters. No procedural cloud generation or GPU readback on startup.
function screenMap(url,wake) {
  const map = new THREE.TextureLoader().load(url, wake)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return map
}

export function createDesk(scene,wake) {
  const root = new THREE.Group()
  root.name = 'Standing workstation'
  const maps = {
    main: screenMap(new URL('./src/desk/home.webp', import.meta.url).href,wake),
    portrait: new THREE.MeshBasicMaterial({
      map:screenMap(new URL('./src/desk/meadow.webp', import.meta.url).href,wake)
    })
  }
  const {screen, portrait, glass, updateFans, updateKeys, matBudget, legendBudget} = buildStation(root,maps)
  root.position.set(.105,.303,-8.525)
  root.updateMatrixWorld(true)
  root.traverse(obj => {obj.matrixAutoUpdate=false})
  scene.add(root)
  const bounds = new THREE.Box3().setFromObject(root)
  const clip = new THREE.Matrix4(), frustum = new THREE.Frustum()
  let reduced = false
  function update(time,dt,camera,low) {
    const eye=camera.position
    camera.updateWorldMatrix(true,false)
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    root.visible=visibleAcrossPartition(eye, bounds.min.x, bounds.min.z, bounds.max.x, bounds.max.z) &&
      frustum.setFromProjectionMatrix(clip).intersectsBox(bounds)
    if(!root.visible) return false
    if(low!==reduced) {
      matBudget(low)
      legendBudget(low)
      reduced=low
    }
    if(reduceMotion || eye.z > -3.7) return false
    updateFans(time)
    updateKeys(time)
    return true
  }
  return {root,screen,portrait,glass,update}
}
