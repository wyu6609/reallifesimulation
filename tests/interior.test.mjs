import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DoubleSide, Frustum, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, Raycaster, Vector3 } from 'three'
import groups from '../groups.json' with { type:'json' }
import { decodeInterior } from '../src/interior.js'
import { bedroomDoor, kitchenVisibleFromBedroom, livingStart } from '../floorPlan.js'
import { detailViews } from '../walk.js'

const geometry=decodeInterior(readFileSync(new URL('../home.bin.gz',import.meta.url)),groups)
const material=new MeshBasicMaterial({side:DoubleSide})
const bedroom=new Mesh(geometry[8],material), living=new Mesh(geometry[10],material)

// Inputs are floor-plan X, Y and height in metres. The renderer uses Y up.
function probe(mesh,[x,y,z],[dx,dy,dz],limit) {
  const ray=new Raycaster(new Vector3(x,z,-y),new Vector3(dx,dz,-dy),0,limit)
  return ray.intersectObject(mesh,false)[0]?.distance
}

test('The front door stays flat and evenly lit above and below the lever',()=>{
  const door=new Mesh(geometry[4],material)
  const baked=door.geometry.attributes.baked
  for(const x of [-.62,-.36,-.1]){
    const ray=new Raycaster(new Vector3(x,0,-.5),new Vector3(0,0,1),0,.5)
    const panel=probe(door,[x,.5,1.2],[0,-1,0],.5)
    for(const height of [.768,1.022]){
      ray.ray.origin.y=height
      const hit=ray.intersectObject(door,false)[0]
      assert.ok(Math.abs(hit.distance-panel)<.0002,'no raised strip')
      const {a,b,c}=hit.face
      const samples=[a,b,c].map(i=>baked.getX(i))
      assert.ok(Math.max(...samples)-Math.min(...samples)<.03,'no residual shadow band')
    }
  }
  assert.ok(probe(door,[-.05,.5,.91],[0,-1,0],.5)<.36,'lever remains in place')
})

test('The kitchen stays in view through the bedroom door, including beyond the standing desk',()=>{
  geometry[7].computeBoundingBox()
  const pose=detailViews.get('doorway')
  for(const aspect of [440/775,16/9]){
    const camera=new PerspectiveCamera(68+Math.max(0,1-aspect)*40,aspect,.028,78)
    const frustum=new Frustum(),clip=new Matrix4()
    function visible({x,y,yaw,pitch}){
      camera.position.set(x,1.575,-y)
      camera.rotation.set(pitch,-yaw,0,'YXZ')
      camera.updateMatrixWorld()
      frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      return kitchenVisibleFromBedroom(camera.position,frustum,geometry[7].boundingBox)
    }
    for(const y of [6.19,6.2,6.21,6.25,pose.y]){
      assert.ok(visible({...pose,y}), 'no cutoff at y='+y)
    }
    assert.ok(visible({...pose,x:.81,y:5.31}), 'crossing the jamb')
    assert.equal(visible({...pose,yaw:pose.yaw+Math.PI}),false,'turned away from the door')
    assert.equal(visible({...pose,x:1.16,y:7.7,yaw:-2.97}),false,'wall blocks the kitchen')
  }
})

test('The full-height kitchen wall ends flush with the granite and carries its baseboard to the corner',()=>{
  const wall=new Mesh(geometry[1],material), kitchen=new Mesh(geometry[7],material)
  const edge=probe(kitchen,[-1.14,5,.902],[0,-1,0],.45)
  assert.ok(Math.abs(5-edge-livingStart)<.0002)
  for(const height of [.14,.89,1.24,2.68]){
    const end=probe(wall,[-1.01,5,height],[0,-1,0],1)
    assert.ok(Math.abs(end-edge)<.0002)
  }
  const trim=probe(wall,[-1.01,5,.04],[0,-1,0],1)
  assert.ok(Math.abs(edge-trim-.012)<.0002)
})

test('The wall beyond the upper cabinets stays flush behind the green cat tree',()=>{
  const wall=new Mesh(geometry[1],material), kitchen=new Mesh(geometry[7],material)
  const back=probe(wall,[-2.67,5.6,2.3],[-1,0,0],.6)
  assert.ok(Math.abs(back-.44533)<.0002)
  for(const y of [4.70,4.75,4.78,5.015]){
    for(const height of [1.1,1.7,2.18,2.48,2.69]){
      const origin=[-2.67,y,height]
      assert.ok(Math.abs(probe(wall,origin,[-1,0,0],.6)-back)<.0002)
      assert.equal(probe(kitchen,origin,[-1,0,0],back-.0002),undefined)
    }
  }
})

test('The kitchen light runs across the kitchen and the ceiling has no baked shadow patches',()=>{
  const ceiling=new Mesh(geometry[3],material)
  const above=(x,y)=>probe(ceiling,[x,y,2.5],[0,0,1],.3)
  for(const sign of [-1,1]){
    assert.ok(Math.abs(above(-1.786+sign*.54,3.441)-.1345)<.001,'lit panel')
    assert.ok(Math.abs(above(-1.786,3.441+sign*.4)-.22)<.001,'bare plaster')
  }
  const {position,normal,baked,surface}=geometry[3].attributes
  let samples=0
  for(let i=0;i<position.count;i++){
    if(surface.getX(i)!==89 || normal.getY(i)>-.99 || Math.abs(position.getY(i)-2.72)>.0002) continue
    assert.ok(baked.getX(i)>=.4,'no dark marks left by repositioned lights or walls')
    samples++
  }
  assert.ok(samples>6000)
})

