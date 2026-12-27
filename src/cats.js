import * as THREE from 'three'
import { windowCat, walkPaws } from './windowCat.js'
import { bindExpression, fitPearl, irisPixels, irisTextures, pearlCoat } from './pearlCats.js'
import { islandCat, islandSeat, laptop, typingActivity } from './island.js'
import { appendCatRanges, installCatPicking } from './catPicking.js'
import { catDetail, catIndices } from './catLod.js'
import { coatMap, furCards, shadeFur } from './catFur.js'
import { registerTextures } from './disposeRooms.js'

const { sin, cos, PI } = Math
const { lerp, smoothstep, clamp } = THREE.MathUtils

const coats = ['Ninja','Snowball','Loki','Shadow'].map(pearlCoat)

// Model in centimetres. Each part uses a single rigid bone, so the face,
// limbs, moving tail and pet reaction share one draw. The irises share a second draw.
function catSkeleton() {
  const bones = []
  function joint(parent) {
    const j = new THREE.Bone()
    j.userData.index = bones.length
    bones.push(j)
    parent?.add(j)
    return j
  }

  const torso = joint(), head = joint(), lids = joint(head), heart = joint()
  const ears = [joint(head),joint(head)], legs = []
  for (const front of [true, false]) {
    for (const side of [-1, 1]) legs.push({ front, side, thigh:joint(), shin:joint(), foot:joint() })
  }
  const tail = Array.from({ length:12 }, () => joint())
  const mouth = joint(head), tongue = joint(head)
  mouth.name = 'Mouth'
  tongue.name = 'Tongue'
  return { bones, torso, head, ears, lids, legs, tail, heart, mouth, tongue }
}

function buildRig(indicesFor, shapes) {
  const surfaces = [], spheres = [], parts = [], tufts = []
  let vertexCount = 0, indexCount = 0
  const color = new THREE.Color()
  function add(bone, paint, shape, jaw) {
    const pos = shape.attributes.position
    const offset = vertexCount
    const count = shape.index?.count ?? pos.count
    if (shape instanceof THREE.SphereGeometry) {
      const { widthSegments: width, heightSegments } = shape.parameters
      const height = Math.floor(heightSegments)
      spheres.push({ start: indexCount, count, offset, width, height })
    }
    for (const grid of shape.userData.grids ?? []) {
      spheres.push({ ...grid, start:indexCount+grid.start, offset:offset+grid.offset })
    }
    const joint = bone.userData.index
    appendCatRanges(parts, joint, indexCount, shape, count, jaw)
    surfaces.push({ shape, paint, bone: joint, start: indexCount, count })
    indexCount += count
    vertexCount += pos.count
    return offset
  }

  // Allocate the final packed arrays once. The immutable shapes can share
  // positions and indices even where two paws have different coats.
  function pack(solidCount) {
    const vertices = new Float32Array(vertexCount*3)
    const normals = new Int16Array(vertexCount*3)
    const colors = new Uint16Array(vertexCount*3)
    const triangles = new Uint16Array(indexCount)
    const joints = new Uint8Array(vertexCount)
    let offset = 0
    for (let k=0;k<surfaces.length;k++) {
      const {shape, paint, bone, start, count} = surfaces[k]
      const {position,normal,color:tint} = shape.attributes
      const n = position.count, ix = shape.index?.array
      for (let i=0;i<count;i++) triangles[start+i] = offset+(ix ? ix[i] : i)
      vertices.set(position.array,offset*3)
      joints.fill(bone,offset,offset+n)
      const procedural = typeof paint === 'function'
      if (!procedural && paint !== null) color.set(paint)
      for (let i=0;i<n*3;i+=3) {
        if (paint===null) color.fromArray(tint.array,i)
        else if (procedural) color.set(paint(position.array[i],position.array[i+1],position.array[i+2]))
        const j = offset*3+i
        for (let c=0;c<3;c++) normals[j+c] = Math.round(normal.array[i+c]*32767)
        colors[j] = Math.round(Math.min(1,color.r)*65535)
        colors[j+1] = Math.round(Math.min(1,color.g)*65535)
        colors[j+2] = Math.round(Math.min(1,color.b)*65535)
      }
      offset += n
    }
    return { vertices, colors, normals, ...indicesFor(triangles, spheres, joints, solidCount) }
  }

  function oval(bone, paint, x, y, z, w, h, d, angle = 0, detail = 8) {
    const key = [x,y,z,w,h,d,angle,detail].join(',')
    if (!shapes.has(key)) {
      const geo = new THREE.SphereGeometry(1, detail, Math.max(5, detail / 2))
      shapes.set(key,geo.scale(w,h,d).rotateZ(angle).translate(x,y,z))
    }
    add(bone,paint,shapes.get(key))
  }

  function line(bone, paint, radius, start, end) {
    const a = new THREE.Vector3(...start),
      b = new THREE.Vector3(...end)
    const mid = a.clone().lerp(b, 0.5)
    const geo = new THREE.CylinderGeometry(radius, radius, a.distanceTo(b), 5, 1, true)
    geo.applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize()),
    )
    add(bone, paint, geo.translate(mid.x, mid.y, mid.z))
  }

  function fringe(bone, paint, surface, region) {
    tufts.push({ bone, paint, surface, region })
  }

  function finish(face) {
    const solidCount = indexCount, furStart = vertexCount
    tufts.sort((a,b)=>a.bone.userData.index-b.bone.userData.index)
    for (const {bone,paint,surface,region} of tufts) furCards(add,bone,paint,surface,region)
    return { ...pack(solidCount), face, parts, furStart }
  }
  return { add, oval, line, fringe, finish, shapes }
}

