import {test} from 'node:test'
import assert from 'node:assert/strict'
import {setup, stops, fridgePose, windowPose, bathEntryPose, bathJambX, detailViews} from '../walk.js'
import {bedroomDoor, closetDoor, livingStart} from '../floorPlan.js'
import walls from '../barriers.json' with {type:'json'}
import {tubHeight, tubFootHeight} from '../tub.js'

const handlers = {}
const target = {
  addEventListener(type,fn) { handlers[type]=fn },
  querySelector() { return null },
  setPointerCapture() {},
  getBoundingClientRect:()=>({left:0,top:0,width:100,height:100})
}
globalThis.window=globalThis.document=target

test('The room and detail shortcuts clear the walls and furniture',()=>{
  for(const {x,y} of [fridgePose,windowPose,bathEntryPose,...detailViews.values()])
    assert.ok(walls.every(([a,b,c,d])=>Math.max(a-x,x-c,b-y,y-d)>=.18))
})

const livingWindow=walls.find(([left,y,right])=>left<0 && right<0 && y===8.42)

test('Finished room dimensions match the plan and both doors open into the bedroom',()=>{
  const inches = (length,expected) => assert.ok(Math.abs(length/.0254-expected)<.01)
  const end = livingWindow[1]
  const exterior = walls.find(([x,y,right])=>x>4 && y===3.05 && right>x)
  inches(bedroomDoor.left-livingWindow[0],151)
  inches(end-livingStart,143)
  inches(exterior[0]-bedroomDoor.right,134)
  inches(end-closetDoor.y,146)
  inches(bedroomDoor.end-bedroomDoor.start,36)
  inches(closetDoor.right-closetDoor.left,36)
  const partition=walls.filter(([x,,right])=>x===bedroomDoor.left && right===bedroomDoor.right)
  assert.equal(partition.length,2)
  assert.equal(partition[0][3],bedroomDoor.start)
  assert.equal(partition[1][1],bedroomDoor.end)
  const closet=walls.filter(([,,,y])=>y===closetDoor.y)
  assert.equal(closet.length,2)
  assert.equal(closet[0][2],closetDoor.left)
  assert.equal(closet[1][0],closetDoor.right)
  assert.ok(walls.some(([x,,end,y])=>x===bedroomDoor.hinge && end===bedroomDoor.tip && y===bedroomDoor.leafEnd))
  assert.equal(walls.filter(([x,y,right,tip])=>x>2 && right<3.7 && y<closetDoor.y && tip>closetDoor.y).length,1)
  assert.ok(walls.some(([x,,right,tip])=>x===closetDoor.leafLeft && right===closetDoor.leafRight && tip===closetDoor.tip))
})

test('A walker can cross the bedroom, enter the closet and reverse out through both doors',()=>{
  const walk=setup(target,target,{style:{}},()=>{},()=>{})
  function move(key,frames){
    handlers.keydown({code:key,preventDefault(){}})
    for(let i=0;i<frames;i++)walk.update(1/60)
    handlers.keyup({code:key})
  }
  Object.assign(walk.pose,{x:.1,y:5.19,yaw:Math.PI/2})
  move('KeyW',95)
  assert.ok(walk.pose.x>3.1)
  move('KeyD',32)
  assert.ok(walk.pose.y<4.2)
  move('KeyA',32)
  move('KeyS',95)
  assert.ok(Math.hypot(walk.pose.x-.1,walk.pose.y-5.19)<1e-6)
  Object.assign(walk.pose,{x:.1,y:4.69})
  move('KeyW',40)
  assert.ok(walk.pose.x<bedroomDoor.left)
})

test('The range, sofa and both cat trees share one wall all the way to the window',()=>{
  const side=walls.find(([x,y,,end])=>x<0 && y===2.32 && end===8.54)
  const bar=walls.find(([x,y,,end])=>x<0 && y===4.1578 && end===livingStart)
  assert.ok(side && bar)
  assert.equal(side[2],bar[0])
  assert.equal(livingWindow[0],side[2])
  const seating=walls.filter(([x,y,,end])=>x<side[2]+.04 && y>bar[3] && end<8.42)
  assert.equal(seating.length,3)
  const [near,sofa,far]=seating.sort((a,b)=>a[1]-b[1])
  assert.ok(seating.every(([left,,right])=>left>=side[2] && right>left))
  assert.ok(near[1]-bar[3]<.05 && near[3]<=sofa[1] && sofa[3]<=far[1])
  assert.ok(far[3]<livingWindow[1],'the window tower clears the glass')
  const walk=setup(target,target,{style:{}},()=>{},()=>{})
  // Approach the sofa through the gap between the breakfast chair and the tunnel.
  Object.assign(walk.pose,{x:sofa[2]+.8,y:5.88,yaw:-Math.PI/2})
  handlers.keydown({code:'KeyW',preventDefault(){}})
  for(let i=0;i<15;i++)walk.update(.1)
  handlers.keyup({code:'KeyW'})
  assert.ok(walk.pose.x>=sofa[2]+.18 && walk.pose.x<sofa[2]+.25,'movement stops at the new sofa edge')
})

