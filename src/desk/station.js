import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { halfCanvas } from '../textureBudget.js'
import { texture, reduceMotion } from './surface.js'
import { addGamingPC } from './pc.js'

// Curve the shell, glass and trim about the same axis. The middle of the panel
// stays at z=0 and the sides wrap towards the player.
function curve(geometry, radius) {
  const p = geometry.attributes.position
  for (let i = 0; i < p.count; i++) {
    const angle = p.getX(i) / radius
    const r = radius - p.getZ(i)
    p.setXYZ(i, Math.sin(angle) * r, p.getY(i), radius - Math.cos(angle) * r)
  }
  geometry.computeVertexNormals()
  return geometry
}

function workbench(scene, area, contactMaterial) {
  const batches = new Map()
  const groups = []
  function zone(name) {
    area = name
  }
  const solid = new THREE.MeshLambertMaterial({ vertexColors: true })
  const led = new THREE.MeshBasicMaterial({ vertexColors: true })
  const mesh = (parent, g, m, x, y, z) => {
    const obj = new THREE.Mesh(g, m)
    obj.position.set(x, y, z)
    parent.add(obj)
    return obj
  }
  const put = (parent, g, c, x, y, z, lit = false) => {
    if (c.isMaterial) return mesh(parent, g, c, x, y, z)
    const obj = mesh(parent, g, lit ? led : solid, x, y, z)
    const color = new THREE.Color(c)
    const attr = new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)
    for (let i = 0; i < attr.count; i++) attr.setXYZ(i, color.r, color.g, color.b)
    g.setAttribute('color', attr)
    const name = lit ? 'Desk LEDs' : area
    if (!batches.has(name)) batches.set(name, [])
    batches.get(name).push(obj)
    return obj
  }
  // A bevel has the same directions and topology at every scale. Weld
  // the untextured template once (56 vertices instead of 324 per box).
  const bevel = mergeVertices(new THREE.BufferGeometry().copy(
    new RoundedBoxGeometry(1, 1, 1, 1, 0.125).deleteAttribute('uv'),
  ))
  const box = (p, x, y, z, w, h, d, c, r = 0, lit = false) => {
    if (!r) return put(p, new THREE.BoxGeometry(w, h, d), c, x, y, z, lit)
    if (c.isMaterial) return put(p, new RoundedBoxGeometry(w, h, d, 1, r), c, x, y, z)
    const g = bevel.clone()
    const { position, normal } = g.attributes
    r = Math.min(r, w / 2, h / 2, d / 2)
    for (let i = 0; i < position.count; i++) {
      position.setXYZ(i,
        Math.sign(position.getX(i)) * (w / 2 - r) + normal.getX(i) * r,
        Math.sign(position.getY(i)) * (h / 2 - r) + normal.getY(i) * r,
        Math.sign(position.getZ(i)) * (d / 2 - r) + normal.getZ(i) * r)
    }
    return put(p, g, c, x, y, z, lit)
  }
  const cylinders = new Map()
  const cyl = (p, x, y, z, top, bottom, h, c, n = 20, lit = false) => {
    if (top !== bottom || c.isMaterial) {
      return put(p, new THREE.CylinderGeometry(top, bottom, h, n), c, x, y, z, lit)
    }
    // Share the seam and cap centers without merging the sharp rim normals.
    if (!cylinders.has(n)) cylinders.set(n, mergeVertices(new THREE.BufferGeometry().copy(
      new THREE.CylinderGeometry(1, 1, 1, n).deleteAttribute('uv'),
    )))
    return put(p, cylinders.get(n).clone().scale(top, h, top), c, x, y, z, lit)
  }
  const pipe = (p, c, r, ...points) => {
    const path = new THREE.CatmullRomCurve3(points.map((pt) => new THREE.Vector3(...pt)))
    return put(p, new THREE.TubeGeometry(path, points.length * 3, r, 5, false), c, 0, 0, 0)
  }
  const group = (x, y, z, yaw = 0, parent = scene) => {
    const p = new THREE.Group()
    groups.push(p)
    p.position.set(x, y, z)
    p.rotation.y = yaw
    parent.add(p)
    return p
  }
  const label = (p, x, y, z, w, h, map) => {
    const mat = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false })
    return put(p, new THREE.PlaneGeometry(w, h), mat, x, y, z)
  }
  const shadows = []
  const shadow = (p, x, y, z, w, d) => {
    const o = mesh(p, new THREE.PlaneGeometry(w, d), contactMaterial, x, y, z)
    o.rotation.x = -Math.PI / 2
    o.raycast = () => {}
    shadows.push(o)
  }
  function bake() {
    // Keep the screen, animated textures and labels separate.
    scene.updateMatrixWorld(true)
    if (shadows.length > 1) {
      // The keyboard, mouse and speakers all use one radial
      // mask. Bake their separate footprints into a single transparent draw.
      const masks = shadows.map(o => {
        o.removeFromParent()
        return o.geometry.applyMatrix4(o.matrixWorld)
      })
      const contacts = new THREE.Mesh(mergeGeometries(masks), contactMaterial)
      contacts.name = 'Desk shadows'
      contacts.raycast = () => {}
      contacts.matrixAutoUpdate = false
      scene.add(contacts)
      for (const mask of masks) mask.dispose()
    }
    for (const [name, batch] of batches) {
      const geometries = batch.map((obj) => {
        // Keep reusable vertices on curved screens, tubes and fabric.
        const g = obj.geometry
        if (!g.index) {
          const index = new Uint16Array(g.attributes.position.count)
          for (let i = 0; i < index.length; i++) index[i] = i
          g.setIndex(new THREE.BufferAttribute(index, 1))
        }
        // The textured pieces aren't in the solid/LED batches.
        g.deleteAttribute('uv')
        if (obj.material === led) g.deleteAttribute('normal')
        g.applyMatrix4(obj.matrixWorld)
        obj.removeFromParent()
        return g
      })
      const merged = new THREE.Mesh(mergeGeometries(geometries), batch[0].material)
      const geometry = merged.geometry
      const { normal, color } = geometry.attributes
      // Keep the full dynamic range of the LED gradients.
      if (normal) {
        const signed = new Int16Array(normal.array.length)
        for (let i = 0; i < signed.length; i++) signed[i] = Math.round(normal.array[i] * 32767)
        geometry.setAttribute('normal', new THREE.BufferAttribute(signed, 3, true))
      }
      if (color.array.every(v => v >= 0 && v <= 1)) {
        const rgb = new Uint16Array(color.array.length)
        for (let i = 0; i < rgb.length; i++) rgb[i] = Math.round(color.array[i] * 65535)
        geometry.setAttribute('color', new THREE.BufferAttribute(rgb, 3, true))
      }
      merged.name = name
      merged.geometry.computeBoundingBox()
      merged.matrixAutoUpdate = false
      merged.castShadow = merged.receiveShadow = merged.material === solid
      scene.add(merged)
      for (const g of geometries) g.dispose()
    }
    // A group's children may themselves have been temporary frames. Only
    // prune the builder's own nodes, from leaves to roots.
    for (let i = groups.length - 1; i >= 0; i--) {
      if (!groups[i].children.length) groups[i].removeFromParent()
    }
  }
  return { box, cyl, pipe, put, group, label, shadow, zone, bake }
}

