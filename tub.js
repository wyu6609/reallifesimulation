import { MathUtils } from 'three'

// Blender floor coordinates in metres. Use the same profile when stepping
// in or out, including when the walker stops or reverses over the rim.
export function tubHeight(x, y) {
  if (y >= 1.20 || y < .12 || x <= 1.50 || x >= 3) return 0
  // Fade the approach at the two sides of the opening, so walking past
  // the curtain or vanity doesn't cause a sudden change in eye height.
  // Inside the basin the floor continues another 38 cm behind the curtain.
  const left = MathUtils.lerp(1.68, 2.06, MathUtils.smoothstep(y, .52, .88))
  const edge = Math.max(left - x, x - 2.82, 0)
  const across = 1 - MathUtils.smoothstep(edge, 0, .18)
  // The knees lift over the high lip, keeping the head below the curtain rod.
  return across * .136 * (1 - MathUtils.smoothstep(y, .52, 1.20))
}

// The 26 cm sock is centred ahead of the ankle. Account for its projected
// length when turning sideways or backing over the rim.
export function tubFootHeight(x, y, facing) {
  if (x < 1.14 || x > 3.18 || y > 1.20) return 0
  const span = .054 + .081 * Math.abs(Math.cos(facing))
  const toLip = Math.max(y - .88, .79 - y) - span
  const base = y < .79 ? .136 : 0
  return MathUtils.lerp(.465, base, MathUtils.smoothstep(toLip, 0, .15))
}
