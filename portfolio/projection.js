import * as THREE from 'three'
import { phoneDisplay } from '../src/player/smartphone.js'

const WIDTH = 1440
const HEIGHT = 600

// Some WebKit compositors parse matrix3d but flatten the perspective divide.
// Measure a projected 100px edge once instead of guessing from a user agent.
function supportsPerspective() {
  const probe = document.createElement('div')
  probe.style.cssText =
    'position:fixed;visibility:hidden;height:100px;transform-origin:0 0;' +
    'transform:matrix3d(1,0,0,0,0,1,0,0.01,0,0,1,0,0,0,0,1)'
  document.body.append(probe)
  const height = probe.getBoundingClientRect().height
  probe.remove()
  return Math.abs(height - 50) < 1
}

// Fit a parallelogram inside the projected glass when only 2D transformations
// are available. Use the most distant corner to keep both edges on the panel.
function flatten(m, { width, height }) {
  const u = width / 2
  const v = height / 2
  const depth = m[15] + m[3] * u + m[7] * v
  if (depth <= 0) return 'scale(0)'
  const far = depth + Math.abs(m[3] * u) + Math.abs(m[7] * v)
  const x = (m[12] + m[0] * u + m[4] * v) / depth
  const y = (m[13] + m[1] * u + m[5] * v) / depth
  const a = (m[0] - x * m[3]) / far
  const b = (m[1] - y * m[3]) / far
  const c = (m[4] - x * m[7]) / far
  let d = (m[5] - y * m[7]) / far
  let top = y - b * u - d * v
  // When looking straight at the monitor we can fit the entire vertical span.
  if (Math.abs(m[3]) < 1e-10 && m[15] > 0 && m[15] + m[7] * height > 0) {
    top = m[13] / m[15]
    d = ((m[13] + m[5] * height) / (m[15] + m[7] * height) - top) / height
  }
  return 'matrix(' + [a, b, c, d, x - a * u - c * v, top].join(',') + ')'
}

// Project every edge vertex of the curved panel from the seated eye onto the
// panel's tangent plane. A single browser frame keeps normal links, scrolling,
// forms, selection, accessibility and keyboard focus, even when the user turns.
export function panelProjection(geometry, eye, cache, compact = false) {
  const positions = geometry.attributes.position
  const row = positions.count / 2
  // A chair swivel changes the eye on every frame. Reuse one set of
  // coordinates instead of allocating two objects per curved screen edge.
  const result = cache ?? {
    width: WIDTH, height: HEIGHT, matrix: new THREE.Matrix4(),
    x: new Float64Array(positions.count), y: new Float64Array(positions.count),
    edge: new Array(positions.count), yLabel: new Array(positions.count),
  }
  const { x, y, edge, yLabel } = result
  let left = Infinity, right = -Infinity, top = -Infinity, bottom = Infinity
  for (let i = 0; i < positions.count; i++) {
    const j = i < row ? i : row * 3 - i - 1
    const t = eye.z / (eye.z - positions.getZ(j))
    x[i] = eye.x + t * (positions.getX(j) - eye.x)
    y[i] = eye.y + t * (positions.getY(j) - eye.y)
    left = Math.min(left, x[i])
    right = Math.max(right, x[i])
    top = Math.max(top, y[i])
    bottom = Math.min(bottom, y[i])
  }
  const w = right - left, h = top - bottom
  // The mobile mask can follow the same glass with twelve chords per
  // edge. Keep every vertex for the fit and hit-test transform.
  const stride = compact && row === 49 ? 4 : 1
  const count = 2 * Math.ceil(row / stride)
  // On this cylindrical panel the rims share X and mirrored columns
  // share Y. Reuse decimal strings only for exact matches, even when a
  // future panel has asymmetric curvature. The lower rim winds backwards.
  for (let i = 0, k = 0; i < row; i += stride, k++) {
    const j = positions.count - 1 - i
    const upper = row - 1 - i, lower = row + i
    const xTop = (((x[i] - left) / w) * 100).toFixed(4) + '% '
    const xBottom = x[j] === x[i] ? xTop : (((x[j] - left) / w) * 100).toFixed(4) + '% '
    yLabel[i] = i > upper && y[i] === y[upper] ? yLabel[upper] : (((top - y[i]) / h) * 100).toFixed(4) + '%'
    yLabel[j] = j < lower && y[j] === y[lower] ? yLabel[lower] : (((top - y[j]) / h) * 100).toFixed(4) + '%'
    edge[k] = xTop + yLabel[i]
    edge[count-1-k] = xBottom + yLabel[j]
  }
  edge.length = count
  result.compact = compact
  result.mask = 'polygon(' + edge.join(',') + ')'
  result.matrix.set(w / WIDTH, 0, 0, left, 0, -h / HEIGHT, 0, top, 0, 0, 1, 0, 0, 0, 0, 1)
  return result
}

// Fit the same live document to the physical glass of the desk and the phone.
// The transform is updated only if the lens, object or viewport has moved.
export function createProjection(monitor, camera, screen) {
  const perspective = supportsPerspective()
  const eye = new THREE.Vector3(), previousEye = new THREE.Vector3(NaN, 0, 0)
  const local = new THREE.Matrix4(), css = new THREE.Matrix4()
  const last = new THREE.Matrix4(), viewport = new THREE.Matrix4()
  const phone = {
    width: phoneDisplay.pixelsX, height: phoneDisplay.pixelsY,
    matrix: new THREE.Matrix4().set(
      phoneDisplay.width / phoneDisplay.pixelsX, 0, 0, -phoneDisplay.width/2,
      0, -phoneDisplay.height / phoneDisplay.pixelsY, 0, phoneDisplay.height/2,
      0, 0, 1, 0, 0, 0, 0, 1),
    mask: 'inset(0 round 31px)',
  }
  let desktop, previousPanel
  return function project(panel, width, height) {
    const w = width / 2, h = height / 2
    let layout = phone
    if (panel === screen) {
      local.copy(screen.matrixWorld).invert()
      eye.copy(camera.position).applyMatrix4(local)
      if (!eye.equals(previousEye)) {
        desktop = panelProjection(screen.geometry, eye, desktop, width < 680)
        previousEye.copy(eye)
        previousPanel = null
      }
      layout = desktop
    }
    viewport.set(w,0,0,w, 0,-h,0,h, 0,0,1,0, 0,0,0,1)
    css.multiplyMatrices(viewport, camera.projectionMatrix)
      .multiply(camera.matrixWorldInverse).multiply(panel.matrixWorld).multiply(layout.matrix)
    const m = css.elements
    m[2] = m[6] = m[8] = m[9] = m[11] = m[14] = 0
    m[10] = 1
    if (panel !== previousPanel) {
      monitor.style.clipPath = layout.mask
      previousPanel = panel
    }
    if (!last.equals(css)) {
      monitor.style.transform = perspective ? 'matrix3d(' + m.join(',') + ')' : flatten(m,layout)
      last.copy(css)
    }
  }
}
