// The walk controller uses floor coordinates. The original Daydream engines
// use a Three.js Y-up world and measure yaw counterclockwise from -Z.
import { HemisphereLight, DirectionalLight } from 'three'
import { createGarage } from './src/garage.js'
import { advanceGait } from './src/navigation.js'
import { createPlayerBody } from './src/player/body.js'
import { createSound } from './src/sound.js'
import { tubHeight, tubFootHeight } from './tub.js'

const silentOutside = { windSpeed: 0, day: 0, dusk: 0, clouds: 0, rain: 0, snow: 0, fog: 0, night: 1 }
const cat = { meow() {} }
const painted = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))

export function createLevels(renderer, scene, camera, pose, wake, showLoading, onChange) {
  const mobile = matchMedia('(pointer:coarse)').matches
  const quality = { tier: mobile ? 1 : 2 }
  const sound = createSound()
  const body = createPlayerBody(scene)
  const gait = { pace: 0, stride: 0, steps: 0 }
  const player = { x: pose.x, z: -pose.y, y: 1.575, pitch: pose.pitch, yaw: -pose.yaw }
  const state = { player, gait, walking: true, garage: false }
  let avatar, returnPose, rects, errorTimer
  // The apartment has baked lighting. These lights affect the original
  // avatar's standard materials, including the reflection in the vanity.
  const skylight = new HemisphereLight(0xffeedf, 0xa48076, 1.74)
  const key = new DirectionalLight(0xfff4e7, 1.12)
  key.position.set(4, 6, -2)
  scene.add(skylight, key)
  sound.setListener(camera)
  document.getElementById('sound')?.addEventListener('click', wake)
  const loader = {
    step(message, percent) {
      clearTimeout(errorTimer)
      showLoading(message, percent)
    },
    async stage(message, percent) {
      showLoading(message, percent)
      // Paint the text and progress before starting each CPU-heavy stage.
      await painted()
    },
    finish() { showLoading(null) },
    error(message, duration) {
      showLoading(message, 0)
      clearTimeout(errorTimer)
      errorTimer = setTimeout(() => showLoading(null), duration)
    }
  }
  const garage = createGarage(renderer, sound, loader, quality, () => {})
  renderer.domElement.addEventListener('webglcontextlost', () => garage.releaseTargets())
  window.addEventListener('pagehide', e => {
    if (!e.persisted) {
      clearTimeout(errorTimer)
      garage.dispose()
    }
  })

  function position() {
    player.x = pose.x
    player.y = garage.active ? 1.62 : pose.eyeHeight ?? 1.575
    player.z = -pose.y
    player.yaw = -pose.yaw
    player.pitch = pose.pitch
    camera.position.set(player.x, player.y, player.z)
    camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ')
  }

  // The last set of obstacles follows the swept doors. Keep the very same
  // arrays the walker was given at arrival, updating only while they move.
  function syncBarriers() {
    const obstacles = garage.obstacles
    for (let i = 0; i < obstacles.length; ++i) {
      const o = obstacles[i], r = rects[i]
      r[0] = o.x - o.w * .5
      r[1] = -o.z - o.d * .5
      r[2] = o.x + o.w * .5
      r[3] = -o.z + o.d * .5
    }
  }

  function arrive() {
    state.garage = garage.active
    gait.stride = gait.pace = 0
    position()
    onChange(state.garage, rects)
    wake()
  }

  async function enter() {
    if (garage.busy || garage.active) return false
    const upstairs = { x: pose.x, y: pose.y, yaw: pose.yaw, pitch: pose.pitch }
    sound.meow(null)
    try { await garage.enter() }
    catch {
      // createGarage has released partial resources and shown the recovery UI.
      wake()
      return false
    }
    returnPose = upstairs
    const spawn = garage.spawn
    pose.x = spawn.x
    pose.y = -spawn.z
    pose.yaw = -spawn.yaw
    pose.pitch = spawn.pitch
    rects = garage.obstacles.map(() => [0, 0, 0, 0])
    syncBarriers()
    arrive()
    return true
  }

  function leave() {
    if (garage.busy || !garage.active) return false
    garage.leave()
    Object.assign(pose, returnPose)
    rects = null
    arrive()
    return true
  }

  function update(time, dt, tier, moving, outside=silentOutside) {
    quality.tier = tier ?? quality.tier
    if (garage.busy) return false
    dt = Math.min(.1, Math.max(0, dt))
    const distance = Math.hypot(pose.x - player.x, pose.y + player.z)
    // A bookmark jump or a level change must neither swing a leg nor emit a step.
    if (distance > .32) gait.stride = gait.pace = 0
    else if (distance || gait.pace || gait.stride) {
      advanceGait(gait, distance, dt)
      if (gait.pace < .001 && gait.stride < .001) gait.stride = gait.pace = 0
    }
    position()
    if (garage.active) {
      const doors = garage.moving
      garage.update(camera, player, dt, quality.tier <= 1, quality.tier === 0)
      pose.x = player.x // A swinging car door can push the player sideways.
      if (doors) syncBarriers()
    }
    const room = garage.active ? garage.scene : scene
    const firstPersonOnly = garage.active || pose.y > 4.94 || pose.x < -2.81
    const rise = garage.active ? 0 : tubHeight(pose.x, pose.y)
    state.floorHeight = rise
    state.footHeight = !garage.active && pose.x > 1.6 && pose.x < 3.18 && pose.y < 1.48
      ? tubFootHeight : null
    avatar = body(camera, state, time, dt, room, firstPersonOnly)
    if (!garage.active) {
      // Solve the gait and phone grip on level ground before translating
      // the entire rig. position() and body() reset these on each frame.
      player.y += rise
      camera.position.y = player.y
      if (avatar.visible) avatar.position.y += rise
      skylight.intensity = 1.74 + (.43 - .22 * outside.clouds) * outside.day
      key.intensity = 1.12 + .18 * outside.dusk
    }
    sound.update(state, outside, time)
    // Ignition phases, exhaust, the lamp sweep and mirrors share B1's clock.
    // Let the static apartment go to sleep once both feet have settled.
    return garage.active || gait.pace > 0 || gait.stride > 0
  }

  function tap(raycaster) {
    if (!garage.active || garage.busy) return null
    const action = garage.hit(raycaster)
    if (!action) return null
    action.activate()
    wake()
    return action.label
  }
  return {
    enter, leave, update, tap,
    get phoneScreen() { return body.phoneScreen },
    setPhone(value) { state.phoneAmount=value },
    click() { sound.click() },
    draw() { if (garage.active && avatar) garage.draw(camera, avatar) },
    meow() { if (!garage.active && !garage.busy) sound.meow(cat) },
    get active() { return garage.active },
    get busy() { return garage.busy }
  }
}
