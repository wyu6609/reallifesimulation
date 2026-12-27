// The paved forecourt lies eighteen metres below the apartment floor.
// Build once into the exterior's shared day/night mesh, including the cars.
const floor = -18
const tau = 2 * Math.PI

function parkedCar(b, x, z, yaw, length, height, paint, nightPaint, panoramic) {
  const c = Math.cos(yaw), s = Math.sin(yaw)
  const half = length / 2
  const belt = .84 + (height - 1.4) * .35
  const wide = height > 1.58 ? .94 : .89
  const at = (u,h,v) => [x+c*u+s*v, floor+h, z+c*v-s*u]
  const part = (u,h,v,w,t,d,color,night) => b.box(...at(u,h,v), w,t,d,color,night,yaw)
  const quad = (a,p,q,r,color,night) => {
    b.tri(a,p,q,color,night)
    b.tri(a,q,r,color,night)
  }
  // Chamfered front and rear bumpers. The greenhouse narrows towards
  // the roof and the windshield slopes farther on the sedans.
  function ring(w,h,back,front,cut) {
    return [[-w+cut,back],[w-cut,back],[w,back+cut],[w,front-cut],
      [w-cut,front],[-w+cut,front],[-w,front-cut],[-w,back+cut]]
      .map(([u,v])=>at(u,h,v))
  }
  const bottom = ring(wide-.045,.22,-half+.06,half-.06,.14)
  const shoulder = ring(wide,belt,-half,half,.22)
  const base = ring(wide-.065,belt+.056,-half+(height>1.58?.12:.53),half-1.09,.15)
  const roof = ring(wide-.206,height,-half+(height>1.58?.51:1.13),half-1.94,.12)
  for (let i=0;i<8;i++) {
    const j=(i+1)%8
    quad(bottom[i],bottom[j],shoulder[j],shoulder[i],paint,nightPaint)
    quad(shoulder[i],shoulder[j],base[j],base[i],paint,nightPaint)
    quad(base[i],base[j],roof[j],roof[i],i===4?0x607686:0x283949,i===4?0x212531:0x0d1018)
    if (i>0 && i<7) b.tri(roof[0],roof[i],roof[j],paint,nightPaint)
  }
  const wheel = height>1.58 ? .355 : .325
  for (const side of [-1,1]) {
    for (const v of [-half+.88,half-.9]) {
      const axle = (a,d,r,day,night) => b.rod(...at(side*a,wheel,v), ...at(side*d,wheel,v), r,day,night)
      axle(wide-.185,wide+.028,wheel,0x181b20,0x08090b)
      axle(wide+.028,wide+.041,wheel*.64,0x949aa0,0x505052)
      axle(wide+.041,wide+.047,wheel*.4,0x474d53,0x24252a)
    }
    for (const i of side<0 ? [6,7] : [2,3]) b.rod(...base[i],...roof[i],.042,paint,nightPaint)
    b.rod(...at(side*(wide-.056),belt,-.24),...at(side*(wide-.2),height,-.24),.054,0x16191e,0x0b0e13)
    b.rod(...at(side*(wide-.185),height,-half+(height>1.58?.69:1.29)),
      ...at(side*(wide-.185),height,half-2.05),.024,0xb3bac1,0x666869)
    part(side*(wide+.04),belt+.13,half-1.31,.19,.116,.2,paint,nightPaint)
    part(side*(wide-.365),belt-.115,half-.015,.365,.118,.09,0xc2d0d4,0x89979d)
    part(side*(wide-.36),belt-.083,-half+.015,.34,.132,.083,0xb83a30,0x762527)
    part(side*wide,.285,0,.028,.064,length-1.65,0x20272e,0x0a0c0f)
    for (const v of [-.95,.16]) part(side*wide,belt-.08,v,.045,.045,.17,0xb2b5b5,0x686661)
  }
  part(0,belt-.212,half-.011,.86,.279,.076,0x1d1f26,0x0b0b0d)
  part(0,belt-.23,half+.034,.321,.142,.018,0xe5d7af,0x998769)
  if (panoramic) part(0,height+.007,-.33,1.14,.016,1.13,0x2d4050,0x191d25)
  // Thin lamp reflections along the hood and window edge.
  b.rod(...at(-.63,belt+.014,half-.17), ...at(-.53,belt+.066,half-1.04), .019,0xbcc6ce,0x69655d)
  const crosswise = Math.abs(s)>.5
  b.pool(x,floor+.049,z,crosswise?3.25:1.68,crosswise?1.68:3.25,0x111820,0x030408,.89,.96)
  b.pool(x+.42,floor+.048,z+1.5,crosswise?3.8:1.85,3.96,0x26323a,0x03050a,.34,.62)
}

