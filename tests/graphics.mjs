// Exercise settings and resource limits independently of any display or GPU.
import assert from 'node:assert/strict'
import {qualityPolicy,preferences,bufferSize} from '../web/graphics.js'

const initial=preferences()
assert.deepEqual(preferences({mode:'__proto__',limit:120,scale:77,idle:'no',shadows:null}),initial)
const updates=[]
const p=qualityPolicy(q=>updates.push(q.mode))
p.edit(initial)
const sample=(fps,active=true,n=1)=>{for(let i=0;i<n;i++)p.sample(fps,active)}
sample(6,false,30);assert.equal(p.current().mode,'balanced')
sample(11,true,2);assert.equal(p.current().mode,'eco')
sample(11,true,5);assert.equal(p.current().mode,'lean')
sample(30,true,15);assert.equal(p.current().mode,'eco')
sample(30,true,18);assert.equal(p.current().mode,'balanced')
assert.deepEqual(updates,['balanced','eco','lean','eco','balanced'])
p.edit(preferences({mode:'cinema'}))
sample(8,true,20)
const q=p.current()
assert.equal(q.cap,24)
assert.equal(q.mode,'cinema')
for(const walk of [false,true]){
  for(const dpr of [1,1.5,2,3]){
    for(const [w,h] of [[1280,720],[1920,1080],[3840,2160],[5120,2880]]){
      assert.deepEqual(bufferSize(q,w,h,walk,dpr,8192),[3840,2160])
      assert.deepEqual(bufferSize(q,h,w,walk,dpr,8192),[2160,3840])
      assert.deepEqual(bufferSize(q,w,h,walk,dpr,2048),[2048,1152])
      assert.deepEqual(bufferSize({...q,scale:.5},w,h,walk,dpr,8192),[1920,1080])
    }
    for(const [w,h] of [[3440,1440],[1680,1050],[390,844],[1597,1597]]){
      const [x,y]=bufferSize(q,w,h,walk,dpr,8192)
      assert(x*y<=9216000&&x<=3840&&y<=3840)
      assert(Math.abs(x*h-y*w)<Math.max(w,h))
    }
  }
}
const l=qualityPolicy(()=>{},true)
l.edit(preferences({mode:'cinema',shadows:false}))
assert.equal(l.current().mode,'eco')
assert.equal(l.current().shadow,0)
console.log('PASS automatic downshift, recovery, 4K at 16:9, aspect ratios, DPR, limits and device fallback')
