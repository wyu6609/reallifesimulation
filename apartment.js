// Convert the walker's floor coordinates to Three's Y-up scene.
import { HemisphereLight, DirectionalLight } from 'three'
import { advanceGait } from './src/navigation.js'
import { createPlayerBody } from './src/player/body.js'
import { createSound } from './src/sound.js'
import { tubHeight, tubFootHeight } from './tub.js'

const cat = { meow() {} }

export function createApartment(scene, camera, pose, wake) {
  const sound = createSound()
  const body = createPlayerBody(scene)
  const gait = { pace: 0, stride: 0, steps: 0 }
  const player = { x: pose.x, z: -pose.y, y: 1.575, pitch: pose.pitch, yaw: -pose.yaw }
  const state = { player, gait, walking: true }
  // The baked apartment needs no dynamic lighting, but the avatar and
  // other characters should reflect the current daylight.
  const skylight = new HemisphereLight(0xffeedf, 0xa48076, 1.74)
  const key = new DirectionalLight(0xfff4e7, 1.12)
  key.position.set(4, 6, -2)
  scene.add(skylight, key)
  sound.setListener(camera)
  document.getElementById('sound')?.addEventListener('click', wake)

  function update(time, dt, outside) {
    const distance = Math.hypot(pose.x - player.x, pose.y + player.z)
    // A jump to a room bookmark should not swing a leg or play a footstep.
    if (distance > .32) gait.stride = gait.pace = 0
    else if (distance || gait.pace || gait.stride) {
      advanceGait(gait, distance, dt)
      if (gait.pace < .001 && gait.stride < .001) gait.stride = gait.pace = 0
    }
    player.x = pose.x
    player.y = pose.eyeHeight ?? 1.575
    player.z = -pose.y
    player.yaw = -pose.yaw
    player.pitch = pose.pitch
    camera.position.set(player.x, player.y, player.z)
    camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ')

    // Solve the gait and phone grip on level ground before applying the
    // height of the tub to the entire rig.
    const firstPersonOnly = pose.y > 4.94 || pose.x < -2.81
    state.floorHeight = tubHeight(pose.x, pose.y)
    state.footHeight = pose.x > 1.6 && pose.x < 3.18 && pose.y < 1.48 ? tubFootHeight : null
    const avatar = body(camera, state, time, dt, firstPersonOnly)
    player.y += state.floorHeight
    camera.position.y = player.y
    if (avatar.visible) avatar.position.y += state.floorHeight
    skylight.intensity = 1.74 + (.43 - .22 * outside.clouds) * outside.day
    key.intensity = 1.12 + .18 * outside.dusk
    sound.update(state, outside, time)
    return gait.pace > 0 || gait.stride > 0
  }

  return {
    update,
    get phoneScreen() { return body.phoneScreen },
    setPhone(value) { state.phoneAmount=value },
    click() { sound.click() },
    meow() { sound.meow(cat) }
  }
}