function sculpt(rig, id, { torso, head, ears, legs, tail, heart, mouth, tongue }) {
  const { add, oval, line, shapes } = rig
  const { fur:base, bib, stripes, socks } = coats[id]
  const ninja = id === 0, snowball = id === 1, loki = id === 2
  const gray = new THREE.Color(base).multiplyScalar(1.1)
  const cream = new THREE.Color(bib), stripeGray = new THREE.Color(0x403837)
  const fur = new THREE.Color()
  // Project the carrier's sock boundaries onto moving wrist and foot bones.
  const mixFur = (x,y,z,whiteWeight,stripe=0) => fur.copy(gray)
    .lerp(stripeGray, stripe*stripes)
    .lerp(cream, smoothstep(whiteWeight+.16*sin(x*2.1+y*1.8+z*2.5),-.7,.7))
  const legStripe = (y,z) => .73*smoothstep(cos((y-.1*z)*2.3),.3,1)
  for (const { front, side, thigh, shin, foot } of legs) {
    const bars = (x,y,z) => mixFur(x,y,z,-100,legStripe(y,z))
    const cuff = (x,y,z) => mixFur(x,y,z,
      loki ? -100 : -y - (front ? (socks-92)*.113 + side*.32 : ninja ? 4.2 : 6.8) + .21*x,
      legStripe(y,z))
    const paw = loki ? base : bib
    oval(thigh, bars, 0, -4, 0, front ? 3.25 : (ninja || loki ? 5.25 : 4.85), 7.5, front ? 3.53 : 5.51, 0, 16)
    oval(shin, cuff, 0, -4, 0, 2.87, 6.1, 2.88, 0, 20)
    oval(foot, snowball && front ? (x, y, z) => mixFur(x, y, z, z - 0.45 - 0.26 * Math.abs(x)) : paw, 0, 0.1, -0.13, 3.28, 2.36, 3.88, 0, 20)
    const pad = loki ? 0x79605f : 0xd7979a
    // Four digital pads curve around a lobed palm. The small, separate
    // carpal pad belongs on the foreleg, above the bending wrist.
    if (front) oval(shin, pad, 0, -4.65, -2.76, 0.59, 0.72, 0.28, 0, 6)
    oval(foot, pad, 0, -2.16, 0.02, 1.26, 0.52, 1.11)
    for (const sign of [-1, 1]) {
      oval(foot, pad, sign * 0.79, -2.06, -0.73, 0.97, 0.51, 0.89, 0, 7)
      for (const outer of [false, true]) {
        const x = sign * (outer ? 1.99 : 0.69), z = outer ? 2.41 : 3.1
        oval(foot, paw, x, -0.2, z, 1.09, 1.68, 1.37)
        oval(foot, pad, x, -1.8, z - 0.54, 0.57, 0.36, 0.76, 0, 7)
      }
    }
  }
  for (const [i,bone] of tail.entries()) {
    const color = (x, y, z) => mixFur(x, y, z, -100, Math.max(i === 11 ? .95 : 0,.88*smoothstep(cos((i-z/2.9)*55/12),-.2,.6)))
    const radius = ninja ? 2.42 - i * 0.08 : 2.58 - i * 0.065
    const key = 'tail:' + radius
    if (!shapes.has(key)) {
      const band = new THREE.CylinderGeometry(radius - 0.065, radius, 2.9, 16)
      shapes.set(key, band.rotateX(-PI / 2).translate(0, 0, -1.45))
    }
    const band = shapes.get(key)
    add(bone, color, band)
    oval(bone, color, 0, 0, -2.9, radius - 0.06, radius - 0.06, radius, 0, 12)
    rig.fringe(bone, color, band, 'tail')
  }

  // Small pixel heart only shown during a pet.
  const pattern = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000']
  pattern.forEach((row, y) =>
    [...row].forEach((bit, x) => {
      if (bit === '0') return
      const key = 'heart:' + (y * 7 + x)
      if (!shapes.has(key)) {
        const pixel = new THREE.BoxGeometry(1.24, 1.24, 1.2)
        shapes.set(key, pixel.translate((x - 3) * 1.2, (3 - y) * 1.2, 0))
      }
      add(heart, x === 1 && y === 1 ? 0xffcaca : 0xff4169, shapes.get(key))
    }),
  )
  // Keep these in the same skinned draw as the rest of the face.
  const face = fitPearl(rig,coats[id],torso,head,ears,mouth)
  oval(tongue, 0xff8095, 0, -0.65, 0, 1.04, 1.28, 0.38, 0, 12)
  line(tongue, 0xbd526c, 0.065, [0, -0.09, 0.38], [0, -1.17, 0.38])
  return rig.finish(face)
}