// The local +Z axis points onto the desktop, from either the rear or the right edge.
function clamp(b, x, z, yaw) {
  const p = b.group(x, 0.76, z, yaw)
  b.box(p, 0, 0.009, 0.022, 0.123, 0.018, 0.16, 0x242330, 0.004)
  b.box(p, 0, -0.052, -0.012, 0.092, 0.119, 0.022, 0x171621, 0.003)
  b.box(p, 0, -0.106, 0.033, 0.092, 0.015, 0.109, 0x242330, 0.003)
  b.cyl(p, 0, -0.073, 0.051, 0.03, 0.028, 0.012, 0x3f3b4b, 12)
  b.cyl(p, 0, -0.115, 0.051, 0.008, 0.008, 0.078, 0x7a7584, 10)
  b.cyl(p, 0, -0.154, 0.051, 0.022, 0.027, 0.026, 0x171621, 8)
}

function link(b, from, to) {
  const delta = to.clone().sub(from)
  const p = b.group(...from.clone().lerp(to, 0.5).toArray())
  p.lookAt(to)
  return [p, delta.length()]
}

function monitorArm(b, display, anchorX, bendX, bendY, port, trackY) {
  clamp(b, anchorX, 0.169, 0)
  const base = new THREE.Vector3(anchorX, 0.827, 0.205)
  const elbow = new THREE.Vector3(bendX, bendY, 0.269)
  const wrist = display.localToWorld(new THREE.Vector3(0, 0, -0.115))
  const hardware = b.group(0, 0, 0)
  b.cyl(hardware, base.x, 0.789, base.z, 0.04, 0.048, 0.023, 0x14141e)
  for (const { x, y, z } of [base, elbow]) {
    b.cyl(hardware, x, y, z, 0.034, 0.034, 0.072, 0x191923)
    b.cyl(hardware, x, y + 0.036, z, 0.029, 0.03, 0.004, 0x595769)
    b.cyl(hardware, x, y + 0.039, z, 0.025, 0.025, 0.004, 0x242431)
    b.cyl(hardware, x, y + 0.041, z, 0.007, 0.007, 0.002, 0x12121b, 6)
  }
  const [lower, reach] = link(b, base, elbow)
  b.box(lower, 0, 0, 0, 0.052, 0.045, reach, 0x232432, 0.008)
  b.box(lower, 0, -0.023, 0, 0.035, 0.012, reach - 0.069, 0x10111a, 0.004)
  // The top link and its gas spring share a hinge at the back of the VESA plate.
  const [upper, length] = link(b, elbow, wrist)
  b.box(upper, 0, 0.014, 0, 0.05, 0.033, length, 0x292937, 0.008)
  b.cyl(upper, 0, -0.013, 0, 0.008, 0.008, length, 0x88889a, 10).rotation.x = Math.PI / 2
  b.cyl(upper, 0, -0.013, -length * 0.17, 0.017, 0.017, length * 0.65, 0x11121c, 12).rotation.x = Math.PI / 2
  b.box(display, 0, 0, -0.055, 0.116, 0.116, 0.018, 0x222230, 0.006)
  b.box(display, 0, 0, -0.084, 0.055, 0.061, 0.058, 0x171822, 0.006)
  b.cyl(display, 0, 0, -0.115, 0.032, 0.032, 0.078, 0x191923).rotation.z = Math.PI / 2
  for (const side of [-1, 1]) {
    b.cyl(display, side * 0.04, 0, -0.115, 0.013, 0.013, 0.004, 0x565665, 8).rotation.z = Math.PI / 2
    for (const y of [-0.05, 0.05]) {
      b.cyl(display, side * 0.05, y, -0.065, 0.004, 0.004, 0.003, 0x88889a, 6).rotation.x = Math.PI / 2
    }
  }
  // Follow the arm past its clamp, then the clips under the back edge.
  // The two leads stay on separate tracks until they turn down to the GPU.
  const guide = anchorX + 0.047
  b.box(display, 0, -0.074, -0.057, 0.021, 0.014, 0.024, 0x141420, 0.002)
  b.pipe(
    hardware,
    0x242333,
    0.004,
    display.localToWorld(new THREE.Vector3(0, -0.074, -0.067)).toArray(),
    [wrist.x, wrist.y - 0.079, wrist.z],
    [elbow.x, elbow.y - 0.04, elbow.z],
    [base.x - 0.044, 0.805, 0.207],
    [base.x, 0.796, 0.156],
    [guide, 0.759, 0.121],
    [guide, trackY, 0.122],
    [guide * .76, trackY - .016, 0.144],
    [-.125, trackY - .03, .182],
    [port.x - .055, .45, .21],
    [port.x - .055, port.y + .088, .216],
    [port.x - .043, port.y + .009, port.z - .021],
    port.toArray(),
  )
}

