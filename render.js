import {createMirror} from './mirrors.js';
import {bathJambX} from './walk.js';
import {tubHeight} from './tub.js';
import modelUrl from './home.bin.gz?url';
import magnetUrl from './src/kitchen/magnets.webp';
import * as T from 'three';
import {gunzipSync} from 'fflate';
import groups from './groups.json';
import {createFrameMonitor} from './adaptive.js';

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
  world=(modelMatrix*vec4(position,1.)).xyz;
  tint=baked*baked*2.25; N=mat3(modelMatrix)*normal;
  style=vec3(surface.xy/255.,surface.z);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const fragmentShader=`
uniform sampler2D grain;
uniform sampler2D magnets;

varying vec3 world, tint, N;
flat varying vec3 style;
float rand(vec2 co){vec3 p=fract(vec3(co.xyx)*vec3(.1031,.103,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
void main(){

  vec3 V=normalize(cameraPosition-world);
  vec3 n=normalize(N);
  if(dot(n,V)<0.)n=-n;
  vec3 color=tint;
  float rough=style.x;
  float metal=style.y;
  vec3 R=reflect(-V,n);
  float glancing=pow(1.-max(0.,dot(n,V)),4.);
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
    float living=pow(max(0.,dot(normalize(vec3(-1.1977,2.57,-6.604)-world),R)),48.);
    float foyer=pow(max(0.,dot(normalize(vec3(-.15,2.57,-1.86)-world),R)),48.);
    float kitchen=pow(max(0.,dot(normalize(vec3(-1.786,2.57,-3.441)-world),R)),48.);
    float bedroom=pow(max(0.,dot(normalize(vec3(2.5418,2.57,-6.566)-world),R)),48.);
    float light=world.x>.77?bedroom:living+foyer+kitchen*smoothstep(.14,1.58,-world.x);
    color+=vec3(.132,.109,.087)*light*(.61+a);
    color+=vec3(.015,.026,.037)*glancing;
    color+=vec3(.009,.025,.064)*exp(-6.*length(world.xz-vec2(.28,-7.42)));
  } else if(style.z==2.){
    vec2 uv=world.xz+world.yy;
    float speckle=texture2D(grain,uv*.74).r;
    float detail=texture2D(grain,uv*.271).g;
    color*=.24+speckle*.91+detail*.62;
  } else if(style.z==6. || style.z==7.){
    // Project the illustrated souvenirs onto their individual raised faces.
    // The freezer faces +Y in the original Blender coordinates.
    vec2 uv=vec2((-1.0495-world.x)/.789,(world.y-1.16)/.572);
    vec4 art=texture2D(magnets,uv);
    vec3 base=style.z==6.?vec3(.29,.25,.21):color;
    color=mix(base,(style.z==6.?color:vec3(.85))*art.rgb,art.a);
  } else if(style.z==8.){
    float brushed=texture2D(grain,world.xy*vec2(.019,1.65)).g;
    float sheen=1.-smoothstep(.0,.51,abs(R.y-.12));
    color*=.92+.13*brushed;
    color+=vec3(.073,.077,.115)*sheen*sheen;
    // A soft contact shadow follows the raised magnets more closely than
    // interpolation across the large steel door triangles.
    if(world.y>1.16 && world.z< -3.034){
      vec2 uv=vec2((-1.0495-world.x)/.789,(world.y-1.16)/.572);
      color*=1.-.28*texture2D(magnets,uv+vec2(.001,.008),2.).a;
    }
  } else if(style.z==9.){
    // Shallow horizontal ridges in the tile behind the light bars.
    vec2 uv=vec2((world.x+world.z)*.11,world.y*.91);
    color*=.935+.13*texture2D(grain,uv).g;
  } else if(style.z==10.){
    // Black and white speckled stone with a narrow reflected light strip.
    vec2 uv=world.xz+world.yy;
    vec2 chips=texture2D(grain,uv*.361).rg;
    float flecks=texture2D(grain,uv*.162).g;
    float stone=dot(chips,vec2(.67,.33))+.32*(flecks-.5);
    color*=.28+1.44*smoothstep(.27,.70,stone);
    if(n.y>.96 && R.y>.1){
      vec2 hit=world.xz+R.xz*((1.422-world.y)/R.y);
      float pantry=abs(hit.y+2.578)+max(0.,abs(hit.x+2.323)-.467);
      float side=abs(hit.x+2.86933)+max(0.,min(abs(hit.y+2.921)-.168,abs(hit.y+4.29)-.32));
      color+=vec3(.37,.36,.34)*(1.-smoothstep(.008,.063,min(pantry,side)))*(.55+chips.r);
    }
  } else if(style.z==11.){
    float stripe=smoothstep(.59,.99,sin(8.*R.x+1.4*R.z));
    color*=.63+.52*stripe;
    color+=vec3(.12)*smoothstep(.89,1.,cos(13.*R.x+R.y*.3));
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
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(68,1,.028,78);
  let seed=451239;
  const noise=new Uint8Array(512*512*4);
  for(let i=0;i<noise.length;i++){seed=Math.imul(seed,1664525)+1013904223|0;noise[i]=seed>>>24}
  const grain=new T.DataTexture(noise,512,512);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.generateMipmaps=true;
  grain.magFilter=T.LinearFilter;grain.minFilter=T.LinearMipMapLinearFilter;grain.needsUpdate=true;
  const u={grain:{value:grain},magnets:{value:null}};
  const mat=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:u,side:T.DoubleSide});
  // A missing souvenir texture must not prevent the apartment from opening.
  const [sets,prints]=await Promise.all([
    unpack(scene,mat),new T.TextureLoader().loadAsync(magnetUrl).catch(()=>null)
  ]);
  if(prints){
    prints.colorSpace=T.SRGBColorSpace;
    u.magnets.value=prints;
  }
  // Keep the kettle's transparent pot separate from the opaque room batch.
  const carafe=sets[15];
  carafe.material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,vertexShader,
    fragmentShader:`
      varying vec3 world,N;
      void main(){
        vec3 v=normalize(cameraPosition-world);
        float edge=pow(1.-clamp(dot(normalize(N),v),0.,1.),2.);
        float water=1.-smoothstep(1.062,1.064,world.y);
        vec3 c=mix(vec3(.96,.98,1.),vec3(.66,.83,.84),water);
        gl_FragColor=vec4(c,.093+.18*water+.56*edge);
      }`
  });
  const laundryDoor=sets[16];
  laundryDoor.position.set(.495,0,-2.137);
  laundryDoor.geometry.translate(-.495,0,2.137);
  laundryDoor.matrixAutoUpdate=true;
  laundryDoor.updateMatrixWorld();
  const vanity=createMirror(sets[13]),hall=createMirror(sets[14]);
  const glass=sets[13].geometry.boundingBox;
  const projection=new T.Matrix4(),frustum=new T.Frustum();
  const tiers=mobile?[270000,475000,760000,1070000]:[485000,880000,1470000,2270000];
  const caps=mobile?[.88,1.12,1.4,1.78]:[.86,1,1.3,1.6];
  let tier=mobile&&(navigator.deviceMemory||6)<=3?1:2,policy='Auto';
  const frames=createFrameMonitor();
  function resize(){
    const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);
    const scale=Math.min(devicePixelRatio||1,caps[tier],Math.sqrt(tiers[tier]/(w*h)));
    renderer.setSize(Math.max(1,Math.floor(w*scale)),Math.max(1,Math.floor(h*scale)),false);
    camera.aspect=w/h;
    camera.fov=68+Math.max(0,1-camera.aspect)*40;
    camera.updateProjectionMatrix();
    vanity.resize(tier);hall.resize(tier);frames.reset();
  }
  function observe(ms){
    if(policy!=='Auto')return;
    const next=frames.sample(ms,tier);
    if(next!==tier){tier=next;resize()}
  }
  function setPolicy(s){policy=s;tier=s==='Eco'?0:s==='High'?3:2;resize()}
  function draw(p,preload=false,animate=false){
    const {x,y,yaw,pitch}=p;
    camera.position.set(x,1.575+tubHeight(x,y),-y);
    camera.rotation.set(pitch,-yaw,0,'YXZ');
    const inBath=x>bathJambX&&y<2.96, inBed=x>.78&&y>3;
    const bathroom=preload||inBath||(!inBed&&y<4.25);
    // Project the baked vanity mirror onto the centre of the recessed jamb.
    const t=(bathJambX+.066-x)/Math.max(.01,glass.min.x-x);
    const throughDoor=inBath||(y-t*(glass.max.z+y)<1.85&&y-t*(glass.min.z+y)>.93);
    sets[6].visible=bathroom;
    sets[7].visible=preload||(!inBed&&!inBath)||inBed&&y<6.2;
    carafe.visible=sets[7].visible;
    sets[8].visible=preload||!inBath;
    sets[10].visible=sets[11].visible=sets[5].visible=preload||!inBath;
    // Keep both panes hidden during the reflection passes to avoid recursion.
    sets[13].visible=sets[14].visible=false;
    if(bathroom||(!inBed&&x<.444)){
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      const dirty=preload||animate;
      const bathVisible=vanity.draw(renderer,scene,camera,frustum,bathroom&&throughDoor,dirty);
      const hallVisible=hall.draw(renderer,scene,camera,frustum,!inBed&&!inBath&&y<6.8,dirty);
      sets[13].visible=bathVisible;sets[14].visible=hallVisible;
    }
    renderer.render(scene,camera);
  }
  resize();
  return {draw,resize,setPolicy,observe,scene,renderer,camera,laundryDoor,get tier(){return tier}};
}