// Typed arrays keep their shared identity across one IndexedDB record.
// Reuse the same GPU attributes too, without sharing the mutable poses.
function bindRig(parent, material, attributes, { bones }, data) {
  const { vertices, colors, normals, full, distant, skinIndex, skinWeight, parts, furStart } = data
  function shared(array, size = 1, normalized = false) {
    if (!attributes.has(array)) attributes.set(array, new THREE.BufferAttribute(array, size, normalized))
    return attributes.get(array)
  }
  const geo = new THREE.BufferGeometry()
  geo.setIndex(shared(full))
  geo.setAttribute('position', new THREE.BufferAttribute(vertices,3))
  geo.setAttribute('color', new THREE.BufferAttribute(colors,3,true))
  geo.setAttribute('skinIndex', shared(skinIndex,4))
  geo.setAttribute('skinWeight', shared(skinWeight,4,true))
  geo.setAttribute('normal', new THREE.BufferAttribute(normals,3,true))
  material.userData.furStart = furStart
  const mesh = new THREE.SkinnedMesh(geo, material)
  registerTextures(mesh, coatMap)
  for (const bone of bones) if (!bone.parent) mesh.add(bone)
  mesh.bind(new THREE.Skeleton(bones))
  mesh.scale.setScalar(0.01)
  // Conservative across all the poses, including an upright tail.
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 18, 0), 56)
  const markJaw = installCatPicking(mesh, parts)
  parent.add(mesh)
  return { position:geo.attributes.position, markJaw, setDetail:catDetail(mesh, shared(distant)) }
}

