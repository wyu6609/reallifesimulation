import * as THREE from 'three'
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
    // The entry can see the monitors. Retain the sliver of the portrait
    // screen visible on the way through the open bedroom door.
    const doorway = eye.x>.84 && eye.z < -4.4 && eye.z > -5.5 &&
      eye.z+(bounds.max.z-eye.z)*(.72-eye.x)/(bounds.min.x-eye.x)>-5.5
    root.visible=(eye.x<=.84 || doorway) && frustum.setFromProjectionMatrix(clip).intersectsBox(bounds)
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
