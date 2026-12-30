// The same keyframes, in town space, as the final crane shot in the Blender film.
// No raster backplate: a player can move the camera through the volume.
import * as T from './vendor/build/three.module.min.js'
const mix=T.MathUtils.lerp,sat=x=>Math.max(0,Math.min(x,1))
const dec=new TextDecoder()
function read(data){
  const bytes=new DataView(data)
  if(dec.decode(new Uint8Array(data,0,4))!=='OTW2')throw Error('Unknown motion cache')
  const size=bytes.getUint32(4,true),file=JSON.parse(dec.decode(new Uint8Array(data,8,size)))
  let p=8+size
  const words=n=>{const a=new Int16Array(data,p,n);p+=n*2;return a}
  for(const s of file.shells){
    const start=p
    s.head=words(4*s.count*s.time.length)
    s.rocket=words(4*s.up.length)
    s.tints=Float32Array.from(words(s.count*3),v=>v/4096)
    if(p-start!==s.size)throw Error('Truncated motion data')
  }
  if(p!==data.byteLength||file.poses.length<2)throw Error('Motion cache size mismatch')
  return file
}
// Vertex RGB is in linear light. Constant minimum stroke width prevents trails
// from blinking in and out on small screens. The depth buffer hides occluded rays.
function stroke(scene,capacity){
  const geometry=new T.InstancedBufferGeometry()
  geometry.setIndex([0,1,2,2,1,3])
  geometry.setAttribute('position',new T.Float32BufferAttribute([0,-1,0,1,-1,0,0,1,0,1,1,0],3))
  const attribs=[]
  function attribute(key,n){
    const a=new T.InstancedBufferAttribute(new Float32Array(capacity*n),n)
    a.setUsage(T.DynamicDrawUsage);geometry.setAttribute(key,a);attribs.push(a)
    return a
  }
  const a=attribute('head',4),b=attribute('tail',4),c=attribute('flux',3)
  const viewport=new T.Vector2()
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    side:T.DoubleSide,forceSinglePass:true,toneMapped:false,uniforms:{viewport:{value:viewport}},
    vertexShader:`
      attribute vec4 head,tail;
      attribute vec3 flux;
      uniform vec2 viewport;
      varying vec2 q;
      varying vec3 energy;
      varying float point;
      void main(){
        vec4 A=projectionMatrix*viewMatrix*vec4(head.xyz,1.);
        vec4 B=projectionMatrix*viewMatrix*vec4(tail.xyz,1.);
        float u=position.x,y=position.y;
        vec4 clip=mix(A,B,u);
        float k=viewport.y*projectionMatrix[1][1]*.5/max(.001,clip.w);
        float px=k*head.w;
        point=float(tail.w<0.);
        vec2 axis=B.xy/max(.001,B.w)-A.xy/max(.001,A.w);
        vec2 dir=normalize(axis*viewport+vec2(.00001));
        vec2 shift;
        if(point>.5){
          q=vec2(2.*u-1.,y);
          shift=q*max(2.1,px);
          energy=flux*min(1.,px*.435+.239);
        }else{
          q=vec2(u,y);
          float radius=max(1.13,px);
          shift=vec2(-dir.y,dir.x)*y*radius+dir*(u-.5)*.43;
          energy=flux*mix(1.,tail.w,u)*min(1.,px*.919+.211);
        }
        clip.xy+=shift*clip.w*2./viewport;
        if(min(A.w,B.w)<=.06)clip=vec4(2.,2.,2.,1.);
        gl_Position=clip;
      }`,
    fragmentShader:`
      varying vec2 q;
      varying vec3 energy;
      varying float point;
      void main(){
        float d=dot(q,q);
        float core=point>.5 ? exp(-d*12.)+.082*exp(-d*4.) : exp(-q.y*q.y*3.9);
        gl_FragColor=vec4(energy*core,1.);
      }`})
  const mesh=new T.Mesh(geometry,material)
  mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=4;scene.add(mesh)
  let i=0
  return {
    reset(w,h){i=0;viewport.set(w,h);mesh.visible=false},
    mark(x,y,z,r,R,G,B,u=x,v=y,w=z,end=-1){
      a.setXYZW(i,x,y,z,r);b.setXYZW(i,u,v,w,end);c.setXYZ(i,R,G,B);i++
    },
    commit(){
      if(i>capacity)throw Error('Insufficient particle storage')
      geometry.instanceCount=i;mesh.visible=i>0
      for(const att of attribs){
        att.clearUpdateRanges();att.addUpdateRange(0,i*att.itemSize);att.needsUpdate=true
      }
      return i
    }
  }
}
// A camera-facing section of each light shaft. Endpoints and light
// strengths are sampled from the rig on the other side of the rooftops.
function spotlights(scene,cones){
  const g=new T.InstancedBufferGeometry()
  g.setIndex([0,1,2,2,1,3])
  g.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,-1,1,0,1,1,0],3))
  const base=new T.InstancedBufferAttribute(new Float32Array(cones.length*4),4)
  const aim=new T.InstancedBufferAttribute(new Float32Array(cones.length*4),4)
  g.setAttribute('base',base);g.setAttribute('aim',aim);g.instanceCount=cones.length
  cones.forEach(({origin,warm},i)=>base.setXYZW(i,...origin,Number(warm)))
  const shaft=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,
    side:T.DoubleSide,forceSinglePass:true,blending:T.AdditiveBlending,toneMapped:false,
    vertexShader:`
      attribute vec4 base,aim;
      varying vec2 section;
      varying vec3 tint;
      void main(){
        tint=mix(vec3(.298,.536,1.),vec3(.939,.776,.504),base.w)*aim.w;
        section=vec2(position.x*(.192+2.881*position.y),position.y);
        vec3 side=normalize(cross(aim.xyz-base.xyz,cameraPosition-base.xyz));
        vec3 w=mix(base.xyz,aim.xyz,position.y)+position.x*side*(.192+2.881*position.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
      }`,
    fragmentShader:`
      varying vec2 section;
      varying vec3 tint;
      void main(){
        float v=section.y,u=section.x/(.192+2.881*v);
        float beam=pow(max(0.,1.-u*u),3.287)*(.319+.657*exp(-2.613*v));
        gl_FragColor=vec4(tint*beam*(1.-smoothstep(.225,1.,v)),1.);
      }`}))
  shaft.frustumCulled=false;shaft.renderOrder=3;shaft.visible=false;scene.add(shaft)
  return (index,u,energy)=>{
    shaft.visible=energy>0
    if(!shaft.visible)return
    cones.forEach(({aim:path},j)=>{
      const a=path[index],b=path[index+1]
      aim.setXYZW(j,mix(a[0],b[0],u),mix(a[1],b[1],u),mix(a[2],b[2],u),energy*mix(a[3],b[3],u))
    })
    aim.needsUpdate=true
  }
}
function trace(s,t,j,p,launch=false){
  const time=launch?s.up:s.time,src=launch?s.rocket:s.head
  let b=1
  while(b<time.length-1&&time[b]<t)b++
  const u=sat((t-time[b-1])/(time[b]-time[b-1]))
  const stride=launch?4:4*s.count,offset=(b-1)*stride+4*j
  for(let m=0;m<3;m++){
    const i=offset+m
    p[m]=s.loc[m]+mix(src[i],src[i+stride],u)/1024
  }
  const i=offset+3
  return mix(src[i],src[i+stride],u)/8192
}
// Frames 523 through 792 of the film. Audio is entirely opt-in. Each playback
// owns its context, so leaving the scene also relinquishes the audio device.
const first=523,last=792
function concert(){
  let ctx=null,track=null,bus=null,buffer=null,origin=0
  function stop(){
    if(!ctx)return
    const ac=ctx,source=track,level=bus
    ctx=track=bus=null
    const close=()=>ac.close().catch(()=>{})
    if(!source||ac.state!=='running'){close();return}
    const t=ac.currentTime
    level.gain.cancelScheduledValues(t)
    level.gain.setValueAtTime(level.gain.value,t)
    level.gain.linearRampToValueAtTime(0,t+.045)
    source.onended=close
    source.stop(t+.05)
  }
  async function play(start,failed){
    stop()
    let ac=null
    try{
      ac=new AudioContext({latencyHint:'interactive'})
      ctx=ac
      await ac.resume()
      if(ctx!==ac)return
      if(!buffer){
        const r=await fetch('./salute.wav',{credentials:'omit',redirect:'error'})
        if(!r.ok)throw Error('No concert cue')
        const pcm=await r.arrayBuffer()
        if(ctx!==ac)return
        buffer=await ac.decodeAudioData(pcm)
        if(ctx!==ac)return
        if(Math.abs(buffer.duration-(last-first+1)/24)>.01||buffer.numberOfChannels!==2){
          buffer=null;throw Error('Wrong cue')
        }
      }
      const seconds=Math.max(0,(performance.now()-start)/1000)
      if(seconds>=buffer.duration){stop();return}
      const source=ac.createBufferSource(),level=ac.createGain()
      source.buffer=buffer
      source.connect(level);level.connect(ac.destination)
      const t=ac.currentTime
      level.gain.setValueAtTime(0,t)
      level.gain.linearRampToValueAtTime(.78,t+.045)
      origin=t-seconds
      source.start(t,seconds)
      track=source;bus=level
      source.onended=()=>{
        if(ctx===ac){ctx=track=bus=null;ac.close().catch(()=>{})}
      }
    }catch{
      if(ctx===ac){stop();failed?.()}
    }
  }
  function position(){
    return track&&ctx?.state==='running' ? first+24*(ctx.currentTime-origin) : 0
  }
  return {play,stop,position}
}
export async function salute(scene,canvas,reduced,uniforms){
  const response=await fetch('./salute.bin',{credentials:'same-origin',redirect:'error'})
  if(!response.ok)throw Error('Motion cache unavailable')
  const {poses,shells,lamps:bulbs,cones}=read(await response.arrayBuffer())
  const shine=spotlights(scene,cones)
  const spokes=shells.reduce((n,s)=>n+s.count,0)
  const draw=stroke(scene,spokes*19+shells.length*19+bulbs.length)
  const {mark}=draw,p=[0,0,0],q=[0,0,0]
  const lamps=uniforms.sources.value,tints=uniforms.flashes.value
  let frame=0,on=false,particles=0,level=0,previous=-1,flash=0
  const music=concert()
  let withSound=false,failed=null,began=0
  function audio(enabled,onFailure){
    withSound=enabled;failed=onFailure
    if(!enabled)music.stop()
    else if(on&&!reduced.matches)music.play(began,failed)
  }
  function pose(){
    const u=Math.max(0,Math.min(poses.length-1,(frame-poses[0][0])/3))
    const i=Math.min(Math.floor(u),poses.length-2)
    const a=poses[i],b=poses[i+1],v=j=>mix(a[j],b[j],u-i)
    return [[v(1),v(2),v(3)],[v(4),v(5),v(6)],v(7),16,0]
  }
  // In the street, turn the display toward the player's initial heading.
  // Keep the lamps and the searchlight rigs on their actual rooftops.
  let origin=null
  function street(v){
    if(!origin)return
    const {x,z,c,s}=origin
    const across=v[0]*.84,aft=v[2]
    v[0]=x+c*across-s*aft
    v[1]+=11.8
    v[2]=z+s*across+c*aft
  }
  function samplePoint(shell,t,i,v,launch){
    const size=trace(shell,t,i,v,launch)
    if(origin)street(v)
    return size
  }
  function paint(){
    draw.reset(canvas.width,canvas.height)
    for(const t of tints)t.set(0,0,0)
    const sample=Math.max(0,Math.min(poses.length-1,(frame-poses[0][0])/3))
    const index=Math.min(Math.floor(sample),poses.length-2)
    const energy=uniforms.gala.value*sat((792-frame)/12)
    shine(index,sample-index,energy*1.06)
    for(const [x,y,z,size,ice] of bulbs){
      mark(x,y,z,size*3.98,energy*11.4,energy*(ice?8.1:4.56),energy*(ice?4.1:.78))
    }
    let active=0
    flash=0
    for(const s of shells){
      const age=frame-s.time[0],life=s.time.at(-1)-s.time[0]
      if(frame<s.up[0]||age>=life)continue
      if(frame<=s.up.at(-1)){
        const r=samplePoint(s,frame,0,p,true)
        if(r>0)mark(...p,r*3.94,23,19,6)
        for(let k=1;k<=12;k++){
          const t=frame-k*.69
          if(t<s.up[0])break
          const heat=6.8*(1-k/13)**1.7
          samplePoint(s,t,0,q,true)
          mark(...p,.084,heat,heat*.456,heat*.047,...q,.776)
          p[0]=q[0];p[1]=q[1];p[2]=q[2]
        }
      }
      if(age<0)continue
      const burn=Math.exp(-age*.212),fade=sat((life-age)/17)
      const strength=fade*(.736+.41*sat(1-age/16)+1.39*burn)
      const center=s.loc.slice();street(center)
      const [x,y,z]=center,[r,g,b]=s.color
      if(active<lamps.length){
        const j=active++,m=strength*(.44+burn*.79)*s.r/8
        lamps[j].set(x,y,z);tints[j].set(r*m,g*m,b*m)
      }
      flash+=burn*s.r/16
      if(age<21){
        mark(x,y,z,s.r*(.32+age*.05),r*.29*burn,g*.29*burn,b*.29*burn)
        if(age<7)mark(x,y,z,2.12*burn,21*burn,16*burn,7.2*burn)
      }
      // Integrate a short tapered ribbon backwards along each animated path.
      for(let j=0;j<s.count;j++){
        const size=samplePoint(s,frame,j,p)
        if(size<.0001)continue
        const bright=strength*sat(size*23)
        const R=s.tints[j*3],G=s.tints[j*3+1],B=s.tints[j*3+2]
        const seed=(j*2.39996323+s.id*3.971)
        const lag=(s.willow?17.7:9.69)*(1+.231*Math.sin(seed))
        const L=bright*(8.2+2.9*Math.sin(seed+age*.437))
        mark(...p,size*4.13,L*(.324+R),L*(.29+G),L*(.211+B))
        for(let k=1;k<=11;k++){
          const gap=k*lag/11,t=frame-gap
          samplePoint(s,t,j,q)
          const d=(k-1)/11,e=1-d,heat=bright*6.81*e**1.62
          const width=size*(1.548-.89*d)
          mark(...p,width,heat*mix(R,s.ember[0],d),heat*mix(G,s.ember[1],d),heat*mix(B,s.ember[2],d),
               ...q,((11-k)/(12-k))**1.62)
          p[0]=q[0];p[1]=q[1];p[2]=q[2]
          if(t<=s.time[0])break
        }
        // Small falling embers. Each one stays at its release coordinate, then
        // drifts downwind with gravity. Flicker is deterministic on replay.
        for(let k=1;k<=6;k++){
          const birth=(k-.53+.388*Math.sin(seed+3.74*k))*life/7
          const dt=(age-birth)/24
          if(dt<0||dt>1.12)continue
          const light=bright*3.41*(1-dt/1.12)*sat(dt*9)*(.57+.46*Math.sin(seed+dt*16.9+k*3.1))**2
          if(light<.067)continue
          samplePoint(s,s.time[0]+birth,j,q)
          mark(q[0]-.417*dt,q[1]-.965*dt*dt,q[2],.122,light*R,light*G,light*B)
        }
      }
    }
    particles=draw.commit();previous=frame
  }
  function start(from=null){
    origin=from?{x:from.x,z:from.z,c:Math.cos(from.yaw),s:Math.sin(from.yaw)}:null
    on=true;frame=reduced.matches?741:first;previous=-1
    began=performance.now()
    if(withSound&&!reduced.matches)music.play(began,failed)
  }
  function stop(){
    music.stop()
    origin=null;on=false;previous=-1;frame=0;flash=particles=0;shine(0,0,0)
    draw.reset(canvas.width,canvas.height)
    for(const t of tints)t.set(0,0,0)
  }
  function tick(dt){
    const delta=dt*1.16
    level=reduced.matches?Number(on):sat(level+(on?delta:-delta))
    uniforms.gala.value=level*level*(3-2*level)
    if(!on)return false
    // Use elapsed time here, independent of the capped scene-physics step.
    // A slow frame or a camera gesture must not put sound ahead of the shells.
    if(reduced.matches){
      frame=741;music.stop()
      began=performance.now()-(741-first)*1000/24
    }else{
      frame=first+(performance.now()-began)*.024
      if(frame>=last+1)return true
    }
    if(frame!==previous||draw.width!==canvas.width||draw.height!==canvas.height){
      paint();draw.width=canvas.width;draw.height=canvas.height
    }
    return false
  }
  return {pose,tick,start,stop,audio,get active(){return on},get flash(){return flash},
    metrics(){return {bulbs:bulbs.length,beams:cones.length,celebrating:on,showFrame:frame,scoreFrame:music.position(),spokes,particles,gala:uniforms.gala.value}}}
}
