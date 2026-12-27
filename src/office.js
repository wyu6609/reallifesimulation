import {Mesh,PlaneGeometry,ShaderMaterial} from 'three'

// One strip of geometry across the face of the office building. The spacing
// of the mullions, floor slabs and lit ceiling strips follows the whole block.
export function officeFront(uniforms) {
  const pane = new Mesh(new PlaneGeometry(48,31.86),new ShaderMaterial({
    uniforms,
    vertexShader:`
      varying vec3 world;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      varying vec3 world;
      uniform vec3 sun;
      uniform vec4 weather;
      float hash(vec2 x){vec3 p=fract(x.xyx*vec3(.1031,.103,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
      float mask(float x,float halfW,float aa){return 1.-smoothstep(halfW-aa,halfW+aa,abs(x));}
      void main(){
        vec2 q=vec2(3.-world.x,world.y+14.46);
        vec2 grid=q/vec2(1.6,3.54);
        vec2 id=floor(grid),p=fract(grid);
        vec2 aa=clamp(fwidth(grid)*.52,.0001,.1);
        vec3 ray=world-cameraPosition;
        vec2 slope=ray.xy/max(1.,-ray.z);
        float rand=hash(id);
        float over=weather.x;
        float light=sun.x+.54*sun.y;
        float fill=.93+.07*hash(floor(grid*vec2(.5,1.)));
        vec3 cladding=sun.x*vec3(.856,.862,.88)*(1.-.18*over)+sun.y*vec3(.612,.512,.495)+sun.z*vec3(.214,.202,.211);
        float joint=mask(fract(grid.x*.5+.5)-.5,.003,.5*aa.x);
        vec3 wall=cladding*fill*(1.-.37*joint);
        wall*=.84+.16*smoothstep(.74,.86,p.y);
        float transom=mask(p.y-.703,.008,aa.y);
        float frame=mask(p.x-.5,.479,aa.x)*(1.-transom);
        // Virtual ceiling and reflected residential tower are at different
        // depths. Both move as the observer walks along the sill.
        vec2 reflected=world.xy+slope*35.;
        vec2 refCell=fract(reflected/vec2(2.37,3.14));
        float refPane=mask(refCell.x-.5,.385,aa.x)*mask(refCell.y-.52,.321,aa.y);
        vec3 blue=mix(vec3(.13,.225,.36),vec3(.519,.6,.715),smoothstep(-.58,.5,slope.y));
        blue=mix(blue,vec3(.475,.53,.604),over*.48);
        if(reflected.x>-27. && reflected.x<7. && reflected.y<32.)
          blue=mix(vec3(.24,.28,.315),vec3(.071,.11,.173),refPane);
        vec3 glass=blue*sun.x+sun.y*vec3(.19,.173,.241)+sun.z*vec3(.022,.031,.054);
        vec2 room=world.xy+slope*4.8;
        float ceiling=fract((room.y+14.46)/3.54);
        float column=mask(fract(room.x/6.4+.5)-.5,.037,.009);
        float office=step(.39,hash(vec2(floor(id.x/8.),id.y+6.)));
        if(id.y==5.||id.y==8.)office=0.;
        float lightStrip=mask(ceiling-.79,.013,aa.y)*mask(fract(room.x/2.9)-.5,.28,aa.x);
        float shade=mask(fract(room.x/2.9)-.5,.473,aa.x);
        vec3 glow=vec3(.81,.902,1.)*office*(1.-.83*light);
        glass+=glow*(.105+.13*shade+.56*lightStrip+.064*rand)*(1.-.68*column);
        glass*=.89+.11*rand;
        glass*=1.-.32*smoothstep(.49,.8,p.y);
        glass=mix(vec3(.049,.064,.079)*(light+.33),glass,frame);
        float windowMask=mask(p.y-.503,.296,aa.y)*smoothstep(.26,.3,min(q.x,48.-q.x));
        vec3 color=mix(wall,glass,windowMask);
        vec3 air=sun.x*vec3(.795,.85,.91)+sun.y*vec3(.78,.56,.5)+sun.z*vec3(.144,.158,.21);
        float fog=min(1.,weather.y+.42*weather.z+.53*weather.w);
        color=mix(color,air,1.-exp(-length(ray)*(.0014+fog*.016+over*.0011)));
        gl_FragColor=vec4(color,1.);
      }`
  }))
  pane.name='Office ribbon windows'
  pane.position.set(-21,1.47,-34)
  pane.updateMatrix()
  pane.matrixAutoUpdate=false
  pane.renderOrder=17
  return pane
}