function monitors(b, maps, [mainPort, leftPort], powerPort) {
  const primary = b.group(0.015, 1.114, 0.473)
  const left = b.group(-0.625, 1.156, 0.638, 0.49)
  monitorArm(b, primary, 0.22, -0.09, 0.887, mainPort, 0.641)
  monitorArm(b, left, -0.389, -0.651, 0.919, leftPort, 0.624)
  const rack=b.group(0,0,0)
  b.box(rack,-.082,.543,.223,.473,.044,.087,0x232331,.006)
  for(const x of [-.28,.12]) b.box(rack,x,.596,.215,.014,.096,.013,0x272b30)
  for(const x of [-.25,-.186,-.122,-.058,.006,.07]) {
    b.box(rack,x,.567,.223,.045,.004,.047,0x181924,.002)
    b.box(rack,x,.572,.223,.027,.009,.024,0x0d0e1e,.002)
  }
  b.pipe(rack,0x191921,.005,powerPort.toArray(),
    [powerPort.x-.052,powerPort.y,powerPort.z-.016],[-.132,-.088,.245],[-.132,.354,.213],[-.132,.471,.213],[-.18,.535,.209])
  // Clip-on webcam over the top bezel. The front lens faces the player.
  b.box(primary,0,.197,-.021,.064,.012,.061,0x191920,.003)
  b.box(primary,0,.213,-.024,.022,.028,.017,0x3f3f49,.004)
  b.box(primary,0,.229,-.014,.104,.035,.035,0x191921,.009)
  b.box(primary,0,.229,.004,.086,.026,.004,0x10111a,.002)
  for (const [r,z,c] of [[.015,.006,0x6d717f],[.013,.009,0x090a10],[.008,.012,0x273550]]) {
    b.cyl(primary,0,.229,z,r,r,.004,c,16).rotation.x=Math.PI/2
  }
  b.box(primary,-.004,.233,.0145,.003,.002,.001,0x98bfff,0,true)
  b.box(primary,.033,.229,.0065,.004,.002,.001,0x61e8d8,0,true)
  b.pipe(primary,0x191920,.002,[0,.225,-.032],[.023,.202,-.057],[.031,.027,-.058],[.008,-.074,-.068])
  // 38-inch, 24:10 G-SYNC screen with a 1.8 m curve, and a portrait 4K screen.
  const w = 0.898,
    h = 0.374
  b.put(primary, curve(new THREE.BoxGeometry(w + 0.027, h + 0.038, 0.048, 48), 1.8), 0x12121c, 0, -0.004, -0.024)
  b.put(primary, curve(new THREE.BoxGeometry(w + 0.029, h + 0.04, 0.009, 48), 1.8), 0x35313f, 0, -0.004, -0.04)
  const glass = new THREE.MeshBasicMaterial({ map: maps.main })
  const screen = b.put(primary, curve(new THREE.PlaneGeometry(w, h, 48), 1.8), glass, 0, 0, 0.002)
  screen.name = 'Portfolio'
  const stripe = texture(1024, 32, (ctx) => {
    ctx.font = '700 22px "IBM Plex Mono"'
    ctx.fillStyle = '#b9b8c2'
    ctx.textAlign = 'center'
    ctx.fillText('L G', 512, 23)
    ctx.fillStyle = '#a3df65'
    ctx.fillRect(14, 7, 16, 16)
    ctx.fillStyle = '#cacbd7'
    ctx.textAlign = 'left'
    ctx.font = '700 16px "IBM Plex Mono"'
    ctx.fillText('G-SYNC', 36, 21)
  })
  b.put(
    primary,
    curve(new THREE.PlaneGeometry(0.863, 0.024, 48), 1.8),
    new THREE.MeshBasicMaterial({ map: stripe, transparent: true, depthWrite: false }),
    0,
    -0.198,
    0.004,
  )
  b.box(primary, 0.427, -0.198, 0.056, 0.007, 0.002, 0.002, 0x9efcff, 0, true)
  b.box(left, 0, 0, -0.023, 0.365, 0.638, 0.048, 0x181727, 0.006)
  b.box(left, 0, 0, -0.04, 0.366, 0.639, 0.01, 0x484352, 0.003)
  const portrait = b.put(
    left,
    new THREE.PlaneGeometry(0.339, 0.603),
    maps.portrait,
    0.002,
    0,
    0.002,
  )
  b.box(left, -0.165, -0.306, 0.002, 0.003, 0.004, 0.002, 0xa8ffff, 0, true)
  return { screen, portrait }
}

