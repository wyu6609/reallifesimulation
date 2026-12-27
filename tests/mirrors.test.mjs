import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Vector3,PerspectiveCamera} from 'three'
import {mirrorFrustum} from '../mirrors.js'

test('Both mirrors project only the glass area, even from the side',()=>{
  const camera=new PerspectiveCamera()
  for(const [x,left,right,bottom,top] of [[.444,3.539,3.895,.499,1.945],[2.852,.95,2.09,1.015,2.065]]) {
    const box=new Box3(new Vector3(x,bottom,-right),new Vector3(x,top,-left))
    const eye=new Vector3(x-.62,1.575,-right-.2)
    assert.equal(mirrorFrustum(camera,box,eye),true)
    camera.updateMatrixWorld()
    for(const [point,sign] of [[box.min,-1],[box.max,1]]) {
      const p=point.clone().project(camera)
      assert.ok(Math.abs(p.x+sign)<1e-6 && Math.abs(p.y-sign)<1e-6)
      assert.ok(p.z< -1,'glass and its backing are clipped out')
    }
    eye.x=x+.1
    assert.equal(mirrorFrustum(camera,box,eye),false)
  }
})
