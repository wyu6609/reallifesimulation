import modelUrl from './home.bin.gz?url';
import * as T from 'three';
import {gunzipSync} from 'fflate';
import groups from './groups.json';

// Vertices are quantized in the Blender coordinate system. Convert once to Y up.
async function unpack(scene, material) {
  const response=await fetch(modelUrl);
  if(!response.ok)throw new Error('Could not load the apartment');
  const bytes=new Uint8Array(await response.arrayBuffer());
  const data=bytes[0]===31&&bytes[1]===139?gunzipSync(bytes):bytes, header=new Uint32Array(data.buffer,0,2);
  const [n,m]=header, delta=new Int16Array(data.buffer,8,3*n), normal=new Int8Array(data.buffer,8+6*n,3*n);
  const xyz=new Float32Array(3*n), nrm=new Int8Array(3*n), col=new Uint8Array(3*n), surface=new Uint8Array(3*n);
  const c=8+9*n, f=8+15*n;
  let x=0,y=0,z=0;
  for(let i=0;i<n;i++){
    x=(x+delta[i])<<16>>16; y=(y+delta[i+n])<<16>>16; z=(z+delta[i+n+n])<<16>>16;
    const j=3*i;
    xyz[j]=x/6000;xyz[j+1]=z/6000;xyz[j+2]=-y/6000-4;
    nrm[j]=normal[i];nrm[j+1]=normal[i+2*n];nrm[j+2]=-normal[i+n];
    col[j]=data[c+i];col[j+1]=data[c+n+i];col[j+2]=data[c+n*2+i];
    surface[j]=data[c+n*3+i];surface[j+1]=data[c+n*4+i];surface[j+2]=data[c+n*5+i];
  }
  const sets={};let first=0,vert=0,prev=0;
  for(const [id,nv,nf] of groups){
    const indices=nv<65536?new Uint16Array(nf):new Uint32Array(nf);
    for(let i=0;i<nf;i++){
      const k=f+first+i, v=data[k]|(data[k+m]<<8)|(data[k+m*2]<<16)|(data[k+m*3]<<24);
      prev+=(v>>>1)^-(v&1);
      indices[i]=prev;
    }
    const g=new T.BufferGeometry();
    function attr(name,array,normalized){g.setAttribute(name,new T.BufferAttribute(array.subarray(3*vert,3*(vert+nv)),3,normalized))}
    attr('position',xyz,false);attr('normal',nrm,true);attr('baked',col,true);attr('surface',surface,false);
    g.setIndex(new T.BufferAttribute(indices,1)); g.computeBoundingSphere();
    const mesh=new T.Mesh(g,material); mesh.matrixAutoUpdate=false;mesh.renderOrder=id;
    scene.add(mesh);sets[id]=mesh;vert+=nv;first+=nf;
  }
  if(vert!==n||first!==m||data.length!==f+m*4)throw Error('Geometry was truncated');
  return sets;
}

const vertexShader=`
attribute vec3 baked;
attribute vec3 surface;
varying vec3 world, tint, N;
flat varying vec3 style;
void main(){
  world=position; tint=baked*baked*2.25; N=normal;
  style=vec3(surface.xy/255.,surface.z);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const fragmentShader=`