// Taper an octagonal skirt into a flat legend pad. Split the normals at
// each bevel and close the underside, using 36 triangles per key.
export function keycapGeometry(width) {
  const positions = [], indices = []
  function face(...points) {
    const start = positions.length / 3
    for (const point of points) positions.push(...point)
    for (let i = 2; i < points.length; i++) indices.push(start, start + i - 1, start + i)
  }
  function skirt(x, y, z) {
    const a = x - 0.002, b = z - 0.002
    return [
      [-x, y, b], [-a, y, z], [a, y, z], [x, y, b],
      [x, y, -b], [a, y, -z], [-a, y, -z], [-x, y, -b],
    ]
  }
  const base = skirt(width / 2 - 0.0019, -0.0075, 0.0115)
  const rim = skirt(width / 2 - 0.003, 0.0052, 0.0104)
  const x = width / 2 - 0.0052, y = 0.0075, z = 0.0082
  const top = [[-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]]
  for (let i = 0; i < 8; i++) {
    const next = (i + 1) % 8
    face(base[i], base[next], rim[next], rim[i])
  }
  for (let i = 0; i < 4; i++) {
    const next = (i + 1) % 4
    face(rim[i * 2], rim[i * 2 + 1], top[i])
    face(rim[i * 2 + 1], rim[next * 2], top[next], top[i])
  }
  face(...top)
  face(...base.reverse())
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

// A 65% wireless keyboard. The diffuser, legends and switch plate share
// one moving color texture. Only the texture offset changes each frame.
function mechanicalKeyboard(b, p) {
  const board = b.group(-0.048, 0.008, 0.822, 0, p)
  b.shadow(p, -0.055, 0.0068, 0.839, 0.61, 0.269)
  b.box(board, 0, 0.013, 0, 0.418, 0.026, 0.158, 0x10111c, 0.006)
  b.box(board, 0, 0.027, 0, 0.419, 0.006, 0.158, 0x252737, 0.002)
  const rgb = texture(512, 4, (ctx, w, h) => {
    const gradient = ctx.createLinearGradient(0, 0, w, 0)
    const colors = ['#ff5378', '#ffad44', '#cbfa4d', '#48ffba', '#44dbff', '#6875ff', '#c477ff', '#ff52db', '#ff5378']
    colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color))
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, w, h)
  })
  rgb.wrapS = THREE.RepeatWrapping
  rgb.repeat.x = 0.82
  const plate = b.label(board, 0, 0.0302, 0, 0.406, 0.14, rgb)
  plate.rotation.x = -Math.PI / 2
  plate.material.opacity = 0.84
  b.label(board, 0, 0.021, 0.0792, 0.403, 0.003, rgb)

  const rows = [
    [['Esc', 1], ...'1234567890-=', ['Back', 2], 'Del'],
    [['Tab', 1.5], ...'QWERTYUIOP[]', ['\\', 1.5], 'PgUp'],
    [['Caps', 1.75], ..."ASDFGHJKL;'", ['Enter', 2.25], 'PgDn'],
    [['Shift', 2.25], ...'ZXCVBNM,./', ['Shift', 1.75], '↑', 'End'],
    [['Ctrl', 1.25], ['Win', 1.25], ['Alt', 1.25], ['━', 6.25], 'Alt', 'Fn', 'Ctrl', '←', '↓', '→'],
  ]
  const caps = new Map()
  const mask = texture(1600, 560, (ctx, w, h) => {
    ctx.fillStyle = 'black'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = 'white'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    rows.forEach((row, i) => {
      let edge = -0.2
      const z = (i - 2) * 0.027
      for (const key of row) {
        const [text, units] = Array.isArray(key) ? key : [key, 1]
        const width = units * 0.025, x = edge + width / 2
        const color = ['Esc', 'Enter', '━'].includes(text) ? 0x414356 : text.length > 1 ? 0x1b1d2a : 0x292c3a
        if (!caps.has(units)) caps.set(units, keycapGeometry(width))
        b.box(board, x, 0.032, z, width - 0.008, 0.005, 0.017, 0x161620)
        b.put(board, caps.get(units).clone(), color, x, 0.0395, z)
        ctx.font = '700 ' + (text.length > 1 ? 20 : 34) + 'px "IBM Plex Mono", monospace'
        ctx.shadowColor = 'white'
        ctx.shadowBlur = 7
        ctx.fillText(text, w * (0.5 + x / 0.406), h * (0.5 + z / 0.14), (width - 0.008) * w / 0.406)
        edge += width
      }
    })
  })
  // All antialiasing samples in the legend mask are grayscale. Keep the
  // full mip chain in R8 and sample red instead of the default green.
  mask.format = THREE.RedFormat
  mask.colorSpace = THREE.NoColorSpace
  const legends = b.label(board, 0, 0.0473, 0, 0.406, 0.14, rgb)
  legends.rotation.x = -Math.PI / 2
  legends.material.alphaMap = mask
  legends.material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <alphamap_fragment>',
      'diffuseColor.a *= texture2D(alphaMap, vAlphaMapUv).r;')
  }
  return {
    legendBudget: halfCanvas(mask),
    updateKeys(time) {
      if (!reduceMotion) rgb.offset.x = (0.35 - time * 0.0625) % 1
    },
  }
}