// Radially offset the perimeter by the same physical distance on each
// edge so the lip, sidewalk, and raised granite bed turn together.
function inset(path, width) {
  const normals = path.map(([x,z],i)=>{
    const [a,b] = path[(i+1)%path.length]
    const d = Math.hypot(a-x,b-z)
    return [(z-b)/d,(a-x)/d]
  })
  return path.map(([x,z],i)=>{
    const [ax,az] = normals[(i+path.length-1)%path.length]
    const [bx,bz] = normals[i]
    const scale = width/(1+ax*bx+az*bz)
    return [x+(ax+bx)*scale,z+(az+bz)*scale]
  })
}

function landscape(b) {
  let seed=471
  const rnd = () => ((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const points=[[-2.28,-17.72],[-1.88,-19.24],[4.82,-24.27],[6.51,-24.37],
    [20.11,-21.73],[21.93,-20.23],[21.93,-17.98],[20.17,-16.46],[-.42,-16.46]]
  const outline = (offset,h) => inset(points,offset).map(([x,z])=>[x,floor+h,z])
  function border(a,d,day,night,striped=false) {
    for (let i=0;i<a.length;i++) {
      const j=(i+1)%a.length
      const width = Math.hypot(a[i][0]-a[j][0],a[i][2]-a[j][2])
      const n = striped ? Math.ceil(width/1.32) : 1
      const point = (p,k) => p[i].map((x,l)=>x+(p[j][l]-x)*k/n)
      for(let k=0;k<n;k++){
        const u=point(a,k),v=point(a,k+1),m=point(d,k+1),q=point(d,k)
        const color=k%2?0xaba69a:day
        const dark=k%2?0x514939:night
        b.tri(u,v,m,color,dark)
        b.tri(u,m,q,color,dark)
      }
    }
  }
  const edge=outline(0,.168), curb=outline(.16,.168), inner=outline(1.01,.168)
  const lip=outline(1.01,.41), top=outline(1.16,.41), bed=outline(1.16,.343)
  border(outline(0,.002),edge,0xc5973d,0x956629)
  border(edge,curb,0xf2c15a,0xc2923c)
  border(curb,inner,0xe3ded0,0x796959,true)
  border(inner,lip,0x9a9282,0x3c342c)
  border(lip,top,0xd2cabc,0x645340)
  border(top,bed,0x645d43,0x251e14)
  for (let i=1;i<bed.length-1;i++) b.tri(bed[0],bed[i],bed[i+1],0x655334,0x272013)

  // Irregular clusters of faceted leaves share the solid batch. No
  // alpha-tested cards or camera-facing billboards on the tree crowns.
  function leaves(x,y,z,r,h,day,night) {
    const tip=[x+r*(rnd()-.5)*.35,y+h,z+r*(rnd()-.5)*.35]
    const base=[x,y-.35*h,z]
    const angle=rnd()*tau
    const ring=[]
    for(let i=0;i<6;i++){
      const a=angle+tau*i/6
      const radius=r*(.78+.32*rnd())
      ring.push([x+Math.cos(a)*radius,y+h*.33*rnd(),z+Math.sin(a)*radius])
    }
    for(let i=0;i<6;i++){
      const p=ring[i],q=ring[(i+1)%6]
      b.tri(base,p,q,0x364625,0x111910)
      b.tri(tip,p,q,i%3===1?0x5e733d:day,i%3===1?0x27301d:night)
    }
  }
  const herbs=inset(points,1.43)
  for(let i=0;i<herbs.length;i++){
    const [x,z]=herbs[i], [a,d]=herbs[(i+1)%herbs.length]
    const n=Math.ceil(Math.hypot(a-x,d-z)/.55)
    for(let k=0;k<n;k++)leaves(x+(a-x)*k/n,floor+.482,z+(d-z)*k/n,.413,.22+rnd()*.23,0x93a455,0x323825)
  }
  for (const [x,z] of [[2,-18.69],[4.4,-20],[6.4,-21.45],[7.3,-19.3],[10.3,-20.65],
    [10.8,-19.1],[13.3,-19.84],[15.8,-19.66],[18.7,-19.42]]) {
    for(let k=0;k<4;k++) leaves(x+rnd()-.5,floor+.649,z+rnd()-.5,.52+rnd()*.31,.25+.51*rnd(),0x43632b,0x1a2517)
  }
  function planter(x,z) {
    const y=floor+.15
    const drum = (a,d,r,day,night) => b.rod(x,y+a,z,x,y+d,z,r,day,night)
    drum(.0,.78,.712,0x767c83,0x35363e)
    drum(.78,.817,.721,0xa4a5a3,0x535151)
    drum(.817,.824,.672,0x53412c,0x18130e)
    for (let i=0;i<3;i++) {
      const angle=i*tau/3+rnd()*.36
      const dx=Math.cos(angle),dz=Math.sin(angle)
      const height=2.95+.76*rnd()
      b.rod(x+.12*dx,y+.812,z+.12*dz,x+.44*dx,y+height,z+.44*dz,.053,0x69503c,0x342e21)
      for(let j=0;j<3;j++){
        const t=angle+.95*j-.95
        const a=x+Math.cos(t)*.73,d=z+Math.sin(t)*.73
        const h=height-.82+.43*j
        b.rod(x+.29*dx,y+2,z+.29*dz,a,y+h,d,.023,0x59422e,0x292117)
        leaves(a,y+h,d,.59+.19*rnd(),.54+rnd()*.32,j>0?0x768f44:0x486531,0x1c2b1b)
      }
      leaves(x+.35*dx,y+.943,z+.35*dz,.384,.245,0x4d6b32,0x172814)
    }
    leaves(x,y+3.37,z,.93,.86,0x819e51,0x30442d)
    b.pool(x,y+.016,z,1.15,1.13,0x1b2023,0x040607,.73,.77)
    b.pool(x+.62,y+.018,z+.41,1.97,1.61,0x313d30,0x0a0905,.28,.39)
  }
  for (const x of [-23.2,-18,-12.8,-7.6,-2.4,3.2,8.2,13.8,19.6]) planter(x,-12.02)
}

function plaza(b) {
  // Fill around, rather than through, the office footprint. Leave the
  // trench beyond the retaining wall open along the entire right side.
  const slab=(l,r,back,front)=>b.box((l+r)/2,floor-.26,(back+front)/2,r-l,.52,front-back,0xb3b1aa,0x393534)
  slab(-75,-45,-40,-8.55)
  slab(-45,3,-34,-8.55)
  slab(3,95,-40,-8.55)
  const panel=(x,z,w,d,h,day,night)=>b.box(x,floor+h-.012,z,w,.024,d,day,night)
  for (let x=-41;x<58;x+=4.2) panel(x,-23.28,.029,20.62,.005,0x938f88,0x2f2a28)
  for (const z of [-17.6,-22.1,-26.6,-31.1]) panel(4,z,94,.028,.007,0x98928b,0x322b28)
  b.box(-21,floor+.059,-33.26,48,.118,1.48,0xccc8be,0x534e49)
  for(let x=-40;x<3;x+=2.5) panel(x,-33.26,.034,1.48,.122,0xaaa599,0x373433)
  b.box(10,floor+.075,-10.775,170,.15,4.45,0xe1dbcf,0x6c6152)
  for(let i=-15;i<18;i++) panel(3.14*i,-10.775,1.29,4.45,.157,0xb3ada2,0x524a3e)
  for(let i=1;i<9;i++) panel(3,-13+i*.496,103,.023,.16,0x9e988e,0x4a3f35)
  panel(10,-12.95,170,.092,.164,0xccc2ac,0x85735b)
  // Faded paint, individual wheel stops and a hatched access bay.
  for(let i=0;i<6;i++){
    const x=-12+2.6*i
    panel(x-1.3,-29.93,.054,5.05,.014,0xdad7c9,0x55504a)
    if(i===3){
      for(let j=0;j<7;j++) b.box(x,floor+.012,-31.8+j*.647,2.32,.008,.061,0xe6ddae,0x635839,.339)
    }else{
      b.box(x,floor+.074,-31.83,1.73,.148,.2,0x3e3e3f,0x171618)
      for(const side of [-1,1]) panel(x+.556*side,-31.83,.28,.16,.152,0xdcad51,0x9e712d)
    }
  }
  panel(2.3,-29.93,.054,5.05,.014,0xdad7c9,0x55504a)
  for (const x of [-8.3,-3.6]) {
    panel(x,-24.93,1.92,.225,.02,0xd5b56f,0x7d6338)
    b.tri([x+.8,floor+.022,-25.49],[x+.8,floor+.022,-24.37],[x+1.68,floor+.022,-24.93],0xd5b56f,0x7d6338)
  }
  for (const x of [-19.2,-9.1,4.8,24.9]) {
    panel(x,-15.08,.82,.46,.019,0x555556,0x1f1d1c)
    for(let i=-3;i<=3;i++)panel(x+i*.097,-15.08,.045,.385,.024,0x303437,0x101011)
  }
}

function fixtures(b) {
  function lamp(x,z,y,h) {
    b.rod(x,floor+y,z,x,floor+y+.47,z,.19,0x979692,0x514b45)
    b.rod(x,floor+y+.44,z,x,floor+h,z,.068,0x4b5459,0x262724)
    b.box(x,floor+h-.08,z,.196,1.41,.156,0x4b5155,0x383532)
    b.box(x-.038,floor+h-.08,z+.082,.078,1.14,.035,0xe9ede4,0xfffbe1)
    b.box(x+.069,floor+h-.08,z+.082,.027,1.14,.035,0xb9dbd4,0x88ffdf)
    // Keep the transparent falloff on pavement, including the post
    // next to the drop into the rail cut.
    const spill=(rx,rz,light,dark,opacity)=>{
      const near = Math.min(-8.56,z+rz)
      const far = Math.max(x-rx<3 ? -33.99 : -39.99,z-rz)
      b.pool(x,floor+.04,(near+far)/2,rx,(near-far)/2,light,dark,.035,opacity)
    }
    spill(6.98,6.25,0xfff3d5,0xffddaa,.25)
    spill(3.71,3.55,0xfffcdf,0xfff1d5,.32)
    b.pool(x,floor+.047,z,1.05,.78,0x1b1c21,0x28211d,.49,.52)
  }
  lamp(-14.61,-33.17,.119,3.06)
  lamp(.11,-33.18,.119,3.06)
  lamp(-1.58,-17.84,.169,3.14)
  lamp(12.23,-38.96,0,3.61)
  lamp(-17.4,-12.8,.166,3.64)
  lamp(16.48,-12.79,.166,3.64)
  for (const [x,z,blue] of [[-3.2,-17.72],[-2.55,-19.55,1],[-.23,-21.26],[2.17,-23.06,1],
    [4.41,-24.76],[7.5,-24.73],[10.4,-24.1],[10.56,-30.26],[13.73,-30.19],[2.4,-16.12],[7.12,-16.12]]) {
    const color=blue ? 0x3976bb : 0xf66928
    const dark=blue ? 0x284c8e : 0xc95123
    b.box(x,floor+.028,z,.408,.056,.408,0x38373a,0x171515,.13)
    for (let i=0;i<6;i++) {
      const line = (j,h) => [x+(.168-.191*h)*Math.cos(tau*j/6),floor+h,z+(.168-.191*h)*Math.sin(tau*j/6)]
      b.tri(line(i,.05),line(i+1,.05),[x,floor+.84,z],color,dark)
    }
    b.rod(x,floor+.41,z,x,floor+.523,z,.091,0xf0ebdf,0xc7beaa)
    b.pool(x+.161,floor+.036,z+.19,.52,.55,0x131621,0x080809,.49,.64)
  }
  for(let i=0;i<4;i++){
    const x=10.15+i*1.87
    const paint=i===0?0xe6e3d9:0xec662c, dark=i===0?0xada89b:0xb7401f
    b.box(x,floor+.25,-34.52,1.78,.48,.64,paint,dark)
    b.box(x,floor+.62,-34.52,1.78,.44,.285,paint,dark)
    for (const dx of [-.47,.47]) b.box(x+dx,floor+.602,-34.37,.24,.122,.04,0x89847a,0x594437)
    b.pool(x,floor+.04,-34.42,1.68,.76,0x1b1c21,0x030307,.56,.71)
  }
}

export function buildCourtyard(b) {
  plaza(b)
  landscape(b)
  fixtures(b)
  // Five cars perpendicular to the office, a black sedan by the barrier.
  parkedCar(b,-11.94,-29.9,.021,4.62,1.56,0x808991,0x514e4d,false)
  parkedCar(b,-9.35,-29.8,-.041,4.73,1.42,0xb51f2b,0x761322,true)
  parkedCar(b,-6.79,-29.98,.053,4.35,1.67,0x4b535e,0x313439,false)
  parkedCar(b,-1.58,-29.89,-.014,4.69,1.76,0x747a81,0x4b4744,true)
  parkedCar(b,.97,-30.06,.036,4.33,1.57,0x2a3138,0x191d20,false)
  parkedCar(b,6.45,-35,Math.PI/2-.034,4.53,1.42,0x23282d,0x17191c,true)
}
