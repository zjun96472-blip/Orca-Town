// Exercise the real collision data and sight lines. No running server or mailbox.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {ground,radius} from '../web/ground.js'
import {places,closest} from '../web/atlas.js'
const bytes=readFileSync(new URL('../web/quay.bin',import.meta.url))
const data=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)
const s=12,w=52*s,h=32*s,origin={x:-.44,z:18.87}
const cell=(x,z)=>Math.round((z+9.5)*s)*w+Math.round((x+26)*s)
const coords=k=>({x:(k%w)/s-26,z:(k/w|0)/s-9.5})
assert.throws(()=>ground(data.slice(0,-4),{}),/Truncated/)
for(const xVan of [3.63,-9.25]){
  const van={x:xVan,z:20.26}
  const g=ground(data,van)
  assert(g.space(origin.x,origin.z)>2)
  assert.equal(g.space(van.x,van.z),0)
  const still={...origin}
  g.move(still,0,-39)
  assert(still.z>13.5&&still.z<14.5,'No tunnelling through fountain')
  g.move(still,0,51)
  assert(still.z>21&&still.z<22.13,'Stay behind the harbour rail')
  const front={x:0,z:4.69}
  let top=0
  for(let i=0;i<100;i++){
    g.move(front,0,-.05)
    const y=g.height(front.x,front.z)
    assert(y>=top&&y-top<.19,'Stairs')
    top=y
  }
  assert.equal(top,1.51)
  // Four-connected grid. Trace each shortest path back to the start, then
  // walk the exact path with the same substeps and wall slide as the game.
  const start=cell(origin.x,origin.z),q=[start],parent=new Int32Array(w*h).fill(-1)
  parent[start]=start
  for(let i=0;i<q.length;i++){
    for(const k of [q[i]+1,q[i]-1,q[i]+w,q[i]-w]){
      if(parent[k]!==-1)continue
      const {x,z}=coords(k)
      if(g.space(x,z)<radius+.005)continue
      q.push(k);parent[k]=q[i]
    }
  }
  assert(q.length/s/s>530,'Connected promenade')
  function visit(k){
    const route=[]
    for(;k!==start;k=parent[k]){assert(k>=0,'Unreachable point');route.push(coords(k))}
    const p={...origin}
    for(const {x,z} of route.reverse()){
      g.move(p,x-p.x,z-p.z)
      assert(Math.hypot(p.x-x,p.z-z)<.018,'Route blocked')
      assert(g.space(p.x,p.z)>=radius-.002,'Collision')
    }
    return p
  }
  visit(cell(-24,-6))
  visit(cell(23,-5))
  const stops=[...places,[van.x,van.z,3.19,'邮车']]
  const stamps=new Set(),unreachable=[]
  for(const station of stops){
    const [u,v,reach,label,,stamp]=station
    let best=-1,value=-1000
    for(const k of q){
      const {x,z}=coords(k),d=Math.hypot(x-u,z-v)
      if(d>reach-.04||d<.39)continue
      const score=Math.min(.94,g.space(x,z))-.24*Math.abs(d-reach*.72)
      if(score>value&&closest({x,z,yaw:Math.atan2(u-x,z-v)},stops)===station){
        best=k;value=score
      }
    }
    if(best<0){unreachable.push(label);continue}
    const p=visit(best)
    assert.equal(closest({...p,yaw:Math.atan2(u-p.x,p.z-v)},stops),station)
    if(stamp!==undefined)stamps.add(stamp)
  }
  assert.deepEqual(unreachable,[])
  assert.equal(stamps.size,7)
  console.log('PASS van at',xVan,stops.length,'interactions, 7 districts, both ends of north garden, sea rail, fountain, town hall stairs')
}