function alignLeg(thigh, shin, foot) {
  const hip = thigh.position, knee = shin.position, paw = foot.position
  thigh.scale.y = hip.distanceTo(knee) / 8
  thigh.rotation.x = Math.atan2(hip.z - knee.z, hip.y - knee.y)
  shin.scale.y = knee.distanceTo(paw) / 8
  shin.rotation.set(Math.atan2(knee.z - paw.z, knee.y - paw.y), 0, 0)
}

// Sleeping belly up, forepaws tucked toward the chin and hind legs relaxed.
function sleepingPaws(legs, breath, time, love) {
  for (const { side, front, thigh, shin, foot } of legs) {
    const x = side * (front ? 5.26 : 6.6)
    const rise = 0.3 * breath
    if (front) {
      const curl = 0.5 * love + 0.74 * Math.max(0, cos(time * 0.66 + side * PI / 2)) ** 22
      // Keep the elbow low so the wrist can curl without collapsing the forearm.
      // Shadow can reach farther in the nest, just short of his cheek.
      const wristZ = 4.4 + 0.42 * side - 0.96 * curl
      thigh.position.set(x, 10, 8)
      shin.position.set(x, 15.6 + rise, 0.82)
      foot.position.set(x, 22.4 + rise + 0.86 * curl, wristZ)
      // +X is the exposed flank. Roll the palms out of the chest and
      // toward that side, with the toes pointing back toward the chin.
      const flex = Math.min(0.29, 0.37 * curl)
      foot.rotation.set(-0.46 - flex, -0.2 + side * 0.04, PI - 0.97 + side * 0.08)
    } else {
      thigh.position.set(x, 10, -9)
      shin.position.set(x, 17 + rise, -5)
      foot.position.set(x, 17.3 + rise, -14.45 + side)
      // Relax the ankles so the rear toes lead and the soles face away.
      foot.rotation.set(-2.71 + 0.05 * side, 0.49 + 0.06 * side, -2.58 + 0.04 * side)
    }
    alignLeg(thigh, shin, foot)
    // Roll around the forearm axis, keeping its carpal pad behind the palm.
    if (front) shin.rotation.y = -2.15
  }
}

function shadowMaterial() {
  const pixels = new Uint8Array(32 * 32 * 4)
  for (let i = 0; i < 1024; i++) {
    const r = Math.hypot((i % 32) - 15.5, Math.floor(i / 32) - 15.5)
    pixels.set([34, 17, 37, 142 * (1 - smoothstep(r, 2, 15.5))], i * 4)
  }
  const texture = new THREE.DataTexture(pixels, 32, 32)
  texture.magFilter = THREE.LinearFilter
  texture.needsUpdate = true
  return new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false })
}

export function createCats(scene, cache) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side:THREE.DoubleSide })
  // Every vertex belongs to exactly one joint. Avoid fetching the three
  // zero-weight bone matrices and blending four transforms per vertex.
  // Retain the standard attributes for CPU picking and pose inspection.
  material.onBeforeCompile = shader => {
    shadeFur(shader, material.userData.furStart)
    shader.vertexShader = shader.vertexShader
      .replace('#include <skinbase_vertex>', 'mat4 joint = getBoneMatrix(skinIndex.x);')
      .replace('#include <skinnormal_vertex>', `
        mat4 skinMatrix = bindMatrixInverse * joint * bindMatrix;
        objectNormal = (skinMatrix * vec4(objectNormal, 0.)).xyz;
      `)
      .replace('#include <skinning_vertex>', `
        vec4 skinVertex = bindMatrix * vec4(transformed, 1.);
        transformed = (bindMatrixInverse * (joint * skinVertex)).xyz;
      `)
  }
  const contact = shadowMaterial()
  const rigs = coats.map(catSkeleton)
  let data = cache?.data
  if (!data) {
    const indices = catIndices(), shapes = new Map()
    data = { pixels:irisPixels(), models:rigs.map((rig,id) => sculpt(buildRig(indices,shapes), id, rig)) }
    // put() snapshots the neutral face before a meow can edit its vertices.
    cache?.save(data)
  }
  const shared = { attributes:new Map(), irises:irisTextures(data.pixels) }
  const cats = rigs.map((rig,id) => makeCat(id, material, contact, shared, rig, data.models[id]))
  for (const cat of cats) scene.add(cat.root)
  return cats
}

