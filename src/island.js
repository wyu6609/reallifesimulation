import { MathUtils } from 'three'

// Bedroom workstation. Coordinates are metres in the Three.js Y-up scene.
// Keep the original shared names so the cat and detail selection consume
// exactly the same contact points as the typist's skeleton.
export const islandSeat = { x: 1.78, y: .908, z: -6.9235, yaw: 0 }
export const keyboard = { x: 1.388, y: 1, z: islandSeat.z }
export const laptop = keyboard
export const monitor = { x: 1.14, y: 1.342, z: islandSeat.z + .015 }
export const islandCat = { x: 1.307, y: .948, z: islandSeat.z + .42 }

// Both rigs sample absolute time so they stay in sync even when the typist
// has been out of view. Loki can lag the keys without a per-frame history.
const { smoothstep } = MathUtils
const cycle = (time) => time % 13.8

export function islandGlance(time) {
  const t = cycle(time)
  return smoothstep(t, 7.36, 7.94) - smoothstep(t, 9.13, 9.76)
}

export function typingPause(time) {
  const t = cycle(time)
  return smoothstep(t, 7.01, 7.4) - smoothstep(t, 9.57, 10.08)
}

export function typingActivity(time, pause = typingPause(time)) {
  const t = cycle(time)
  const reading = smoothstep(t, 3.2, 3.48) - smoothstep(t, 4.35, 4.78)
  return 1 - pause - reading
}
