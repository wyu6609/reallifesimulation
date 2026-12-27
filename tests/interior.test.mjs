import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import groups from '../groups.json' with { type:'json' }
import { decodeInterior } from '../src/interior.js'
import { livingStart } from '../floorPlan.js'

const geometry=decodeInterior(readFileSync(new URL('../home.bin.gz',import.meta.url)),groups)
const material=new MeshBasicMaterial({side:DoubleSide})
const bedroom=new Mesh(geometry[8],material), living=new Mesh(geometry[10],material)

// Inputs are floor-plan X, Y and height in metres. The renderer uses Y up.
function probe(mesh,[x,y,z],[dx,dy,dz],limit) {
  const ray=new Raycaster(new Vector3(x,z,-y),new Vector3(dx,dz,-dy),0,limit)
  return ray.intersectObject(mesh,false)[0]?.distance
}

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

test('The counter chairs use the same geometry with two different finishes',()=>{
  const {position,baked}=living.geometry.attributes
  function chair(center){
    const points=[]
    for(let i=0;i<position.count;i++){
      const x=position.getX(i)-center, y=position.getY(i), z=position.getZ(i)
      if(Math.abs(x)>.31 || z< -5.48 || z> -4.85 || y>1.26) continue
      points.push([Math.round(x*6000) || 0,y,z,baked.getX(i)])
    }
    return points
  }
  const black=chair(-1.92), white=chair(-1.205)
  assert.ok(black.length>1000)
  assert.equal(white.length,black.length)
  for(let i=0;i<black.length;i++){
    assert.deepEqual(black[i].slice(0,3),white[i].slice(0,3))
  }
  const average=c=>c.reduce((sum,p)=>sum+p[3],0)/c.length
  assert.ok(average(white)>3*average(black))
})
