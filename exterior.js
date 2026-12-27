import {buildDistrict} from './src/neighborhood.js'
import {officeFront} from './src/office.js'
import {Box3,Group,PlaneGeometry,PerspectiveCamera,WebGLRenderTarget,BufferAttribute, BufferGeometry, Mesh, ShaderMaterial, Vector3, Vector4} from 'three'

// Split out the original Blender window triangles once. Only the two panes
// run the city and weather shader, after opaque furniture and window trim.
export function separateGlazing(mesh, material) {
  const frame = mesh.geometry
  const style = frame.getAttribute('surface')
  const index = frame.index.array
  const glazing = []
  let count = 0
  for (let i=0; i<index.length; i+=3) {
    if (style.getZ(index[i]) === 3) {
      // Use only the interior-facing surface, so transparent glass is
      // shaded once and a camera can never see duplicate precipitation.
      const v=frame.getAttribute('position')
      if(v.getZ(index[i])> -8.52 && v.getZ(index[i+1])> -8.52 && v.getZ(index[i+2])> -8.52)
        glazing.push(index[i],index[i+1],index[i+2])
    } else {
      index[count++] = index[i]
      index[count++] = index[i+1]
      index[count++] = index[i+2]
    }
  }
  frame.setIndex(new BufferAttribute(index.subarray(0,count),1))
  const glass = new BufferGeometry()
  glass.setAttribute('position',frame.getAttribute('position'))
  glass.setIndex(glazing)
  const windows = new Mesh(glass,material)
  windows.name = 'View through the apartment windows'
  windows.matrixAutoUpdate = false
  windows.renderOrder = 20
  return windows
}

const vertexShader = `
varying vec3 world;
void main(){
  world = position;
  gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
}`

const skyShader = `
varying vec3 world;
uniform vec3 sun;
uniform vec4 weather;
uniform float wind, seconds, detail;
uniform sampler2D grain;
#define day sun.x
#define dusk sun.y
#define night sun.z
#define clouds weather.x
#define fog weather.y
#define rain weather.z
#define snow weather.w

float hash(vec2 v){
  vec3 p=fract(vec3(v.xyx)*vec3(.1031,.103,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float strip(float x, float lo, float hi, float a){
  return smoothstep(lo-a,lo+a,x)-smoothstep(hi-a,hi+a,x);
}

// A low layer of broken cloud drifts independently of the buildings.
// Filtered texture samples keep distant clouds stable while walking.
vec3 atmosphere(vec3 dir, vec3 horizon){
  float h=smoothstep(-.07,.68,dir.y);
  vec3 top=vec3(.135,.409,.86)*day+vec3(.107,.118,.32)*dusk+vec3(.001,.0016,.005)*night;
  vec3 sky=mix(horizon,top,h);
  float glow=pow(max(0.,dot(dir,normalize(vec3(.48,.21,-1.)))),12.);
  sky+=glow*(day*vec3(.63,.43,.18)+dusk*vec3(.85,.26,.074))*(1.-clouds);
  if(clouds>.01){
    vec2 p=(dir.xz/max(.17,dir.y+.27))*vec2(.009,.006);
    p.x-=seconds*(.00003+wind*.000022);
    float n=texture2D(grain,p).x*.59+texture2D(grain,p*2.3).y*.27+texture2D(grain,p*5.6).z*.14;
    float m=smoothstep(.8-clouds*.69,1.05-clouds*.72,n);
    vec3 cloud=day*vec3(.94,.97,1.)+dusk*vec3(.69,.41,.39)+night*vec3(.012,.013,.023);
    sky=mix(sky,cloud*(.55+n*.6-.42*clouds),m);
  }
  return sky;
}

vec3 skyline(vec2 q, vec3 sky, vec3 horizon, float haze) {
  float block=floor(q.x/16.);
  float face=hash(vec2(block,0.));
  float height=hash(vec2(block+3.,3.))*19.-9.;
  if(block==-2.)height=65.;
  if(block==2.||block==5.)height=21.;
  float x=fract(q.x/16.);
  vec2 pane=q/vec2(1.82,3.29);
  vec2 edge=min(vec2(.22),max(fwidth(pane)*.64,vec2(.003)));
  vec2 uv=fract(pane);
  float ledge=strip(x,.23,.81,edge.x*.08);
  height+=ledge*(face>.39?1.5:.33);
  if(q.y>=height) return sky;
  vec3 wall=(.7+.55*face)*(day*vec3(.27,.326,.38)+dusk*vec3(.116,.096,.128)+night*vec3(.006,.006,.011));
  wall*=x<.195?.71:1.;
  float m=strip(uv.x,.18,.78,edge.x)*strip(uv.y,.19,.68,edge.y);
  vec2 unit=floor(pane);
  float lamp=hash(unit);
  vec3 lit=mix(vec3(.36,.5,.64),vec3(1.3,.778,.38),hash(unit+45.));
  vec3 room=wall*.31+sky*(.06+.29*lamp);
  room+=lit*step(.96-.28*night-.18*dusk,lamp)*(.05+.64*night+.5*dusk);
  return mix(mix(wall,room,m),horizon,.11+.77*haze);
}

void main() {
  vec3 dir=normalize(world-cameraPosition);
  float mist=clamp(.96*fog+.69*rain+.79*snow+.12*clouds,0.,1.);
  vec3 horizon=day*vec3(.85,.922,1.)+dusk*vec3(.937,.419,.249)+night*vec3(.016,.015,.026);
  horizon=mix(horizon,vec3(.675,.72,.79)*day+vec3(.389,.32,.37)*dusk+vec3(.028,.031,.05)*night,clouds*.67+fog*.28);
  vec3 sky=atmosphere(dir,horizon);
  vec3 view=skyline(world.xy,sky,horizon,mist);
  view=mix(view,horizon,fog*.74);
  gl_FragColor=vec4(view,1.);
  #include <colorspace_fragment>
}`