test('The wall above the living room desk is clear and evenly lit',()=>{
  const desk=geometry[11].attributes.position
  for(let i=0;i<desk.count;i++){
    const x=desk.getX(i), y=desk.getY(i), z=desk.getZ(i)
    if(x>.38 && x<.72 && z< -7.3 && z> -7.8) assert.ok(y<2,'no hoop or mounting hardware')
  }
  const wall=new Mesh(geometry[1],material)
  const ray=new Raycaster(new Vector3(),new Vector3(1,0,0),0,1)
  for(const z of [-7.33,-7.55,-7.77]){
    for(const height of [2.1,2.25,2.4]){
      ray.ray.origin.set(0,height,z)
      const hit=ray.intersectObject(wall,false)[0]
      assert.ok(Math.abs(hit.distance-.72)<.0002)
      const {a,b,c}=hit.face
      for(const i of [a,b,c]) assert.ok(wall.geometry.attributes.baked.getX(i)>.46,'no backboard shadow')
    }
  }
})

test('The tub basin runs to the tiled end with one narrow rim and a continuous apron',()=>{
  const bath=new Mesh(geometry[6],material)
  const top=(x,y)=>.55-probe(bath,[x,y,.55],[0,0,-1],.55)
  for(const y of [.39,.50,.61]){
    assert.ok(Math.abs(top(1.18,y)-.465)<.001,'rim at tile')
    assert.ok(top(1.31,y)<.31,'curved backrest replaces the ledge')
    assert.ok(Math.abs(top(1.49,y)-.136)<.002,'extended basin floor')
  }
  for(const x of [1.25,1.485,1.52,1.55,1.79]){
    assert.ok(Math.abs(top(x,.85)-.465)<.001,'continuous side rim')
    assert.ok(Math.abs(probe(bath,[x,.89,.25],[0,-1,0],.04)-.013)<.001,'flush apron')
  }
})

test('The cat cube has a recessed interior and a nap surface above it',()=>{
  for(const x of [2.4,2.5,2.6]){
    for(const height of [.1,.2,.3]){
      const depth=probe(bedroom,[x,7.7,height],[0,1,0],.55)
      assert.ok(depth>.35,'the entrance must reach the inner back wall')
    }
    const top=probe(bedroom,[x,8,.65],[0,0,-1],.3)
    assert.ok(top>.14 && top<.25,'the padded roof must span the entrance')
  }
})

test('The duvet drapes outside the mattress at the sides and foot',()=>{
  for(const y of [6.24,6.62,7.03,7.21,7.31]){
    for(const direction of [-1,1]){
      const x=3.45-direction*.9
      const side=probe(bedroom,[x,y,.53],[direction,0,0],.2)
      assert.ok(side>.07 && side<.16,'the sheet must cover the striped mattress edge')
    }
  }
  for(const x of [2.85,3.15,3.45,3.75,4.05]){
    const foot=probe(bedroom,[x,6,.54],[0,1,0],.14)
    assert.ok(foot>.025 && foot<.095,'the sheet must hang beyond the foot of the bed')
    const surface=probe(bedroom,[x,6.78,1],[0,0,-1],.5)
    assert.ok(surface>.21 && surface<.35,'the sheet must cover the mattress top')
  }
})

test('The living room tunnel has a lined passage through both ends',()=>{
  for(const x of [-1.62,-1.30,-.98]){
    const lining=probe(living,[x,6.465,.194],[0,0,1],.23)
    assert.ok(lining>.14 && lining<.21,'the tunnel must have a roof')
  }
  for(const [dy,dz] of [[0,0],[.11,0],[-.11,0],[0,.11],[0,-.11]]){
    assert.equal(probe(living,[-1.69,6.465+dy,.194+dz],[1,0,0],.77),undefined,
      'both tunnel mouths must stay open across the central passage')
  }
})

test('The black chair faces the bedroom doorway and its white twin faces the standing desk',()=>{
  function chair(mesh,cx,cy){
    const {position,baked}=mesh.geometry.attributes
    const points=[]
    for(let i=0;i<position.count;i++){
      const x=position.getX(i)-cx, y=-position.getZ(i)-cy, height=position.getY(i)
      if(Math.abs(x)>.31 || Math.abs(y)>.32 || height>1.26)continue
      points.push([x,y,height,baked.getX(i)])
    }
    return points
  }
  const cx=-1.92, cy=5.16483333
  const black=chair(living,cx,cy), white=chair(bedroom,1.87,7.697)
  assert.equal(chair(living,-1.205,5.16483333).length,0)
  assert.ok(black.length>1000)
  assert.equal(white.length,black.length)
  const doorX=(bedroomDoor.left+bedroomDoor.right)/2
  const doorY=(bedroomDoor.start+bedroomDoor.end)/2
  const swivel=Math.atan2(doorX-cx,cy-doorY)
  for(let i=0;i<black.length;i++){
    const [x,y,h]=black[i], [u,v,height]=white[i]
    // Only the seat and back swivel. The post, footrest and wheels stay put.
    const turns=h>.6 && Math.hypot(x,y)>.04
    const angle=-24*Math.PI/180-(turns?swivel:0)
    const c=Math.cos(angle), s=Math.sin(angle)
    assert.ok(Math.hypot(x*c-y*s-u,x*s+y*c-v)<2/6000)
    assert.equal(h,height)
  }
  const average=c=>c.reduce((sum,p)=>sum+p[3],0)/c.length
  assert.ok(average(white)>3*average(black))
})