function peripherals(b, speakerPorts) {
  const p = b.group(0, 0.76, -.211)
  b.box(p, 0.006, 0.003, 0.796, 0.963, 0.006, 0.412, 0x433e5a, 0.002)
  const mat = texture(1024, 432, (ctx, w, h) => {
    ctx.fillStyle = '#232137'
    ctx.fillRect(0, 0, w, h)
    for (let j = 0; j < 23; j++) {
      ctx.beginPath()
      for (let x = 0; x <= w; x += 4) {
        const y = -164 + j * 33 + 48 * Math.sin(x * 0.01 + j * 0.24) + 28 * Math.cos(x * 0.018 - j * 0.27)
        ctx.lineTo(x, y)
      }
      ctx.strokeStyle = j % 5 ? '#322f46' : '#443c58'
      ctx.lineWidth = 2
      ctx.stroke()
    }
    // Fade the contour lines to plain fabric where the wireless board sits.
    const fabric = ctx.createRadialGradient(454, 226, 64, 454, 226, 185)
    fabric.addColorStop(0, '#232137')
    fabric.addColorStop(1, '#23213700')
    ctx.scale(2, 1)
    ctx.translate(-227, 0)
    ctx.fillStyle = fabric
    ctx.fillRect(227, 0, w / 2, h)
  })
  // Keep the contour fabric in the same lighting space as the keyboard.
  const cloth = b.put(p, new THREE.PlaneGeometry(0.955, 0.403),
    new THREE.MeshLambertMaterial({ map: mat, emissive: 0x070819 }),
    0.006, 0.0061, 0.796)
  cloth.rotation.x = -Math.PI / 2
  cloth.receiveShadow = true
  const keyboard = mechanicalKeyboard(b, p)
  const mouse = b.group(0.275, 0.007, 0.821, -0.145, p)
  b.shadow(mouse, 0, 0.0003, 0, 0.168, 0.2)
  b.put(
    mouse,
    new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
    0x111218,
    0,
    0.005,
    0,
  ).scale.set(0.044, 0.045, 0.072)
  b.box(mouse, 0, 0.035, -0.035, 0.002, 0.014, 0.049, 0x030406)
  b.box(mouse, 0, 0.045, -0.025, 0.011, 0.013, 0.027, 0x313340, 0.004)
  b.box(mouse, 0, 0.051, -0.025, 0.004, 0.002, 0.015, 0xb4ffff, 0, true)

  for (const [x,z,angle,port] of [[-.798,.558,.415,speakerPorts.line],[.484,.518,-.24,speakerPorts.usb]]) {
    const unit = speaker(b,p,x,z,angle)
    unit.scale.setScalar(.62)
    const jack=unit.localToWorld(new THREE.Vector3(0,.042,-.065)).toArray()
    b.pipe(b.group(0,0,0),0x171924,.003,jack,[x,.781,.175],[x,.739,.122],
      [x*.94,.628,.123],[-.12,.589,.164],[-.12,.346,.205],
      [port.x-.053,port.y+.057,.217],[port.x-.046,port.y,port.z-.02],port.toArray())
  }
  return {matBudget:halfCanvas(mat), ...keyboard}
}

