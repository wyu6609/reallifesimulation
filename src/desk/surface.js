import * as THREE from 'three'

export const reduceMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

export function texture(width, height, artist, pixel = false) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  artist(canvas.getContext('2d'), width, height)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  if (pixel) map.magFilter = THREE.NearestFilter
  map.anisotropy = 4
  return map
}
