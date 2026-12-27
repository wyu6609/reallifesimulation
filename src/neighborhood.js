import {BufferAttribute,BufferGeometry,DoubleSide,Group,Mesh,ShaderMaterial} from 'three'
import {buildCourtyard} from './courtyard.js'
import {buildRailCut} from './railCut.js'

// Static daylight and lamp-lit colours share positions and one draw. Working
// in display space here matches the painted materials inside the apartment.
const vertexShader=`
attribute vec4 noon, midnight;
varying vec4 paint;
uniform vec3 sun;
uniform vec4 weather;
#ifdef HALOS
varying vec2 local;
#endif
void main(){
  float distanceToEye=distance(position,cameraPosition);
  float mist=min(1.,weather.y+.42*weather.z+.53*weather.w);
  vec3 air=sun.x*vec3(.795,.85,.91)+sun.y*vec3(.78,.56,.5)+sun.z*vec3(.144,.158,.21);
  float veil=1.-exp(-distanceToEye*(.0014+.016*mist+.0011*weather.x));
  float shade=1.-weather.x*.18;
  vec4 sunset=mix(midnight,noon,.53);
  sunset.rgb*=vec3(1.,.807,.765);
  paint=noon*sun.x*vec4(vec3(shade),1.)+sun.y*sunset+midnight*sun.z;
  paint.rgb=mix(paint.rgb,air,veil);
#ifdef HALOS
  local=uv;
#endif
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const fragmentShader=`
varying vec4 paint;
#ifdef HALOS
varying vec2 local;
#endif
void main(){
  gl_FragColor=paint;
#ifdef HALOS
  float falloff=max(0.,1.-dot(local,local));
  gl_FragColor.a*=falloff*falloff;
#endif
}`

export function cityBuilder() {
  const positions=[],day=[],night=[],index=[]
  const pools=[],sunlit=[],lamps=[],uv=[],faces=[]
  function color(out,c,f,a) {
    out.push(Math.round((c>>16&255)*f),Math.round((c>>8&255)*f),Math.round((c&255)*f),Math.round(a*255))
  }
  function face(a,b,c,d,light,dark,scale) {
    const i=positions.length/3
    positions.push(...a,...b,...c)
    index.push(i,i+1,i+2)
    if(d) {
      positions.push(...d)
      index.push(i,i+2,i+3)
    }
    const n=d?4:3
    for(let j=0;j<n;j++) {
      color(day,light,scale,1)
      color(night,dark,scale,1)
    }
  }
  function tri(a,b,c,light,dark) { face(a,b,c,null,light,dark,1) }
  function box(x,y,z,w,h,d,light,dark,yaw=0) {
    const c=Math.cos(yaw)*.5,s=Math.sin(yaw)*.5
    const f=(i,j,k)=>[x+i*w*c+k*d*s,y+j*h*.5,z+k*d*c-i*w*s]
    const a=f(-1,1,1),b=f(1,1,1),e=f(1,1,-1),g=f(-1,1,-1)
    const A=f(-1,-1,1),B=f(1,-1,1),E=f(1,-1,-1),G=f(-1,-1,-1)
    face(a,b,e,g,light,dark,1)
    face(A,B,b,a,light,dark,.92)
    face(B,E,e,b,light,dark,.72)
    face(G,A,a,g,light,dark,.85)
    face(E,G,g,e,light,dark,.76)
    if(y>0)face(A,G,E,B,light,dark,.66)
  }
  function rod(x,y,z,X,Y,Z,r,light,dark) {
    const dx=X-x,dy=Y-y,dz=Z-z
    const length=Math.hypot(dx,dy,dz)
    if(!length)return
    const h=Math.hypot(dx,dz)
    const a=h?dz/h:1,b=h?-dx/h:0
    const p=dy*b/length,q=(dz*a-dx*b)/length,t=-dy*a/length
    const n=r<.09?5:8
    let u,v
    for(let i=0;i<=n;i++) {
      const c=Math.cos(i*Math.PI*2/n),s=Math.sin(i*Math.PI*2/n)
      const ox=(a*c+p*s)*r,oy=q*s*r,oz=(b*c+t*s)*r
      const e=[x+ox,y+oy,z+oz],f=[X+ox,Y+oy,Z+oz]
      if(i) {
        face(u,v,f,e,light,dark,.84+.15*c)
        if(r>=.08)tri([X,Y,Z],v,f,light,dark)
      }
      u=e;v=f
    }
  }
  function pool(x,y,z,rx,rz,light,dark,dayAlpha,nightAlpha) {
    const i=pools.length/3
    for(const [u,v] of [[-1,-1],[-1,1],[1,1],[1,-1]]) {
      pools.push(x+u*rx,y,z+v*rz)
      uv.push(u,v)
      color(sunlit,light,1,dayAlpha)
      color(lamps,dark,1,nightAlpha)
    }
    faces.push(i,i+1,i+2,i,i+2,i+3)
  }
  function finish(uniforms) {
    const group=new Group()
    function add(name,coords,noon,midnight,indices,halo) {
      const geo=new BufferGeometry()
      geo.setAttribute('position',new BufferAttribute(new Float32Array(coords),3))
      geo.setAttribute('noon',new BufferAttribute(new Uint8Array(noon),4,true))
      geo.setAttribute('midnight',new BufferAttribute(new Uint8Array(midnight),4,true))
      if(halo)geo.setAttribute('uv',new BufferAttribute(new Float32Array(uv),2))
      geo.setIndex(indices)
      geo.computeBoundingSphere()
      const material=new ShaderMaterial({vertexShader,fragmentShader,uniforms,defines:halo?{HALOS:1}:{},
        side:DoubleSide,transparent:halo,depthWrite:!halo,forceSinglePass:true})
      const mesh=new Mesh(geo,material)
      mesh.name=name
      mesh.renderOrder=halo?15:16
      mesh.matrixAutoUpdate=false
      group.add(mesh)
    }
    add('Journal Square · courtyard and rail cut',positions,day,night,index,false)
    if(pools.length)add('Pavement light and shadows',pools,sunlit,lamps,faces,true)
    return group
  }
  return {box,tri,rod,pool,finish}
}

function offices(b) {
  const trim=0xe2e4e5,slate=0x242530
  b.box(-21,-.3,-47.56,48,35.4,26.99,trim,0x46434a)
  b.box(-21,17.45,-47.56,48.16,.33,27.17,0xc5cbd0,0x4c4850)
  b.box(-21,17.96,-49,19,.82,10,0xc8cbcd,0x343441)
  b.box(-16,18.7,-47,6,1.1,6,0xabafb5,slate)
  // The glazed curtain wall continues around the corner facing the tracks.
  for(let i=1;i<10;i++) {
    const y=-16.22+i*3.54
    b.box(3.041,y,-47.4,.1,2.04,26.19,0x435877,i===3||i===7?0x444452:0x11121b)
    b.box(-21,y-1.07,-33.98,48.02,.086,.18,0x949aa3,0x262631)
  }
  for(let i=0;i<17;i++)b.box(3.108,-.3,-34.37-i*1.613,.036,35.38,.032,0x9fa1a8,0x28272e)
  // Ground floor storefront, canopy and slim illuminated fascia.
  b.box(-21,-16.23,-33.82,47.76,3.48,.43,0x42576c,0x22232b)
  b.box(-11.4,-14.46,-33.53,30,.44,1.24,trim,0x585664)
  for(let i=0;i<21;i++)b.box(2.5-1.43*i,-16.23,-33.53,.087,3.52,.078,0x93999b,0x151724)
  for(let i=0;i<3;i++) {
    const x=1.25-i*9.3
    b.box(x,-16.33,-33.418,.13,1.6,.16,0xfff9ed,0xf1f6ff)
    b.pool(x,-17.961,-32.28,4.5,3.6,0x303847,0xe5f5ff,.15,.39)
    for(let k=0;k<19;k++)b.box(x-.59-k*.262,-14.92,-33.514,.16,.144,.16,0x9ca3ab,0xc7f3ff)
  }
}

// Low masonry hall across the station with stepped pilasters and lancets.
function masonry(b) {
  const stone=0xaa9481,night=0x504342
  b.box(28,-7.6,-91,45,21,19,stone,night)
  b.box(28,3,-91,45.6,.72,19.58,0x9e8c7d,0x56494b)
  b.box(28,-13.5,-79,54,9,13,0x8b6658,0x392e35)
  b.box(28,-8.95,-79,54.41,.25,13.36,0x746666,0x433941)
  // Slate roof behind the parapet, with a lower service wing along the cut.
  const a=[5.6,3.3,-81.5],c=[50.4,3.3,-81.5],d=[50.4,6.3,-91],e=[5.6,6.3,-91]
  b.tri(a,c,d,0x6c696b,0x272536)
  b.tri(a,d,e,0x6c696b,0x272536)
  b.box(28,6.3,-91,45,.28,.28,0xada296,0x5e5350)
  for(const x of [10,14,31,44]) {
    b.box(x,-8.25,-76,3,1.25,2,0xb4b3ac,0x605b62)
    b.box(x,-8.26,-74.98,2.56,.77,.06,0x787571,0x302d38)
    b.rod(x,-7.64,-76,x,-7.55,-76,.74,0x66646a,0x393940)
  }
  for(let x=2;x<55;x+=3.6) {
    b.box(x,-13.65,-72.39,.34,8.98,.3,0xa47d68,0x453639)
    b.box(x+1.72,-13.6,-72.45,1.93,2.56,.17,0x4d4846,0x282534)
    b.box(x+1.72,-12.25,-72.35,2.23,.24,.38,0xb6a194,0x56484b)
  }
  for(let i=0;i<9;i++) {
    const x=8+i*5
    b.box(x-2.12,-2.8,-81.27,.62,13.9,1.14,0xd4bca0,0x736053)
    b.box(x-2.12,3.97,-81.27,.42,1.78,.8,0xf3d7b8,0x967558)
    const band=(w,h,z,d,n)=>{
      b.box(x,-4.86,z,w,6.9,.24,d,n)
      b.tri([x-w/2,-1.42,z+.12],[x+w/2,-1.42,z+.12],[x,h,z+.12],d,n)
    }
    band(3.04,1.29,-81.31,0xe7d4b5,0x77644f)
    band(2.34,.72,-81.12,0x614d46,0x302736)
    b.box(x,-4.46,-80.94,.112,7.27,.19,0xb19c88,0x66503e)
    b.box(x,-8.32,-81,3.48,.3,.67,0xc2ad97,0x826850)
    for(const side of [-1,1])
      b.rod(x+side*1.14,-1.45,-80.91,x,-2.65,-80.91,.08,0xc5b497,0x7d6750)
  }
  for(const x of [5.8,50.2]) {
    b.box(x,-2,-87,3.61,13.96,4.87,0xb6a692,0x564349)
    b.box(x,4.92,-87,4.17,.82,5.37,0xd9c4ad,0x795b4c)
    b.rod(x,5.1,-87,x,7.8,-87,.49,0xb7a991,0x836b5b)
  }
}

export function buildDistrict(uniforms) {
  const b=cityBuilder()
  buildCourtyard(b)
  buildRailCut(b)
  offices(b)
  masonry(b)
  b.box(0,-19.58,-140,371,3.1,140,0x817c76,0x242433)
  return b.finish(uniforms)
}