function speaker(b, p, x, z, yaw) {
  const spk = b.group(x, 0, z, yaw, p)
  b.shadow(spk, 0, 0.0004, 0, 0.235, 0.226)
  b.box(spk, 0, 0.11, 0, 0.135, 0.22, 0.129, 0x292639, 0.009)
  for (const [y, r] of [
    [0.08, 0.054],
    [0.166, 0.027],
  ]) {
    b.cyl(spk, 0, y, 0.066, r, r, 0.007, 0x100f21).rotation.x = Math.PI / 2
    b.cyl(spk, 0, y, 0.072, r * 0.78, r * 0.85, 0.006, 0x4a4159).rotation.x = Math.PI / 2
    b.cyl(spk, 0, y, 0.076, r * 0.46, r * 0.38, 0.01, 0x1b1925).rotation.x = Math.PI / 2
  }
  b.cyl(spk, 0.047, 0.018, 0.065, 0.002, 0.002, 0.003, 0x9efcff, 8, true).rotation.x = Math.PI / 2
  return spk
}


// Work in Simulation's local desk frame to keep joints, wires and RGB
// rotors aligned. Move the baked group once, after all world-space merges.
export function buildStation(root, maps) {
  const contact = texture(64, 64, (ctx) => {
    const g = ctx.createRadialGradient(32, 32, 3, 32, 32, 32)
    g.addColorStop(0, '#100921bc')
    g.addColorStop(0.55, '#1a112c78')
    g.addColorStop(1, '#19122500')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 64, 64)
  })
  const contactMaterial = new THREE.MeshBasicMaterial({ map: contact, transparent: true, depthWrite: false })
  const b = workbench(root, 'Gaming PC', contactMaterial)
  const { displayPorts, speakerPorts, powerPort, updateFans, glass } = addGamingPC(b)
  b.zone('Desk')
  const { screen, portrait } = monitors(b, maps, displayPorts, powerPort)
  const { updateKeys, matBudget, legendBudget } = peripherals(b, speakerPorts)
  b.bake()
  return {screen, portrait, glass, updateFans, updateKeys, matBudget, legendBudget}
}
