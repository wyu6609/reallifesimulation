// Coordinates in the rebuilt apartment: the foyer is at Z=0 and the two
// banks of windows are at Z=-8.42. The walk-in closet shares the wood floor.
const clamp = value => Math.max(0, Math.min(1, value))
function onTile(x, z) {
  return x >= .82 && z <= -.12 && z >= -2.94
}

export function footfall({ x, z }, pace = 1, variation = Math.random(), garage = false) {
  return {
    surface: garage ? 'concrete' : onTile(x, z) ? 'tile' : 'wood',
    level: 0.68 + 0.27 * pace + 0.05 * variation,
    rate: 0.96 + 0.02 * pace + 0.04 * variation,
  }
}

export function windowAcoustics({ x, z }, yaw) {
  const mix = z < -3.05 ? clamp(.5 + (x - .78) / 1.6) : 0
  let dx = (-1.95 + 4.10 * mix - x) * .45, dz = -8.42 - z
  let level = 1, cutoff = 9600 - 4400 * clamp((-dz - 1) / 5)
  if (onTile(x, z)) {
    // Direct the muffled outdoor sound through the open bathroom door.
    dx = .78 - x
    dz = -1.39 - z
    level = .64
    cutoff = 1900
  } else if (z > -4.7116) {
    const hall = clamp((z + 4.7116) / 2.8)
    level -= .2 * hall
    cutoff -= 2200 * hall
  }
  const side = (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / Math.max(1, Math.hypot(dx, dz))
  return { level, cutoff, pan: .32 * side }
}
