// Below the plaza, train cars run along +X. All detail is part of the
// exterior's static batches, including the lights, wires and roof vents.
export function buildRailCut(b) {
  const { box, rod } = b
  const left = -72, right = 95, span = right - left, mid = (left + right) / 2
  const stone = 0x898584, iron = 0x42454a, steel = 0xa2a3a4
  const roadbed = -23.5, rail = roadbed + .33
  const tracks = [-43, -47.45, -51.9, -56.35, -60.8]

  box(mid, roadbed - .4, -55, span, .8, 30, 0x766f6a, 0x242127)
  for (const z of [-40.32, -69.68]) {
    box(mid, -21, z, span, 5.6, .54, stone, 0x27252b)
    box(mid, -18.2, z, span, .2, .64, 0xbeb9af, 0x504b49)
    for (let x = -69; x < right; x += 6)
      box(x, -21, z + (z < -55 ? .29 : -.29), .23, 5.55, .24, 0x6e6763, 0x1d1d21)
  }
  // Safety railing along the near side of the cut.
  for (const y of [-17.65, -17.05]) box(mid, y, -40.34, span, .058, .065, iron, 0x18171c)
  for (let x = -71; x < right; x += 3.5) box(x, -17.55, -40.34, .075, 1.1, .075, iron, 0x1b1920)

  for (const [i, z] of tracks.entries()) {
    const night = i < 2 ? 0x16161d : 0x302d32
    box(mid, roadbed, z, span, .14, 3.61, 0x554f4c, night)
    // Individual sleepers in the visible center, continuous dark beds at
    // grazing angles. Two running rails and a pale third-rail guard.
    for (let x = -31 + i * .17; x < 44; x += .83)
      box(x, roadbed + .1, z, .21, .12, 2.52, 0x3d3430, i < 2 ? 0x0b0b10 : 0x171419)
    for (const side of [-1, 1]) {
      const line = z + side * .75
      box(mid, rail - .13, line, span, .16, .19, 0x554441, 0x17131a)
      box(mid, rail - .035, line, span, .07, .092, steel, i < 2 ? 0x62575a : 0x989195)
    }
    box(mid, rail + .05, z + (i % 2 ? -1.24 : 1.24), span, .11, .23, 0x938c85, 0x5a565a)
    box(mid, roadbed + .05, z + 1.88, span, .14, .26, stone, 0x332c2f)
  }

  // Crossbeams and slung utility cables spanning the tracks. Keep the
  // center of the view between two supports, clear of the train's cab.
  for (let x = -69; x < right; x += 30) {
    for (const z of [-41.1, -58.55]) {
      box(x, -19.97, z, .21, 7.06, .23, iron, 0x19191d)
      box(x, -23.14, z, .59, .72, .59, stone, 0x3f3c43)
      const end = z < -50 ? 1 : -1
      rod(x, -18.92, z, x, -16.68, z + end * 2.2, .075, iron, 0x15151b)
    }
    box(x, -16.59, -49.83, .2, .21, 17.9, iron, 0x212026)
    box(x, -17.13, -49.83, .12, .12, 17.75, iron, 0x18171c)
    for (let i = 0; i < 8; i++) {
      const z = -41.1 - i * 2.18
      rod(x, -16.6, z, x, -17.13, z - 1.09, .045, iron, 0x1c1a20)
      rod(x, -17.13, z - 1.09, x, -16.6, z - 2.18, .045, iron, 0x1c1a20)
    }
    if (x + 30 < right) for (const z of [-41.5, -49.8, -58.1]) {
      rod(x, -17.1, z, x + 15, -17.86, z, .034, iron, 0x111116)
      rod(x + 15, -17.86, z, x + 30, -17.1, z, .034, iron, 0x111116)
    }
  }

  for (const [x, z, go] of [[-31,-49.7,1], [-13,-58.5,0], [-4,-45.15,0], [1,-54.1,0],
    [10,-58.55,1], [21,-49.7,0], [33,-45.15,1], [49,-54.1,0], [72,-58.55,0]]) {
    box(x, -21.33, z, .115, 4.3, .115, iron, 0x202029)
    box(x, -19.78, z, .48, 1.31, .33, 0x27282b, 0x0e0d12)
    for (let lamp = 0; lamp < 3; lamp++) {
      const y = -19.38 - lamp * .4
      const color = lamp === (go ? 0 : 2) ? (go ? 0x44ffa8 : 0xff2723) : 0x0d0e12
      box(x, y, z + .17, .24, .24, .12, color, color)
      box(x, y + .17, z + .2, .32, .04, .17, iron, 0x1d1a20)
    }
    box(x, -20.77, z, .4, .25, .19, 0xdddaca, 0x8f898a)
  }

  // Platform under the buildings on the left. Pool the cooler canopy
  // light on the paving and the faces of the columns.
  box(-20, -22.93, -65.78, 104, 1.8, 6.99, stone, 0x5e6068)
  box(-20, -22, -62.57, 104, .08, .47, 0xe0b356, 0xb99652)
  box(-26, -17.28, -65.83, 92, .56, 7.53, 0x4d4a47, 0x19171b)
  box(-26, -17.68, -62.16, 92, .31, .18, 0x686262, 0x353339)
  for (let x = -69; x < 20; x += 6) {
    box(x, -19.79, -66, .26, 4.5, .26, 0xc1c2bc, 0xabacb1)
    box(x, -17.69, -65.86, .19, .31, 6.86, iron, 0x43444c)
    box(x, -21.61, -66, .54, .83, .54, stone, 0x5a5960)
    box(x, -17.87, -63.25, 4.4, .11, .2, 0xf3f0e8, 0xf5faff)
    box(x, -22.02, -64.45, 4.82, .032, 3.15, 0x999795, 0x8f919a)
    box(x, -20.53, -69.29, 5.73, 2.23, .1, 0xb5bfc3, 0x808c99)
    box(x, -19.25, -64, 2.82, .48, .18, 0x263655, 0x192035)
    box(x, -19.2, -63.9, 1.53, .09, .04, 0xc7d0dd, 0xd9e6fe)
    rod(x, -17.8, -64, x, -19.1, -64, .055, iron, 0x292831)
  }

  // Silver commuter consist, seen mainly from above and slightly ahead.
  // The car gaps expose a narrow flexible connector and the couplings.
  const z = tracks[4], firstCar = 25.5
  for (let car = 0; car < 4; car++) {
    const x = firstCar + car * 17.05
    box(x, rail + .46, z, 15.51, .67, 2.42, 0x323336, 0x101116)
    box(x, rail + 2.17, z, 16.57, 2.79, 2.81, 0xc5c9ce, 0x898d9b)
    box(x, rail + 3.61, z, 16.21, .19, 2.59, 0xdce0e3, 0xa5a9b6)
    box(x, rail + 1.21, z + 1.41, 16.47, .19, .04, 0x30649c, 0x2a507e)
    for (const offset of [-5.45, 5.45]) {
      box(x + offset, rail + 3.82, z, 3.1, .29, 1.78, steel, 0x737989)
      box(x + offset, rail + 3.98, z, 1.69, .04, 1.43, 0x797d84, 0x484f61)
      box(x + offset, rail + .36, z, 2.6, .65, 2.64, 0x242529, 0x0c0d12)
    }
    for (const d of [-6.3, 0, 6.3]) {
      box(x + d, rail + 1.97, z + 1.427, 1.46, 2.27, .06, steel, 0x656e82)
      box(x + d, rail + 2.4, z + 1.465, 1.02, .89, .035, 0x405567, 0xcee2ff)
      box(x + d, rail + 1.97, z + 1.49, .063, 2.23, .04, iron, 0x2a3243)
    }
    for (const d of [-4.67, -3.12, -1.57, 1.57, 3.12, 4.67]) {
      box(x + d, rail + 2.35, z + 1.42, 1.36, 1.09, .07, 0x354655, 0x26313d)
      box(x + d, rail + 2.35, z + 1.46, 1.2, .89, .03, 0x63778b,
        Math.abs(d) < 2 ? 0x9aaec2 : 0xe2efff)
    }
    box(x - 3.12, rail + 3.16, z + 1.42, 1.33, .31, .06, 0x37302b, 0x302527)
    box(x - 3.12, rail + 3.16, z + 1.46, .89, .15, .04, 0xf9b741, 0xffb32a)
    if (car) box(x - 8.525, rail + 2.08, z, .51, 2.62, 2.33, 0x292d3a, 0x161823)
  }
  box(firstCar - 8.31, rail + 2.42, z, .15, 2.17, 2.78, 0x2c558a, 0x193963)
  box(firstCar - 8.41, rail + 2.66, z, .07, 1.08, 2.32, 0x253442, 0x172439)
  for (const side of [-1, 1])
    box(firstCar - 8.43, rail + 1.83, z + side * .95, .16, .24, .36, 0xfffee3, 0xfffada)
}