uniform sampler2D grain;
uniform sampler2D mirrorMap;
uniform float reflected;
uniform vec2 invSize;
varying vec3 world, tint, N;
flat varying vec3 style;
float rand(vec2 co){vec3 p=fract(vec3(co.xyx)*vec3(.1031,.103,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
void main(){
  if(reflected>.5 && world.x>2.849)discard;
  vec3 V=normalize(cameraPosition-world);
  vec3 n=normalize(N);
  if(dot(n,V)<0.)n=-n;
  vec3 color=tint;
  float rough=style.x;
  float metal=style.y;
  vec3 R=reflect(-V,n);
  float glancing=pow(1.-max(0.,dot(n,V)),4.);
  if(style.z==4.){
    vec2 uv=gl_FragCoord.xy*invSize;
    gl_FragColor=vec4(texture2D(mirrorMap,vec2(1.-uv.x,uv.y)).rgb*vec3(.933,.969,.953)+vec3(.012,.017,.018),1.);
    return;
  }
  if(style.z==1.){
    vec2 q=world.xz/vec2(.146,1.48);
    q.y+=rand(vec2(floor(q.x),12.345));
    vec2 cell=floor(q);
    float variation=rand(cell);
    vec2 gap=abs(fract(q)-.5);
    vec2 width=max(fwidth(world.xz/vec2(.146,1.48)),vec2(.001));
    vec2 edge=1.-smoothstep(vec2(0),width*1.1,.5-gap);
    vec2 uv=world.xz*vec2(.83,.069)+variation;
    float warp=texture2D(grain,uv*.085).g;
    uv.x+=.012*warp+.0015*sin(36.*uv.y);
    float a=texture2D(grain,uv).r;float b=texture2D(grain,uv*vec2(.23,.51)).r;
    float c=texture2D(grain,uv*vec2(2.9,2.1)).r;
    float seam=max(edge.x*min(1.,.013/width.x),edge.y*min(1.,.0015/width.y));
    color*= (.75+.52*variation)*(.64+.23*a+.35*b+.15*c)*(1.-.47*seam);
    float living=pow(max(0.,dot(normalize(vec3(-1.10,2.57,-6.35)-world),R)),48.);
    float foyer=pow(max(0.,dot(normalize(vec3(-.15,2.57,-1.86)-world),R)),48.);
    float kitchen=pow(max(0.,dot(normalize(vec3(-1.93,2.57,-3.50)-world),R)),48.);
    float bedroom=pow(max(0.,dot(normalize(vec3(2.43,2.57,-6.14)-world),R)),48.);
    float light=world.x>.77?bedroom:living+foyer+kitchen*smoothstep(.14,1.58,-world.x);
    color+=vec3(.132,.109,.087)*light*(.61+a);
    color+=vec3(.015,.026,.037)*glancing;
    color+=vec3(.009,.025,.064)*exp(-6.*length(world.xz-vec2(.28,-7.42)));
  } else if(style.z==2.){
    vec2 uv=world.xz+world.yy;
    float speckle=texture2D(grain,uv*.74).r;
    float detail=texture2D(grain,uv*.271).g;
    color*=.24+speckle*.91+detail*.62;
  } else if(style.z==3.){
    // Night view from the glass. Project two depths so the neighboring facade
    // moves against the distant high-rises as the visitor approaches the sill.
    vec3 D=-V;
    float depth=max(.075,-D.z);
    vec2 farCity=cameraPosition.xy+D.xy*(49.+cameraPosition.z)/depth;
    vec2 block=vec2(floor(farCity.x/10.),0.);
    float high=rand(block+3.)*27.+3.;
    vec3 sky=mix(vec3(.081,.115,.154),vec3(.013,.030,.052),smoothstep(-.10,.75,D.y));
    vec2 windows=farCity/vec2(1.34,2.15);
    vec2 cell=fract(windows);
    if(farCity.y<high){
      sky=vec3(.009,.017,.028)+rand(block)*.009;
      if(cell.x>.18&&cell.x<.77&&cell.y>.19&&cell.y<.67&&rand(floor(windows))>.68)
        sky+=mix(vec3(.32,.42,.48),vec3(.95,.69,.38),rand(floor(windows)+45.))*.76;
    }
    vec2 nearCity=cameraPosition.xy+D.xy*(25.+cameraPosition.z)/depth;
    float row=fract((nearCity.y+14.)/2.65);
    float bay=fract(nearCity.x/2.52);
    if(nearCity.x<3.4&&nearCity.x>-33.&&nearCity.y<5.8){
      sky=vec3(.041,.053,.062);
      if(row>.35&&row<.91){
        sky=vec3(.005,.012,.019)+vec3(.014,.027,.038)*rand(floor(nearCity/vec2(2.52,2.65)));
        if(bay<.048)sky*=.32;
        if(row>.81&&row<.84&&abs(bay-.5)<.16)sky+=vec3(.12,.18,.22);
      }
    }
    color=sky*.81+vec3(.013,.021,.029)+vec3(.026,.023,.021)*glancing;
  }
  if(metal>.04){
    float band=smoothstep(.27,.37,R.y)-smoothstep(.39,.54,R.y);
    float strip=smoothstep(.86,.995,sin(6.1*R.x+3.*R.z+1.));
    color*=mix(1.,.65+.63*clamp(R.y*.5+.56,0.,1.),metal);
    color+=vec3(.18,.19,.215)*metal*(band*.42+strip*.55+glancing);
  }
  color+=vec3(.034,.037,.042)*glancing*(1.-rough);
  // Soft shoulder on the bright bulbs, preserve the warm shadow tones.
  color=max(vec3(0.),color);
  vec3 bright=max(color-.64,vec3(0.));
  color=min(color,vec3(.64))+bright/(vec3(1.)+bright*2.7);
  gl_FragColor=vec4(max(vec3(0.),1.055*pow(color,vec3(.41666667))-.055),1.);
}`;

export async function createView(canvas) {
  const mobile=matchMedia('(pointer:coarse)').matches;
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'default',stencil:false});
  renderer.setClearColor(0x211c2a);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(68,1,.028,78),mirrorCamera=camera.clone();
  let seed=451239;
  const noise=new Uint8Array(512*512*4);
  for(let i=0;i<noise.length;i++){seed=Math.imul(seed,1664525)+1013904223|0;noise[i]=seed>>>24}
  const grain=new T.DataTexture(noise,512,512);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.generateMipmaps=true;
  grain.magFilter=T.LinearFilter;grain.minFilter=T.LinearMipMapLinearFilter;grain.needsUpdate=true;
  const target=new T.WebGLRenderTarget(420,300,{depthBuffer:true});
  const u={grain:{value:grain},reflected:{value:0},mirrorMap:{value:null},invSize:{value:new T.Vector2()}};
  const mat=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:u,side:T.DoubleSide});
  const sets=await unpack(scene,mat);
  const tiers=mobile?[270000,475000,760000,1070000]:[485000,880000,1470000,2270000];
  const caps=mobile?[.88,1.12,1.4,1.78]:[.86,1,1.3,1.6];
  let tier=mobile&&(navigator.deviceMemory||6)<=3?1:2,policy='Auto',slow=0,fast=0;
  let last=0, average=17, samples=0;
  function resize(){
    const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);
    const scale=Math.min(devicePixelRatio||1,caps[tier],Math.sqrt(tiers[tier]/(w*h)));
    renderer.setSize(Math.max(1,Math.floor(w*scale)),Math.max(1,Math.floor(h*scale)),false);
    camera.aspect=w/h;
    camera.fov=68+Math.max(0,1-camera.aspect)*40;
    camera.updateProjectionMatrix();
    mirrorCamera.copy(camera);mirrorCamera.layers.enable(1);
    const s=Math.min(1,(tier<=1?340:564)/Math.max(w,h));
    target.setSize(Math.max(1,Math.floor(w*s)),Math.max(1,Math.floor(h*s)));
    u.invSize.value.set(1/canvas.width,1/canvas.height); last=0;fast=slow=samples=0;average=17;
  }
  function observe(t){
    if(policy!=='Auto')return;
    const dt=t-last;last=t;
    if(dt>180||dt<3){samples=slow=fast=0;return}
    average=average*.92+dt*.08;
    if(++samples<12)return;
    slow=average>27?slow+1:0;fast=average<18.9?fast+1:0;
    if(slow>=21&&tier>0){tier--;resize()}
    else if(fast>160&&tier<3){tier++;resize()}
  }
  function setPolicy(s){policy=s;tier=s==='Eco'?0:s==='High'?3:2;resize()}
  function draw(p,preload=false){
    const {x,y,yaw,pitch}=p;
    camera.position.set(x,1.575,-y);
    camera.rotation.set(pitch,-yaw,0,'YXZ');
    const inBath=x>.78&&y<2.96, inBed=x>.78&&y>3;
    const bathroom=preload||inBath||(!inBed&&y<4.25);
    const toGlass=2.852-x;
    const t=Math.max(0,.78-x)/toGlass;
    const throughDoor=inBath||(y+t*(.95-y)<1.85&&y+t*(2.09-y)>.93);
    const centerAngle=Math.atan2(toGlass,1.52-y);
    const inView=Math.cos(yaw-centerAngle)>Math.cos(Math.min(Math.PI,Math.atan(Math.tan(camera.fov*Math.PI/360)*camera.aspect)+Math.atan2(.72,toGlass)+Math.abs(pitch)*.85));
    const reflectNow=preload||(bathroom&&throughDoor&&inView);
    sets[6].visible=bathroom;
    sets[7].visible=preload||(!inBed&&!inBath)||inBed&&y<6.2;
    sets[8].visible=preload||!inBath;
    sets[10].visible=sets[11].visible=sets[5].visible=preload||!inBath;
    sets[13].visible=false;
    if(reflectNow){
      // The vanity mirror sees the entry and bath only. Keep the other rooms off the second pass.
      const kitchen=sets[7].visible,bedroom=sets[8].visible,living=sets[10].visible;
      sets[5].visible=sets[7].visible=sets[8].visible=sets[10].visible=sets[11].visible=false;
      mirrorCamera.position.set(5.704-x,1.575,-y);
      mirrorCamera.rotation.set(pitch,yaw,0,'YXZ');
      u.mirrorMap.value=null;u.reflected.value=1;
      renderer.setRenderTarget(target);
      renderer.render(scene,mirrorCamera);
      renderer.setRenderTarget(null);
      u.reflected.value=0;u.mirrorMap.value=target.texture;
      sets[7].visible=kitchen;sets[8].visible=bedroom;
      sets[10].visible=sets[11].visible=sets[5].visible=living;
      sets[13].visible=true;
    }
    renderer.render(scene,camera);
  }
  resize();
  return {draw,resize,setPolicy,observe,scene,renderer,camera,get tier(){return tier}};
}