test('A walker stops at the long side of the cat tunnel',()=>{
  const tunnel=walls.find(([x,y,right,end])=>x< -1.3 && right> -1.3 && y<6.46 && end>6.46)
  assert.ok(tunnel,'the cat tunnel has a floor obstacle')
  const walk=setup(target,target,{style:{}},()=>{},()=>{})
  Object.assign(walk.pose,{x:-1.3,y:5.88,yaw:0})
  handlers.keydown({code:'KeyW',preventDefault(){}})
  for(let i=0;i<10;i++)walk.update(.1)
  handlers.keyup({code:'KeyW'})
  const clearance=tunnel[1]-walk.pose.y
  assert.ok(clearance>=.18 && clearance<.25,'the walker reaches the tunnel without passing through it')
})

test('The white chair clears the island and leaves a path to the hut beside the standing desk',()=>{
  const hits=(x,y)=>walls.some(([a,b,c,d])=>x>a-.18 && x<c+.18 && y>b-.18 && y<d+.18)
  const chairs=walls.filter(([a,b,c,d])=>a<0 && b>livingStart && d<5.5 && a>-2.3 && c<-.8)
  assert.equal(chairs.length,1)
  assert.ok(hits(-1.92,5.165) && !hits(-1.205,5.165))
  assert.ok(hits(1.87,7.697))
  for(let y=6.25;y<7.61;y+=.02)assert.ok(!hits(2.42,y))
  assert.ok(!hits(2.709,5.778))
  assert.ok(hits(-1.16,6.6))
  for(const x of [-1.90,-.5]){
    for(let y=5.8;y<7.16;y+=.02)assert.ok(!hits(x,y))
  }
  for(const y of [5.8,7.15]){
    for(let x=-1.90;x<-.49;x+=.02)assert.ok(!hits(x,y))
  }
})

test('The wall reaches the island corner and stops walkers at its hall face',()=>{
  const island=walls.find(([,y,,end])=>y===4.1578 && end===livingStart)
  const wall=walls.find(([,y])=>y===4.0678)
  assert.deepEqual(wall,[island[2],4.0678,-.94,island[3]])
  const walk=setup(target,target,{style:{}},()=>{},()=>{})
  Object.assign(walk.pose,{x:-.5,y:4.65,yaw:-Math.PI/2})
  handlers.keydown({code:'KeyW',preventDefault(){}})
  for(let i=0;i<30;i++)walk.update(1/60)
  handlers.keyup({code:'KeyW'})
  const clearance=walk.pose.x-wall[2]
  assert.ok(clearance>=.18 && clearance<.23)
})

test('The kitchen wall clears the desk, both cat slings and the middle of the window',()=>{
  const column=walls.find(([,y,,end])=>y===4.0678 && end===livingStart)
  assert.ok(column)
  for(const eye of [stops[0],detailViews.get('hall')]){
    // The far edge of the post is the limiting edge when looking left.
    const middle=(livingWindow[0]+livingWindow[2])/2
    for(const [x,y] of [[-.823,7.73],[-1.461,7.61],[-1.403,8.07],[middle,livingWindow[1]]]){
      const rayX=eye.x+(x-eye.x)*(column[3]-eye.y)/(y-eye.y)
      assert.ok(rayX>column[2]+.012,'line of sight also clears the baseboard')
    }
  }
  const walk=setup(target,target,{style:{}},()=>{},()=>{})
  Object.assign(walk.pose,{x:-.28,y:3.64,yaw:0})
  handlers.keydown({code:'KeyW',preventDefault(){}})
  for(let i=0;i<10;i++)walk.update(.1)
  handlers.keyup({code:'KeyW'})
  assert.ok(walk.pose.y>5.5,'can walk through the former post location')
})

test('Walk through the clear side of the tub and back, without crossing the curtain or taps',()=>{
  const walk=setup(target,target,{style:{}},()=>{},()=>{})
  function move(code,frames) {
    handlers.keydown({code,preventDefault(){}})
    for(let i=0;i<frames;i++)walk.update(1/60)
    handlers.keyup({code})
  }
  for(const x of [2.08,2.45,2.79]){
    Object.assign(walk.pose,{x,y:1.36,yaw:Math.PI})
    move('KeyW',60)
    assert.ok(walk.pose.y<.52 && walk.pose.y>=.30)
    assert.equal(tubHeight(x,walk.pose.y),.136)
    move('KeyS',60)
    assert.ok(walk.pose.y>1.2)
    assert.equal(tubHeight(x,walk.pose.y),0)
  }
  for(const x of [1.78,2.94]){
    Object.assign(walk.pose,{x,y:1.36,yaw:Math.PI})
    move('KeyW',60)
    assert.ok(walk.pose.y>=1.06 && walk.pose.y<1.1)
  }
})