// Contact surfaces in the reconstructed layout, in Three.js (Y-up) space.
// Each character is still skinned independently, with one shared material.
const homes = {
  Ninja:    { x:-1.434, y:.920, z:-4.3628, yaw:PI-.084, seated:true,  shadow:[.79,.63] },
  Snowball: { x:-1.166, y:1.133, z:-7.618, yaw:1.28, seated:false, shadow:[.65,.70] },
  Loki:     { ...islandCat, yaw: Math.atan2(islandSeat.x-islandCat.x,islandSeat.z-islandCat.z),
              seated:true, shadow:[.79,.65] },
  Shadow:   { x:-1.108, y:1.448, z:-8.075, yaw:-1.27,seated:false, shadow:[.72,.63] },
}

// The desktop sitter stays planted. The sleeper has an independent curl.
function plantPaws(legs) {
  for (const {front,side,thigh,shin,foot} of legs) {
    const x = side * (front ? 4.86 : 5.97), z = front ? 9.3 : -10
    const reach = front ? 0 : 6
    thigh.position.set(x, front ? 19.83 : 8.98, z)
    shin.position.set(x, front ? 10.6 : 4.52, z + .44*reach)
    foot.position.set(x,2.24,z+reach)
    alignLeg(thigh,shin,foot)
  }
}

// Ninja's tail clears the stone lip before hanging down over the dishwasher.
const drape = [-.18,-.22,-.16,-.31,-.82,-1.11,-1.32,-1.49,-1.53,-1.58,-1.66,-1.78]
function poseTail(tail, t, love, draped, sleeper, walk) {
  let x=0, y=7.52+(walk ? walk.lift+13*walk.pitch : 0), z=-14.3
  // Curl from the base first so the tip leaves the far rim before rising.
  const bend = walk?.tuck ? 2.03*sin(PI*walk.tuck)*walk.curl : 0
  for (let i=0; i<tail.length; ++i) {
    const wave = sin(t*1.71 - i*.28)
    const tip = i<=7 ? 0 : smoothstep(i,7,11)*sin(t*4-i*.48)*(.06+love*.24)
    let yaw = (draped ? -.29 : -.68-.26*i) + .057*wave + tip
    let tilt = draped ? drape[i] + smoothstep(i,4,11)*.17*wave :
      (i<6 ? -.51+i*.084 : -.02) + .05*(wave+1)*love
    // The rolled edge of the nest supports the sleeping cat's tail.
    if (sleeper) tilt += i<6 ? .20 : .055
    if (walk) {
      if (!draped) {
        tilt += i<6 ? .24 : .065
        yaw -= .057*i
      }
      yaw = lerp(yaw, -.19-.091*i+.13*wave, walk.stand)
      const perch = walk.perch
      tilt = lerp(tilt, .94+.19*wave-.31*walk.air + .58*perch, walk.stand)
      tilt = lerp(tilt,1.84,walk.curl)
      yaw = lerp(yaw,.09*wave,Math.max(walk.tuck,walk.curl))
      tilt = lerp(tilt,.03+.04*wave,walk.tuck)
      if (bend) tilt += bend*cos(PI*i/11)
      if (walk.fold) {
        yaw = lerp(yaw,-1.27-Math.min(i,6)*.345+.045*wave,walk.fold)
        tilt = lerp(tilt,-.21+.019*i+.035*wave,walk.fold)
      }
    }
    tail[i].position.set(x,y,z)
    tail[i].rotation.set(tilt,yaw,0,'YXZ')
    const horizontal = 2.9*cos(tilt)
    x -= sin(yaw)*horizontal
    y += 2.9*sin(tilt)
    z -= cos(yaw)*horizontal
  }
}

