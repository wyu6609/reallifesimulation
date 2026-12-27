import test from 'node:test'
import assert from 'node:assert/strict'
import { createFrameMonitor } from '../adaptive.js'

test('Auto scales down on sustained slow frames, including intervals over 180 ms',()=>{
  const frames = createFrameMonitor()
  for (const ms of [228, 360, 200]) assert.equal(frames.sample(ms, 2), 2)
  assert.equal(frames.sample(281, 2), 1)
  frames.reset()
  for(let i=0; i<50; i++) assert.equal(frames.sample(450, 0), 0)
  frames.reset()
  for(let i=0; i<45; i++) frames.sample(36, 2)
  assert.equal(frames.sample(36, 2), 1)
})

test('Auto ignores idle gaps and isolated stalls, then recovers after sustained smooth frames',()=>{
  const frames = createFrameMonitor()
  for(const ms of [350, 680, 400, 0, 1200, 16, 17, 16, 16, 17]){
    assert.equal(frames.sample(ms, 1), 1)
  }
  frames.reset()
  for(let i=0; i<165; i++) assert.equal(frames.sample(16, 1), 1)
  for(let i=0; i<12; i++) frames.sample(16, 1)
  assert.equal(frames.sample(16, 1), 2)
  assert.equal(frames.sample(16, 3), 3)
})