const glassShader=`
varying vec3 world;
uniform sampler2D indoor;
uniform vec3 sun;
uniform vec4 weather;
uniform float seconds,wind,detail,reflection;
#define rain weather.z
#define snow weather.w
float hash(vec2 v){
  vec3 p=fract(vec3(v.xyx)*vec3(.1031,.103,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
// Two depths outside the window prevent snow and rain from sticking to
// the camera. The lattice is sheared in the projected wind direction.
float precipitation(vec2 xy, float seed, float speed) {
  bool flakes=snow>0.;
  float power=max(rain,snow);
  float slant=clamp(wind*(flakes?.17:.048),-.85,.85);
  float t=seconds*speed;
  if(flakes)xy.x+=.036*sin(2.8*xy.y+t*.69+seed);
  xy.x+=xy.y*slant;
  xy.y+=t*(flakes?.61:4.35);
  vec2 p=xy*(flakes?vec2(4.3,4.1):vec2(9.,2.36))+seed;
  vec2 cell=floor(p);
  float a=hash(cell),b=hash(cell+21.);
  vec2 d=fract(p)-.18-.64*vec2(a,b);
  vec2 aa=clamp(fwidth(p)*.65,.002,.17);
  float shape;
  if(flakes){
    float size=.019+a*.033;
    shape=(1.-smoothstep(size*.24,size+aa.x,length(d)))*min(1.,size/aa.x);
  }else{
    shape=(1.-smoothstep(.004,.013+aa.x,abs(d.x)))*min(1.,.019/aa.x);
    shape*=1.-smoothstep(.008,.066+.1*a,abs(d.y));
  }
  return shape*step(hash(cell+55.),.13+power*.85)*(.56+.44*b);
}

void main() {
  vec3 dir=normalize(world-cameraPosition);
  vec2 slope=dir.xy/max(.041,-dir.z);
  bool living=world.x<0.;
  float x=living?(world.x+3.50)/2.77:(world.x-1.24)/2.34;
  vec2 uv=vec2(1.-x,(world.y-.66)/1.6);
  float amount=reflection*(living?.12:.07)*(.21+.79*sun.z);
  float strength=.018+.096*pow(1.-abs(dir.z),3.);
  vec3 color=vec3(.56,.64,.71)*strength;
  if(amount>0.){
    color+=texture2D(indoor,uv).rgb*amount;
    strength+=amount*.63;
  }
  if(rain>0.||snow>0.){
    float drops=precipitation(world.xy+slope*1.53,77.,.76);
    if(detail>.5)drops+=precipitation(world.xy+slope*.53,5.,1.);
    float a=clamp(drops*(snow>0.?.85:.42),0.,.95);
    color=mix(color,vec3(.89,.932,1.),a);
    strength=mix(strength,1.,a);
  }
  gl_FragColor=vec4(color/max(.001,strength),strength);
}`

