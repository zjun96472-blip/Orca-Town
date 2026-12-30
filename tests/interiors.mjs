// No renderer, network, DOM or inbox. Read the actual compressed room meshes.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {GLTFLoader} from '../web/vendor/examples/jsm/loaders/GLTFLoader.js'
import {chapters,details} from '../web/chapters.js'
import {cues} from '../web/cues.js'
import {places,doors} from '../web/atlas.js'
import {radius,roomGround,roomPath} from '../web/ground.js'

const ids=['hall','college','bureau','atelier','relay','forge','studio']
assert.deepEqual(chapters.map(c=>c.id),ids)
assert.deepEqual([...doors].map(d=>d[5]),[0,1,2,3,4,5,6])
for(const [i,c] of chapters.entries()){
  assert.equal(places[i][5],i)
  const file=readFileSync(new URL('../web/rooms/'+c.id+'.glb',import.meta.url))
  const {scene}=await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'')
  const field=roomGround(scene,c.size)
  const [w,d]=c.size
  const spawn={x:0,z:d/2-1.27}
  assert(field.space(spawn.x,spawn.z)>radius)
  assert(field.space(-1.29,-.57)<.2)
  assert(field.space(c.prop[0],c.prop[2])<.23)
  const table=[...details[c.id],c.prop,[-1.29,1.67,-.57],[0,1,d/2]]
  let source={...spawn}
  for(const [x,,z,label] of table){
    // A resident, door or object must be reachable entirely on foot.
    const path=roomPath(field,c.size,source,{x,z},2.1)
    assert(path,c.id+' '+label+' unreachable')
    for(const p of path){
      field.move(source,p.x-source.x,p.z-source.z)
      assert(field.space(source.x,source.z)>=radius-.003)
      assert(Math.hypot(source.x-p.x,source.z-p.z)<.06,'path crosses an obstacle')
    }
    assert(Math.hypot(source.x-x,source.z-z)<2.16)
  }
  for(let side=0;side<72;side++){
    const pos={...spawn},angle=side*Math.PI/36
    field.move(pos,Math.sin(angle)*17,Math.cos(angle)*17)
    assert(Math.abs(pos.x)<w/2-radius&&Math.abs(pos.z)<d/2-radius,'indoors only')
    assert(field.space(pos.x,pos.z)>=radius-.003,'maintain clearance')
    assert(field.ceiling(pos.x,pos.z)>=0)
    for(let k=0;k<4;k++){
      const a=k*Math.PI/2
      const boom=field.boom(pos.x,pos.z,Math.sin(a),Math.cos(a),3.76)
      assert(field.space(pos.x+Math.sin(a)*boom,pos.z+Math.cos(a)*boom)>.12)
    }
  }
  const timings=cues[c.id]
  assert.equal(timings.length,5)
  assert.equal(c.lines.length,5)
  assert.equal(c.options.length,2)
  assert.equal(details[c.id].length,3)
  assert.equal(new Set(c.lines).size,5)
  for(let j=0;j<5;j++){
    const [start,length]=timings[j]
    assert(length>2&&length<8&&start>=0)
    assert(!j||start>timings[j-1][0]+timings[j-1][1]+.06,'independent voice cues')
  }
  console.log('PASS',c.name, 'door, host, four objects, walls, camera, five independent lines')
}