test('Inside the longer tub the player can walk behind the curtain and back out',()=>{
  const walk=setup(target,target,{style:{}},()=>{},()=>{})
  Object.assign(walk.pose,detailViews.get('tub-end'),{yaw:-Math.PI/2})
  function move(code,frames){
    handlers.keydown({code,preventDefault(){}})
    for(let i=0;i<frames;i++)walk.update(1/60)
    handlers.keyup({code})
  }
  move('KeyW',110)
  assert.ok(walk.pose.x>=1.68 && walk.pose.x<1.71)
  assert.equal(tubHeight(walk.pose.x,walk.pose.y),.136)
  walk.pose.yaw=0
  move('KeyW',30)
  assert.ok(walk.pose.y<=.421,'curtain still blocks the side')
  move('KeyD',55)
  move('KeyW',75)
  assert.ok(walk.pose.y>1.2)
  assert.equal(tubHeight(walk.pose.x,walk.pose.y),0)
})

test('The player steps over the lip without moving the camera up to the curtain rail',()=>{
  for(const angle of [0,Math.PI/2,Math.PI]){
    assert.equal(tubFootHeight(2.45,1.23,angle),0)
    assert.equal(tubFootHeight(2.45,.84,angle),.465)
    assert.equal(tubFootHeight(2.45,.49,angle),.136)
  }
  let last=0
  for(let y=1.35;y>.30;y-=.01){
    const height=tubHeight(2.45,y)
    assert.ok(height>=last && height-last<.004 && height<=.136)
    last=height
  }
  assert.equal(tubHeight(.37,.82),0)
})

test('A 60 cm recess separates the hall closets from the bathroom jamb and stays walkable',()=>{
  for(const y of [.5,2.52]){
    const closet=walls.find(([a,b,c,d])=>a===.54 && b<y && d>y && c===bathJambX)
    assert.ok(closet && Math.abs(closet[2]-closet[0]-.60)<1e-6)
  }
  const walk=setup(target,target,{style:{}},()=>{},()=>{})
  walk.jump(1)
  Object.assign(walk.pose,{yaw:Math.PI/2})
  handlers.keydown({code:'KeyW',preventDefault(){}})
  for(let i=0;i<7;i++)walk.update(.1)
  handlers.keyup({code:'KeyW'})
  assert.ok(walk.pose.x>1.55,'can reach the new tour stop inside the bathroom')
  handlers.keydown({code:'KeyS',preventDefault(){}})
  for(let i=0;i<7;i++)walk.update(.1)
  handlers.keyup({code:'KeyS'})
  assert.ok(Math.abs(walk.pose.x-stops[1].x)<1e-6,'can return to the hall')
})

test('The hall wall blocks the side of the refrigerator and leaves the kitchen aisle open',()=>{
  const walk=setup(target,target,{style:{}},()=>{},()=>{})
  // Approach from the hall in the last few centimetres of the return.
  Object.assign(walk.pose,{x:-.4,y:2.925,yaw:-Math.PI/2})
  handlers.keydown({code:'KeyW',preventDefault(){}})
  for(let i=0;i<6;i++)walk.update(.1)
  assert.ok(walk.pose.x>=-.74 && walk.pose.x<-.665)
  Object.assign(walk.pose,{x:-.4,y:3.4})
  for(let i=0;i<6;i++)walk.update(.1)
  handlers.keyup({code:'KeyW'})
  assert.ok(walk.pose.x< -1.5)
})

test('The tour starts at the entry, turns right, and visits every stop outside the obstacles',()=>{
  let running=false
  const walk=setup(target,target,{style:{}},()=>{},v=>running=v)
  walk.tour()
  const visited=new Set()
  let frames=0,clearance=Infinity
  while(running && frames<1800) {
    const {x,y,yaw,pitch}=walk.pose
    assert.ok([x,y,yaw,pitch].every(Number.isFinite))
    for(const [x0,y0,x1,y1] of walls){
      clearance=Math.min(clearance,Math.max(x0-x,x-x1,y0-y,y-y1))
    }
    for(const s of stops) if(Math.hypot(x-s.x,y-s.y)<.005)visited.add(s.name)
    walk.update(1/24)
    frames++
  }
  assert.ok(!running && frames>900)
  assert.deepEqual([...visited].slice(0,2),['Entry','Bathroom'])
  assert.equal(visited.size,stops.length)
  assert.ok(clearance>=.18,'closest obstacle at '+clearance+' m')
  console.log(frames+' tour frames, minimum clearance '+clearance.toFixed(3)+' m')
})

