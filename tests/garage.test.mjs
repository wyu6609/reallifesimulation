import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Raycaster, Scene, Vector3 } from 'three'
import { createLevels } from '../level.js'

const noop = () => {}

// Keep the production vehicle, geometry, raycasting, rig and collision code.
// Stub only browser services and GPU output. Reduced motion finishes each
// panel on the next update, so this never depends on a real-time delay.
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
  return {
    domElement: { addEventListener: noop, width: 480, height: 320 },
    extensions: { has: () => false }, getContext: () => ({ isContextLost: () => false }),
    getRenderTarget: () => null, setRenderTarget: noop, compile: noop,
    render: scene => scene.updateMatrixWorld(true), shadowMap: {}, renderLists: { dispose: noop }
  }
}

test('B1 round trip retains the player, all six panel targets and live door collisions', async t => {
  const scene = new Scene(), camera = new PerspectiveCamera(68, 1.5, .028, 26)
  const home = { x:.21, y:1.35, yaw:1.43, pitch:-.18 }, pose = { ...home }
  let walls
  const levels = createLevels(headless(t), scene, camera, pose, noop, noop,
    (active, obstacles) => { walls = obstacles })
  const frame = (tier=2) => { levels.update(1, 1/60, tier, false); levels.draw() }
  frame()
  const player = scene.getObjectByName('Player')
  const visit = levels.enter()
  assert.ok(levels.busy)
  assert.equal(await levels.enter(), false, 'reject a second concurrent trip')
  assert.ok(await visit)
  frame()
  assert.ok(player.getObjectByName('Left Air Max'))
  assert.equal(player.parent.name, 'B1')
  const original = walls
  const blocked = (x,y) => original.some(([a,b,c,d]) => x>a-.18 && x<c+.18 && y>b-.18 && y<d+.18)
  assert.ok(!blocked(pose.x,pose.y), 'elevator spawn clear')
  assert.ok(blocked(0,2.35), 'car body solid in walking coordinates')
  assert.ok(!blocked(1.65,1.91), 'driver-side aisle clear with door closed')

  // Downgrade before picking to exercise the reduced render geometry too.
  frame(0)
  const pick = (x,y,z,dx,dy,dz) =>
    levels.tap(new Raycaster(new Vector3(x,y,z), new Vector3(dx,dy,dz).normalize()))
  assert.equal(pick(2,.91,-2.08,-1,0,0), 'Open driver door')
  assert.equal(pick(-2,.91,-2.08,1,0,0), 'Open passenger door')
  assert.equal(pick(2,.87,-3.036,-1,0,0), 'Open left rear door')
  assert.equal(pick(-2,.87,-3.036,1,0,0), 'Open right rear door')
  assert.equal(pick(0,1.11,-6.46,0,0,1), 'Open liftgate')
  assert.equal(pick(0,1.6,1.5,0,-.29,-1), 'Open hood')
  frame(0)
  assert.ok(blocked(1.65,1.91), 'opened door updates the same collision list')
  assert.equal(pick(2,.91,-1.9,-1,0,0), 'Close driver door')
  frame(0)
  assert.ok(!blocked(1.65,1.91), 'closing the door clears its swept area')
  assert.ok(levels.leave())
  frame()
  assert.equal(walls, null)
  assert.deepEqual(pose, home)
  assert.equal(scene.getObjectByName('Player'), player)
  assert.ok(player.getObjectByName('Left sock'))
})