function makeCat(id, material, contact, shared, parts, model) {
  const { name, size, tilt:headTilt, ear:earAngle } = coats[id]
  const { torso, head, ears, legs, tail, heart, mouth, tongue } = parts
  const home=homes[name], loki=name==='Loki', sleeper=name==='Shadow', counter=name==='Ninja'
  const root = new THREE.Group()
  root.name = name
  root.scale.setScalar(size)
  root.position.set(home.x,home.y,home.z)
  root.rotation.y = home.yaw
  const c=cos(home.yaw), s=sin(home.yaw)
  const walk = name==='Snowball' || counter ? windowCat(root,home) : null
  const expression = bindExpression(head, shared.irises[coats[id].index], model.face)
  const { setDetail, position, markJaw } = bindRig(root, material, shared.attributes, parts, model)
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(.38,.64),contact)
  shadow.rotation.x = -PI/2
  shadow.position.y = loki ? .006 : .003
  shadow.scale.set(home.shadow[0],home.shadow[1],1)
  shadow.raycast = () => {}
  root.add(shadow)
  if (loki) plantPaws(legs)
  for (let i=0;i<2;i++) ears[i].position.set(5.04*(2*i-1),3.5,.14)

  // Follow the actual position of the keyboard relative to Loki's nose.
  // Reading breaks and typing pauses use the same clock as the companion.
  const dx=laptop.x-home.x, dz=laptop.z-home.z
  const kx=c*dx-s*dz, kz=s*dx+c*dz-.1145*size
  const keyboardYaw=Math.atan2(kx,kz)
  const keyboardPitch=Math.atan2(home.y+.2522*size-laptop.y,Math.hypot(kx,kz))
  let gaze=0, elevation=0, love=0, startLove=0, sincePet=Infinity
  let lastTick=-Infinity, skipped=0
  function pet() {
    setDetail()
    startLove=love
    sincePet=0
  }

  function update(time, dt, eye, low) {
    const distant=eye && root.position.distanceToSquared(eye) > (low ? 2.2 : 3.5)**2
    const tick=Math.floor(time*(low ? 12 : 24)+.29*id)
    if (distant && !walk?.moving && sincePet>2 && tick===lastTick) {
      skipped+=dt
      return
    }
    lastTick=tick
    dt+=skipped
    skipped=0
    sincePet+=dt
    const t=time+id*4.41
    love=lerp(startLove,1,smoothstep(sincePet,0,.24))*(1-smoothstep(sincePet,1.18,1.93))
    const stand=walk?.stand ?? 0
    const nap=walk?.nap ?? 0
    const doze=home.seated ? 0 : smoothstep(sin(t*.39),-.88,-.29)*(1-stand)
    const sleep=sleeper ? 1 : Math.max(nap,doze)*(1-love)
    const breath=sin(t*(sleeper ? 1.63 : 2.68-id*.12))
    const keys=loki ? typingActivity(time-.19) : 0
    const basePitch=(loki ? lerp(-.51,keyboardPitch,keys) : counter ? -.19+.42*sleep : -.08+.31*sleep)
    const baseYaw=(loki ? lerp(.02,keyboardYaw,keys) : 0)+.071*sin(t*.81)
    const sit=(walk?.seated ?? home.seated) ? 1-stand : 0
    head.position.set(0,14.6+10.62*sit-2.65*sleep+2.28*love+.23*breath,14.35-2.9*sit)
    if (walk) {
      shadow.visible = walk.air < .001 && !walk.tuck
      head.position.y += walk.lift-13*walk.pitch-4.7*walk.sniff-3.4*walk.crouch
      head.position.z += 2.3*stand*(1-walk.perch)
      walkPaws(legs,walk,alignLeg)
    }
    let facing=0
    if (eye && (!sleeper || love>0)) {
      const dx=eye.x-root.position.x,dz=eye.z-root.position.z
      const co=walk ? cos(root.rotation.y) : c, si=walk ? sin(root.rotation.y) : s
      const side=co*dx-si*dz,ahead=si*dx+co*dz-.01*size*head.position.z
      const range=Math.hypot(side,ahead)
      facing=Math.atan2(side,ahead)
      const visible=smoothstep(ahead/Math.max(.01,range),-.72,-.08)
      const near=1-smoothstep(range,1.35,2.94)
      const weight=visible*near*(loki ? love : 1-sleep)*(1-stand*.83*(1-love))*(1-(walk?.crouch ?? 0))
      const up=eye.y-root.position.y-.01*size*head.position.y
      const rate=1-Math.exp(-6*dt)
      gaze=lerp(gaze, weight*(clamp(facing,-1.15,1.24)-baseYaw), rate)
      elevation=lerp(elevation,weight*(clamp(-Math.atan2(up,range),-.86,.22)-basePitch),rate)
    }
    torso.position.y=9.1+4.86*sit+.19*breath+(walk?.lift ?? 0)
    torso.rotation.set(-.49*sit+(walk?.pitch ?? 0),0,sleeper ? PI-.15 : walk?.bank ?? 0)
    torso.scale.y=1+.018*breath
    if (sleeper) {
      sleepingPaws(legs, breath, time, love)
      head.position.set(.6,11.8+.18*breath,15.3)
      head.rotation.set(-.54+.025*breath,1.78,1.24+.08*love,'YXZ')
    } else {
      head.rotation.set(basePitch+elevation+sin(t*1.51)*.028-love*.22+(walk ? walk.pitch*.69+walk.sniff*.53 : 0),
        baseYaw+gaze+.14*love, headTilt+.063*cos(t*1.13)+.19*love+.24*sleep,'YXZ')
    }
    for (let i=0; i<ears.length; ++i) {
      const side=2*i-1, twitch=Math.max(0,sin(t*1.31+i*3))**50
      ears[i].rotation.set(0,side*(.28*twitch+.36*love)-.16*gaze,
        -side*(earAngle+.21*sleep+.27*twitch+.34*love))
    }
    poseTail(tail,t,love,counter,sleeper,walk)
    const blink=smoothstep(cos(1.54*t-3.4+.41*sin(t*.74)),.97,.998)
    const closed=Math.min(.997,Math.max(blink,sleep,love))
    const age=sincePet/.56
    const open=smoothstep(age,0,.19)*(1-smoothstep(age,.59,1))
    mouth.position.set(0,-4.34,8.4)
    mouth.scale.setScalar(Math.max(.001,open))
    tongue.position.set(0,-4.38-.47*open,8.75)
    tongue.scale.setScalar(Math.max(.001,.39*open))
    expression(t,closed,open,position,markJaw)
    if (love>0 && eye) {
      heart.position.copy(head.position)
      // Let the heart rise in front of the hut instead of through its roof.
      if (walk?.fold) heart.position.z+=12*walk.fold*(1-smoothstep(root.position.y,.1,.4))
      heart.position.y+=19+Math.min(13.5,sincePet*7)
      const height=eye.y-root.position.y-heart.position.y*size*.01
      const range=Math.hypot(eye.x-root.position.x,eye.z-root.position.z)
      heart.rotation.set(clamp(-Math.atan2(height,range),-1.19,.74),facing,0,'YXZ')
    }
    heart.scale.setScalar(Math.max(.001,love*(1.1+.11*sin(t*9))))
    setDetail(love>0 ? null : eye,low,!low && distant)
  }
  update(0,0)
  return {root,update,pet,walk}
}
