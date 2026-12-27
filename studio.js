import * as T from 'three'
import { keyboard, monitor } from './src/island.js'
import { texture, reduceMotion } from './src/desk/surface.js'
import { studioDisplay } from './src/desk/studioDisplay.js'

// Dimensions in millimetres in the keyboard's own frame. The original
// baked satin white case is 436 x 160 mm. One atlas holds the backplate,
// legends and controls, one indexed draw covers all the sculpted caps.
function keyboardMesh() {
  const keys=[], points=[], uv=[], index=[], shades=[]
  const width=1024, height=720
  const atlas=texture(width,height,ctx=>{
    ctx.scale(2.4,2.4)
    ctx.translate(213,75)
    const spectrum=ctx.createLinearGradient(-210,0,210,0)
    for(const [i,color] of ['#f6aade','#ada1ff','#87e4ff','#98eedf','#ffbbcb'].entries())
      spectrum.addColorStop(i/4,color)
    ctx.fillStyle='#e7e3ed';ctx.fillRect(-213,-75,426,300)
    ctx.fillStyle=spectrum;ctx.fillRect(-207,-58,414,130)
    ctx.fillStyle='#393456';ctx.font='bold 12px Arial';ctx.fillText('logi',-202,-62)
    for(const [i,symbol] of ['●','☼','◀','▶','Ⅱ','♪'].entries()) {
      const x=i<2 ? -151+i*16 : 93+(i-2)*16
      ctx.fillStyle='#aaa4b9';ctx.beginPath();ctx.arc(x,-66,5.6,0,Math.PI*2);ctx.fill()
      ctx.fillStyle='#faf8ff';ctx.beginPath();ctx.arc(x,-66.7,5,0,Math.PI*2);ctx.fill()
      ctx.fillStyle='#373853';ctx.font='bold 6px Arial';ctx.fillText(symbol,x-2.5,-64.5)
    }
    // Clockwise ring as seen from above. A darker skirt and inset bevel
    // give the caps their own contact shading without adding shadow passes.
    function ring(x,y,z,w,d,r,offset,light) {
      const a=w/2,b=d/2
      for (const [u,v] of [[-a+r,-b],[a-r,-b],[a,-b+r],[a,b-r],[a-r,b],[-a+r,b],[-a,b-r],[-a,-b+r]]) {
        points.push(x+u,y,z+v)
        uv.push((x+u+213)*2.4/width,1-(z+v+offset+75)*2.4/height)
        const gain=light*(v<0 ? 1 : .9)
        shades.push(gain,gain,gain)
      }
    }
    function surface() {
      const p=points.length/3-8
      for (let i=1;i<7;i++) index.push(p,p+i+1,p+i)
    }
    function bevel() {
      const p=points.length/3-16
      for(let i=0;i<8;i++) {
        const j=(i+1)%8
        index.push(p+i,p+i+8,p+j,p+j,p+i+8,p+j+8)
      }
    }
    ring(0,-9.6,0,414,144,4,0,.97);surface()
    // Roller above the navigation cluster.
    ctx.fillStyle='#645e71';ctx.fillRect(153,-72,49,11)
    for(let x=155;x<200;x+=1.7) {
      ctx.fillStyle='#d6d5e2';ctx.fillRect(x,-71,1.1,9)
    }
    ring(177,-9.5,-66.5,48,11,1,0,.28)
    ring(177,-4.2,-66.5,46,8,1,0,.92);bevel();surface()

    ctx.textAlign='center';ctx.textBaseline='middle'
    function row(z,start,items) {
      let edge=(start-9.25)*21.8
      for(const item of items) {
        if(typeof item==='number'){edge+=21.8*item;continue}
        const [name,units]=Array.isArray(item)?item:[item,1]
        const x=edge+10.9*units, w=21.8*units-1.8
        edge+=21.8*units
        const accent=name==='Esc'||name==='Enter'||name===' '
        const color=accent?'#ffc4db':name.length>1||name.charCodeAt(0)>255?'#dfdcff':'#fffaff'
        ctx.fillStyle='#544f7570';ctx.fillRect(x-w/2-.5,z-10,w+1,20)
        ctx.fillStyle=color;ctx.fillRect(x-w/2-.65,z+140,w+1.3,20)
        ctx.font=name.length>1?'bold 5.4px Arial':'bold 8.8px Arial'
        ctx.fillStyle='#34304e'
        ctx.fillText(name,x,z+150,Math.min(38,w-5))
        if(name==='F'||name==='J') ctx.fillRect(x-2,z+155,4,.7)
        keys.push({x,z,w,first:points.length/3})
        ring(x,-8.6,z,w,18.7,1.5,150,.22)
        ring(x,-.2,z,w-2,16.8,1.5,150,.67);bevel()
        ring(x,1.15,z,w-4.6,14.3,1.3,150,1);bevel();surface()
      }
    }
    row(-45,0,['Esc',1,'F1','F2','F3','F4',.5,'F5','F6','F7','F8',.5,'F9','F10','F11','F12',.5,'Prt','Scr','Pse'])
    row(-19,0,['`',...'1234567890-=', ['Back',2],.5,'Ins','Home','PgUp'])
    row(2,0,[['Tab',1.5],...'QWERTYUIOP[]',['\\',1.5],.5,'Del','End','PgDn'])
    row(23,0,[['Caps',1.75],..."ASDFGHJKL;'",['Enter',2.25]])
    row(44,0,[['Shift',2.25],...'ZXCVBNM,./',['Shift',2.75],1.5,'↑'])
    row(65,0,[['Ctrl',1.25],['Win',1.25],['Alt',1.25],[' ',6.25],['Alt',1.25],['Fn',1.25],['Menu',1.25],['Ctrl',1.25],.5,'←','↓','→'])
  })
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3).setUsage(T.DynamicDrawUsage))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(shades,3))
  g.setIndex(index)
  const mesh=new T.Mesh(g,new T.MeshBasicMaterial({map:atlas,vertexColors:true}))
  mesh.name='Studio mechanical keyboard'
  mesh.position.copy(keyboard)
  mesh.rotation.y=Math.PI/2
  mesh.scale.setScalar(.001)
  return {mesh,keys}
}

