import {test} from 'node:test'
import assert from 'node:assert/strict'
import {setup, stops, fridgePose, windowPose, bathEntryPose, bathJambX} from '../walk.js'
import walls from '../barriers.json' with {type:'json'}

const handlers = {}
const target = {
  addEventListener(type,fn) { handlers[type]=fn },
  querySelector() { return null },
  setPointerCapture() {},
  getBoundingClientRect:()=>({left:0,top:0,width:100,height:100})
}
globalThis.window=globalThis.document=target

test('The fridge, window and bathroom entrance shortcuts clear the walls and furniture',()=>{
  for(const {x,y} of [fridgePose,windowPose,bathEntryPose])
    assert.ok(walls.every(([a,b,c,d])=>Math.max(a-x,x-c,b-y,y-d)>=.18))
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
  walk.setBounds([[-1,1,1,1.01]])
  handlers.keydown({code:'KeyW',preventDefault(){}})
  for(let i=0;i<10;i++)walk.update(.1)
  assert.ok(walk.pose.y>.7 && walk.pose.y<=.82)
  handlers.keyup({code:'KeyW'})
  assert.equal(walk.update(.1),false)
  walk.setBounds(null)
  walk.tour()
  handlers.pointerdown({button:0,pointerId:1,clientX:50,clientY:5,preventDefault(){}})
  walk.update(.1)
  assert.ok(walk.pose.y>stops[0].y+.15)
  handlers.pointerup({pointerId:1})
  assert.equal(walk.update(.1),false)
})
