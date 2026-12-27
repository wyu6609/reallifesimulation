import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Scene } from 'three'
import { createApartment } from '../apartment.js'
import { detailViews, stops } from '../walk.js'
import { tubHeight } from '../tub.js'

const noop = () => {}

// Exercise the actual avatar and sound wiring with minimal browser services.
function headless(t) {
  const media = query => ({ matches: query.includes('reduced-motion') })
  const gradient = () => ({ addColorStop: noop })
  const context = new Proxy({
    createLinearGradient: gradient, createRadialGradient: gradient,
    measureText: text => ({ width: text.length * 6 }),
    createImageData: (w,h) => ({ data: new Uint8ClampedArray(w*h*4) })
  }, { get: (obj,k) => obj[k] ?? noop })
  const sound = { addEventListener: noop, getAttribute: () => 'false', setAttribute: noop }
  const globals = {
    Path2D: class {},
    window: { matchMedia: media, addEventListener: noop },
    document: {
      getElementById: id => id === 'sound' ? sound : null,
      addEventListener: noop, createElement: () => ({ getContext: () => context })
    },
    matchMedia: media, requestAnimationFrame: queueMicrotask
  }
  for (const [key,value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key)
    t.after(() => previous ? Object.defineProperty(globalThis, key, previous) : delete globalThis[key])
    Object.defineProperty(globalThis, key, { configurable:true, value })
  }
}

test('The apartment keeps the same player and phone when walking and switching views', t=>{
  headless(t)
  const scene = new Scene(), camera = new PerspectiveCamera(68, 1.5, .028, 78)
  const pose = { ...stops[0] }
  const home = createApartment(scene,camera,pose,noop)
  let time = 0
  const frame = () => home.update(time+=1/60,1/60,{clouds:.25,day:.85,dusk:.05})
  assert.equal(frame(),false)
  const player = scene.getObjectByName('Player')
  assert.ok(player.getObjectByName('Left sock') && player.getObjectByName('Right sock'))
  pose.y+=.03
  assert.equal(frame(),true)
  Object.assign(pose,detailViews.get('front-door'))
  assert.equal(frame(),false,'a room jump stops the gait')
  assert.deepEqual(camera.position.toArray(),[pose.x,1.575,-pose.y])
  Object.assign(pose,{x:2.38,y:.5})
  frame()
  assert.equal(camera.position.y,1.575+tubHeight(pose.x,pose.y))
  Object.assign(pose,detailViews.get('nap'))
  frame()
  assert.equal(camera.position.y,pose.eyeHeight)
  home.setPhone(1)
  frame()
  assert.ok(home.phoneScreen.parent.visible)
  home.setPhone(0)
  frame()
  assert.equal(home.phoneScreen.parent.visible,false)
  assert.equal(player.parent,scene)
})