// Find the low point of each fingertip in its fully curled morph once.
// The mirrored hands carry their own poses, including glances and greetings.
function followHand(hand,keys,positions) {
  const g=hand.geometry
  const tips=g.morphAttributes.position.map(delta=>{
    let best=0, tip=0
    for(let i=0;i<delta.count;i++) {
      const reach=g.attributes.position.getX(i)+delta.getX(i)
      if(delta.getX(i)>0 && reach>best) {best=reach;tip=i}
    }
    return tip
  })
  const point=new T.Vector3()
  let last=null, travel=0
  function lower(key,mm) {
    for(let j=0;j<16;j++) positions.setY(key.first+8+j,(j<8?-.2:1.15)-mm)
  }
  return function update(active) {
    const curls=hand.morphTargetInfluences
    let key=null, amount=0
    if(active) {
      for(let i=0;i<curls.length;i++) {
        if(curls[i]<.72) continue
        hand.updateWorldMatrix(true,false)
        hand.getVertexPosition(tips[i],point).applyMatrix4(hand.matrixWorld)
        const x=(keyboard.z-point.z)*1000,z=(point.x-keyboard.x)*1000
        for(const cap of keys) {
          if(Math.abs(cap.x-x)<cap.w/2+1 && Math.abs(cap.z-z)<10.5) {
            key=cap
            amount=T.MathUtils.clamp((keyboard.y+.00115-point.y)*1000,0,1.65)
            break
          }
        }
        break
      }
    }
    if (!amount) key=null
    if(key===last && amount===travel) return false
    if(last && last!==key) lower(last,0)
    if(key) lower(key,amount)
    last=key;travel=amount
    return true
  }
}

export function createStudio(scene) {
  const root=new T.Group()
  root.name='Bedroom desktop and keyboard'
  const screen=new T.Mesh(new T.PlaneGeometry(.814,.366),new T.MeshBasicMaterial({map:studioDisplay()}))
  screen.position.copy(monitor)
  screen.position.x+=.002
  screen.rotation.y=Math.PI/2
  screen.name='Studio ultrawide desktop'
  const {mesh,keys}=keyboardMesh()
  root.add(screen,mesh)
  scene.add(root)
  root.updateMatrixWorld(true)
  root.traverse(o=>{o.matrixAutoUpdate=false})
  const positions=mesh.geometry.attributes.position
  const companion=scene.getObjectByName('Companion')
  const hands=[]
  if(!reduceMotion) companion?.traverse(o=>{
    if(o.name==='Companion hand') hands.push(followHand(o,keys,positions))
  })
  function update(time,dt,camera,low) {
    const eye=camera.position
    root.visible=eye.x>.78 && eye.z< -3.03
    if (!root.visible) return
    const near=companion?.parent.visible && eye.distanceToSquared(mesh.position)<(low?2.56:5.76)
    let changed=false
    for (let i=0;i<hands.length;i++) changed=hands[i](near)||changed
    if(changed) positions.needsUpdate=true
  }
  return {root,screen,keyboard:mesh,update}
}