const left=new Box3(new Vector3(-3.50,.66,-8.53),new Vector3(-.73,2.26,-8.51))
const right=new Box3(new Vector3(1.24,.66,-8.53),new Vector3(3.58,2.26,-8.51))

// Reflected room seen through a cropped frustum, looking back toward +Z.
// The horizontal axis flips because we are looking in the opposite direction.
export function reflectedWindow(camera,eye,box) {
  const z=-8.512
  const depth=eye.z-z
  camera.position.set(eye.x,eye.y,2*z-eye.z)
  camera.rotation.set(0,Math.PI,0)
  camera.near=depth+.015
  camera.far=depth+9
  const s=camera.near/depth
  camera.projectionMatrix.makePerspective((eye.x-box.max.x)*s,(eye.x-box.min.x)*s,
    (box.max.y-eye.y)*s,(box.min.y-eye.y)*s,camera.near,camera.far)
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
}

export function createExterior(frame,grain,sky) {
  const scene=new Group()
  const weather=new Vector4(), target=new WebGLRenderTarget(336,194)
  const mirror=new PerspectiveCamera(),prev=new Vector3(Infinity,0,0)
  const uniforms={sun:{value:sky},weather:{value:weather},wind:{value:0},
    detail:{value:1},seconds:{value:0},grain:{value:grain},
    indoor:{value:target.texture},reflection:{value:0}}
  const glass=separateGlazing(frame,new ShaderMaterial({
    vertexShader,fragmentShader:glassShader,uniforms,depthWrite:false,transparent:true
  }))
  const backdrop=new PlaneGeometry(1350,1120)
  backdrop.translate(0,0,-138)
  const distant=new Mesh(backdrop,new ShaderMaterial({vertexShader,fragmentShader:skyShader,uniforms}))
  distant.renderOrder=18
  distant.name='Distant skyline'
  scene.add(buildDistrict(uniforms),officeFront(uniforms),distant,glass)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  let last=-Infinity
  function update(outside,time,tier,frustum,inBed,renderer,room,eye,dirty) {
    const box=inBed?right:left
    // From the hallway the other pane can be visible through the doorway.
    scene.visible=frame.visible && (frustum.intersectsBox(box) ||
      (eye.z > -5.92 && frustum.intersectsBox(inBed?left:right)))
    if(!scene.visible)return 0
    weather.set(outside.clouds,outside.fog,outside.rain,outside.snow)
    uniforms.wind.value=outside.wind
    uniforms.detail.value=tier>0?1:0
    uniforms.seconds.value=reduced.matches?0:time
    const strength=tier<2?0:Math.min(1,Math.max(0,(-5.92-eye.z)*1.47))
    uniforms.reflection.value=strength
    if(strength>0 && (dirty || prev.distanceToSquared(eye)>.18 ||
        (time-last>.13 && (prev.distanceToSquared(eye)>.0006 || time-last>1.4)))) {
      reflectedWindow(mirror,eye,box)
      scene.visible=false
      renderer.setRenderTarget(target)
      renderer.render(room,mirror)
      renderer.setRenderTarget(null)
      scene.visible=true
      prev.copy(eye)
      last=time
    }
    if(reduced.matches)return 0
    if(outside.snow||outside.rain)return tier>1?32:55
    return outside.clouds>.01?420:0
  }
  return {windows:scene,update}
}