test('Keyboard and touch input respect thin walls, stop on release and cancel the tour',()=>{
  const walk=setup(target,target,{style:{}},()=>{},()=>{})
  // Approach the thin open bedroom door from the foot of the bed.
  Object.assign(walk.pose,{x:1.35,y:5.5,yaw:Math.PI})
  handlers.keydown({code:'KeyW',preventDefault(){}})
  for(let i=0;i<10;i++)walk.update(.1)
  const clearance=walk.pose.y-bedroomDoor.leafEnd
  assert.ok(clearance>=.18 && clearance<.25)
  handlers.keyup({code:'KeyW'})
  assert.equal(walk.update(.1),false)
  walk.tour()
  handlers.pointerdown({button:0,pointerId:1,clientX:50,clientY:5,preventDefault(){}})
  walk.update(.1)
  assert.ok(walk.pose.y>stops[0].y+.15)
  handlers.pointerup({pointerId:1})
  assert.equal(walk.update(.1),false)
})

function inputFixture(){
  function surface(left,top,width,height){
    const captured=new Set()
    return Object.assign(new EventTarget(),{
      style:{},clientWidth:width,clientHeight:height,
      getBoundingClientRect:()=>({left,top,width,height}),
      setPointerCapture:id=>captured.add(id),
      hasPointerCapture:id=>captured.has(id),
      releasePointerCapture:id=>captured.delete(id),
      send(type,pointerId,clientX,clientY,pointerType='touch'){
        this.dispatchEvent(Object.assign(new Event('pointer'+type),{button:0,pointerId,clientX,clientY,pointerType}))
        if(type==='up'||type==='cancel')captured.delete(pointerId)
      }
    })
  }
  const canvas=surface(0,0,400,800),stick=surface(20,680,100,100),knob={style:{}}
  const walk=setup(canvas,stick,knob,()=>{},()=>{})
  Object.assign(walk.pose,{yaw:0,pitch:0})
  return {walk,canvas,stick,knob}
}

test('Floating stick and look work in either order and release independently',()=>{
  for(const lookFirst of [true,false]){
    const {walk,canvas,stick,knob}=inputFixture()
    const look=()=>canvas.send('down',1,300,500)
    if(lookFirst)look()
    canvas.send('down',2,140,580)
    assert.equal(stick.style.translate,'70px -150px')
    assert.equal(walk.update(.1),false,'the stick starts centered under the finger')
    if(!lookFirst)look()
    canvas.send('move',2,140,530)
    canvas.send('move',1,325,485)
    const y=walk.pose.y
    walk.update(.1)
    assert.ok(walk.pose.y>y && walk.pose.yaw>0 && walk.pose.pitch>0)
    const yaw=walk.pose.yaw
    canvas.send(lookFirst?'cancel':'up',2,140,530)
    assert.equal(stick.style.translate,'')
    assert.equal(knob.style.transform,'translate(0px,0px)')
    assert.equal(walk.update(.1),false)
    canvas.send('move',1,350,485)
    assert.ok(walk.pose.yaw>yaw)
    canvas.send('cancel',1,350,485)
    const after=walk.pose.yaw
    canvas.send('move',1,390,485)
    assert.equal(walk.pose.yaw,after)
  }
})

test('Only intentional touch swipes trigger the hint and use touch look preferences',()=>{
  const {walk,canvas,stick}=inputFixture()
  let swipes=0
  walk.onFirstLook(()=>swipes++)
  walk.setTouchLook({sensitivity:2,invertY:true})
  canvas.send('down',1,130,560)
  canvas.send('move',1,130,500)
  canvas.send('down',2,300,500)
  canvas.send('move',2,303,503)
  assert.equal(swipes,0)
  assert.equal(walk.pose.yaw,0)
  walk.clear()
  assert.ok(!canvas.hasPointerCapture(1) && !canvas.hasPointerCapture(2))
  assert.equal(stick.style.translate,'')
  assert.equal(walk.update(.1),false)
  for(const type of ['mouse','touch','touch']){
    Object.assign(walk.pose,{yaw:0,pitch:0})
    canvas.send('down',3,100,280,type)
    canvas.send('move',3,120,300,type)
    canvas.send('up',3,120,300,type)
    const delta=20*(2.25/400)
    assert.equal(walk.pose.yaw,type==='touch'?2*delta:delta)
    assert.equal(walk.pose.pitch,type==='touch'?2*delta:-delta)
    assert.equal(swipes,type==='touch'?1:0)
  }
})
