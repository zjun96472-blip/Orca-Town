import * as T from './vendor/build/three.module.min.js'
import {GLTFLoader} from './vendor/examples/jsm/loaders/GLTFLoader.js'
import {roomGround} from './ground.js'
import {details} from './chapters.js'
import {surfaceFields} from './surfaces.js'

const {clamp,lerp,damp}=T.MathUtils
const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
const v=(...args)=>new T.Vector3(...args)
const shots={
  // Window light, bounce, opening camera, then two ends of the detail move.
  hall:    [0xffdbab,0xffac45,[.58,2.32],[.35,1.82,1.26],[1.15,1.77,.86],48],
  college: [0xffe2b7,0x84d9ff,[-.66,1.45],[3.13,1.92,1.28],[2.58,2.22,1.15],43],
  bureau:  [0xffdda6,0xffac5c,[.39,1.54],[.91,2.22,.92],[1.62,1.81,.74],43],
  atelier: [0xffe2c0,0xffbc6d,[-.26,2.35],[2.53,2.35,1.14],[1.76,1.93,.96],46],
  relay:   [0xffe3c2,0x6ccfff,[.77,1.57],[.58,1.48,1.36],[1.86,1.79,1.23],42],
  forge:   [0xffd29c,0xff822a,[-.59,1.67],[2.77,1.64,1.38],[2.09,1.96,1.05],46],
  studio:  [0xffdfc1,0x8decc4,[.17,2.12],[.49,1.64,1.45],[1.21,1.83,1.26],44]
}

function dispose(root){
  const objects=new Set()
  root.traverse(o=>{
    if(o.geometry)objects.add(o.geometry)
    if(o.material)objects.add(o.material)
    if(o.shadow)objects.add(o.shadow)
  })
  objects.forEach(o=>o.dispose())
  root.clear()
}

// These packed meshes contain walls and furniture in the same primitive.
// Cast tabletop, cabinet and chair shadows without putting the ceiling or
// the outer walls between the sun and the room. Split only the indices,
// so the furniture draws once, retains all normals and shares the GLB buffers.
function furnishings(interior,[width,depth,height]){
  const casters=new Set()
  const splits=[]
  interior.traverse(o=>{
    if(!o.isMesh||o.material.transparent)return
    const {index,attributes:{position:p}}=o.geometry,e=o.matrixWorld.elements
    const keep=new Uint8Array(p.count),faces=[],walls=[]
    for(let j=0;j<p.count;j++){
      const x=p.getX(j),y=p.getY(j),z=p.getZ(j)
      const h=e[1]*x+e[5]*y+e[9]*z+e[13]
      const u=e[0]*x+e[4]*y+e[8]*z+e[12],w=e[2]*x+e[6]*y+e[10]*z+e[14]
      keep[j]=h>.035&&h<height-1.13&&Math.abs(u)<width/2-.31&&Math.abs(w)<depth/2-.33
    }
    for(let j=0,n=index?index.count:p.count;j<n;j+=3){
      const a=index?index.getX(j):j,b=index?index.getX(j+1):j+1,c=index?index.getX(j+2):j+2
      if(keep[a]&&keep[b]&&keep[c])faces.push(a,b,c)
      else walls.push(a,b,c)
    }
    if(!faces.length)return
    if(!walls.length){casters.add(o);return}
    const mesh=o.clone(false)
    const geometry=mesh.geometry=new T.BufferGeometry()
    for(const [key,value] of Object.entries(o.geometry.attributes))geometry.setAttribute(key,value)
    geometry.setIndex(faces)
    o.geometry.setIndex(walls)
    casters.add(mesh)
    splits.push([o.parent,mesh])
  })
  for(const [parent,mesh] of splits)parent.add(mesh)
  return casters
}

export async function interior(chapter,{renderer,environment,contact,camera,reduced,signal,dusk}){
  const {id,size,prop}=chapter
  const response=await fetch('./rooms/'+id+'.glb',{signal,credentials:'omit',redirect:'error'})
  if(!response.ok)throw Error('Missing interior')
  const gltf=await new GLTFLoader().parseAsync(await response.arrayBuffer(),'')
  const root=gltf.scene
  const world=new T.Scene()
  world.add(root)
  try{
    signal.throwIfAborted()
    const [wall,host,head,eyes,mouth,arm,far,mechanism,accent,token,reply]=
      ['Interior','Host','Head','Eyes','Mouth','Gesture','FarArm','Motion','Accent','Token','Response'].map(name=>{
        const node=root.getObjectByName(name)
        if(!node)throw Error('Missing interior joint '+name)
        return node
      })
    const field=roomGround(root,size)
    if(field.space(0,size[1]*.5-1.27)<.36)throw Error('Blocked entry')
    const props=furnishings(wall,size)
    head.attach(eyes);head.attach(mouth)
    host.attach(head);host.attach(arm);host.attach(far)
    if(id==='forge'||id==='atelier')mechanism.attach(token)
    if(['college','bureau','atelier'].includes(id))mechanism.attach(reply)
    const horizon=new Set(),panes=new Set(),lamps=new Set()
    const skiffs=['SailPort','SailStarboard'].flatMap(label=>{
      const sail=root.getObjectByName(label)
      return sail?[{sail,rest:sail.position.clone()}]:[]
    })
    let triangles=0
    root.traverse(mesh=>{
      if(!mesh.isMesh)return
      triangles+=(mesh.geometry.index?.count??mesh.geometry.attributes.position.count)/3
      mesh.receiveShadow=!mesh.material.transparent
      mesh.castShadow=(mesh.parent!==wall||props.has(mesh))&&!mesh.material.transparent
      const m=mesh.material,finish=m.userData.finish
      if(finish==='Painted sky')horizon.add(m)
      if(finish==='Village window')panes.add(m)
      if(finish==='Honey flame')lamps.add(m)
      if(finish==='Glass'){m.depthWrite=false;m.opacity=.175;m.forceSinglePass=true}
      if(finish==='Alloy')m.envMapIntensity=1.34
      if(m.userData.glow)m.emissiveIntensity=clamp(m.userData.glow,.24,3.3)
    })
    const shaft=['college','relay'].includes(id)?.78:1.86
    const room={dims:new T.Vector4(size[0]/2,size[1]/2,size[2],+['hall','relay','forge'].includes(id)),
      slope:v(.177,.564,shaft),twilight:{value:0}}
    world.userData.room=room
    surfaceFields().apply(root,room)
    world.environment=environment
    world.environmentIntensity=.337
    world.background=new T.Color(0x86c6d4)
    const [warm,bounce]=shots[id]
    const cool=id==='relay'||id==='college'
    const sky=new T.HemisphereLight(cool?0xabcffa:0xfff6eb,0xffd6ac,environment?.776:1.73)
    const sunlight=new T.DirectionalLight(warm,3.05)
    sunlight.position.set(-7.9,6.21,3.86)
    sunlight.target.position.set(.17,.92,-.81)
    const shade=sunlight.shadow
    Object.assign(shade.camera,{near:.5,far:24,left:-7,right:7,bottom:-6.4,top:6.4})
    shade.camera.updateProjectionMatrix()
    shade.normalBias=.01;shade.bias=-.00022
    const rim=new T.DirectionalLight(cool?0x75c8fc:0xb4dcff,1.52)
    rim.position.set(3.74,2.71,-4.13)
    const practical=new T.PointLight(bounce,8.8,6.3,1.68)
    practical.position.set(prop[0]-.58,2.95,prop[2]+.43)
    const wallWash=new T.PointLight(bounce,6.2,5.9,1.7)
    wallWash.position.set(-.33,3.24,-size[1]/2+1.5)
    const fill=new T.PointLight(0xffebd5,cool?4.51:2.64,4.06,1.62)
    fill.position.set(-.61,1.98,1.41)
    world.add(sky,sunlight,sunlight.target,rim,practical,wallWash,fill)
    contact(world,-1.29,-.57,1.98,1.53,.54,.041)
    contact(world,-1.29,-.57,1.18,.79,.61,.042)
    contact(world,prop[0],prop[2],4.27,2.81,.53,.038)
    for(const side of [-1,1])contact(world,side*(size[0]/2-1.37),-size[1]/2+.67,3.68,2.68,.59,.042)
    const dust=sunlitDust(world,room,renderer)
    let mapSize=-1,updateShadow=0,reflection=null,high=false
    const lightColor=new T.Color(warm),moon=new T.Color(0x7498f6)
    const skyDay=sky.color.clone(),skyNight=new T.Color(0x809bda)
    const rimDay=rim.color.clone(),rimNight=new T.Color(0x699bff)
    const mist=new T.Color(0xb7e4f7),violet=new T.Color(0x414885)
    const white=new T.Color(0xffffff),deepBlue=new T.Color(0x161951)
    const bulb=fill.color.clone(),gold=new T.Color(0xffcd8c)
    function evening(k){
      room.twilight.value=k
      room.slope.z=shaft*lerp(1,.47,k)
      sunlight.color.lerpColors(lightColor,moon,k)
      sunlight.intensity=lerp(3.05,1.04,k)
      world.environmentIntensity=(reflection?.68:.337)*lerp(1,.43,k)
      sky.color.lerpColors(skyDay,skyNight,k)
      sky.intensity=(environment?.776:1.73)*lerp(1,.63,k)
      rim.color.lerpColors(rimDay,rimNight,k)
      rim.intensity=lerp(1.52,1.77,k)
      fill.color.lerpColors(bulb,gold,k)
      fill.intensity=(cool?4.51:2.64)+k*2.57
      for(const m of horizon){
        m.emissive.lerpColors(mist,violet,k)
        m.color.lerpColors(white,deepBlue,k)
      }
      for(const m of panes)m.emissiveIntensity=lerp(.16,4.81,k)
      for(const m of lamps)m.emissiveIntensity=lerp(3.3,5.4,k)
    }
    evening(dusk())
    function quality(q){
      high=q.mode==='cinema'||q.mode==='original'
      dust.visible=high&&!reduced.matches
      const size=Math.min(q.shadow,renderer.capabilities.maxTextureSize)
      if(size!==mapSize){
        shade.map?.dispose();shade.map=null
        mapSize=size
        if(size)shade.mapSize.set(size,size)
        sunlight.castShadow=Boolean(size)
        if(size)renderer.shadowMap.needsUpdate=true
      }
      if(high&&!reflection&&environment){
        reflection=roomReflection(world,renderer)
        world.environment=reflection.texture
      }else if(!high&&reflection){
        world.environment=environment
        reflection.dispose();reflection=null
      }
      evening(dusk())
    }
    const director=cinematography(chapter,camera)
    const animate=performanceRig(id,{host,head,eyes,mouth,arm,far,mechanism,accent,token,reply})
    const explore=exploration(root,world,chapter,camera)
    let t=0,pulse=0,answer=-1,marked=false,elapsed=10,restored=false
    function react(value,found=false,recall=false){
      answer=value
      if(found)marked=true
      restored=recall
      elapsed=recall?10:0
    }
    function frame(dt,story,level,effectTime){
      t+=dt
      const still=reduced.matches
      const k=dusk()
      if(k!==room.twilight.value)evening(k)
      skiffs.forEach(({sail,rest},i)=>{
        const u=still?0:t
        sail.position.y=rest.y+.015*Math.sin(u*1.94+i)
        sail.position.z=rest.z+.154*Math.sin(u*.214+i)
        sail.rotation.z=.023*Math.sin(u*1.68+i)
      })
      dust.visible=high&&!still
      if(dust.visible)dust.update(t)
      const focus=story?director(story,still):3.7
      elapsed=effectTime??(elapsed+dt)
      pulse=still?0:Math.max(0,1-elapsed*.42)
      animate(t,dt,story,camera.position,level,still,answer,pulse,marked,elapsed,restored)
      restored=false
      practical.intensity=6.23+k*2.47+(marked?1.8:0)+pulse*5.6
      wallWash.intensity=5.84+k*2.74+(answer===1?1.86:0)+pulse*4.1
      if(mapSize>0&&t>=updateShadow){
        renderer.shadowMap.needsUpdate=true
        updateShadow=t+1/(still?4:story?15:9)
      }
      return focus
    }
    return {world,field,chapter,frame,quality,react,explore,dispose(){reflection?.dispose();dispose(world)},
      get stats(){return {triangles,shadow:mapSize,twilight:room.twilight.value,skiffs:skiffs.length,mechanism:mechanism.rotation.toArray().slice(0,3),
        response:[reply.rotation.z,reply.scale.y,reply.position.y],elapsed,
        expression:mouth.scale.y,eyes:eyes.scale.y,heading:head.rotation.y,highlight:pulse,keepsake:token.visible}}}
  }catch(e){dispose(world);throw e}
}

// Keep heads and props above the caption safe area. In portrait, open on the
// host and cut to the object instead of trying to squeeze both into frame.
function cinematography(chapter,camera){
  const {prop,size,id}=chapter
  const [,,start,first,last,angle]=shots[id]
  const eye=v(),target=v(),a=v(...first),b=v(...last)
  return function frame({line,progress},still){
    const compact=camera.aspect<.96
    const p=still?.54:ease(progress),arc=Math.sin(p*Math.PI)
    const ratio=clamp(1.45/camera.aspect,1,2.06)
    let fov
    if(line===0){
      eye.set(lerp(start[0],-.12,p),lerp(start[1],1.67,p),size[1]/2-.66-p*.66)
      target.set(compact?-1.06:-.052,compact?1.28:1.46,-1.28)
      fov=compact?58:lerp(53,49,p)*Math.min(ratio,1.24)
    }else if(line===1||line>=3&&progress>.61){
      eye.lerpVectors(a,b,p)
      if(line>=3){
        // Cut back to the object when the resident's answer takes effect.
        if(id==='college'&&line===4)eye.set(.9,2.78,.84)
        if(id==='studio'||id==='hall')eye.y-=.18
      }
      eye.y+=.072*arc
      target.set(prop[0],prop[1]-.09,prop[2])
      if(id==='college')target.y+=.27
      if(id==='bureau'){target.x+=.19;target.y-=.06}
      if(id==='forge')target.y-=.08
      if(id==='atelier')target.y-=.12
      if(id==='studio')target.y-=.025
      if(line>=3&&id==='studio')target.y-=.32
      if(line>=3&&id==='hall')target.y-=.15
      if(line===4&&id==='college')target.set(0,2.86,-3.28)
      fov=angle-.8*p
      if(compact){
        const backing=Math.max(1,Math.min(1.51,.86/camera.aspect))
        eye.sub(target).multiplyScalar(backing).add(target)
        fov+=id==='college'?26:19
      }else fov+=Math.max(0,1.36-camera.aspect)*15
    }else if(line===2){
      const side=id==='atelier'||id==='forge'||id==='bureau'?-1:1
      eye.set(-1.12+side*lerp(.43,.19,p),lerp(1.72,1.678,p),lerp(1.65,1.29,p))
      target.set(compact?-1.27:-1.215,compact?1.43:1.604,-.547)
      fov=compact?65:45.5
    }else if(line===3){
      eye.set(lerp(-.42,-.83,p),1.68+arc*.046,lerp(1.47,1.94,p))
      target.set(compact?-1.24:-.96,compact?1.37:1.49,-.67)
      fov=compact?56:42
    }else{
      eye.set(lerp(-1.69,-1.24,p),lerp(1.54,1.69,p),lerp(1.8,2.16,p))
      target.set(compact?-1.24:-.87,compact?1.38:1.48,-.61)
      fov=compact?56:40.5
    }
    camera.position.copy(eye)
    camera.lookAt(target)
    camera.fov=clamp(fov,32,86)
    camera.updateProjectionMatrix()
    return eye.distanceTo(target)
  }
}

function performanceRig(id,{host,head,eyes,mouth,arm,far,mechanism:m,accent:a,token,reply}){
  const {sin,cos,atan2,PI}=Math
  const tempos={hall:1.23,college:1.64,bureau:.94,atelier:1.12,relay:.86,forge:1.52,studio:1.77}
  let tilt=0,gaze=.22,spin=0,say=0,travel=0,reveal=0
  const tempo=tempos[id],move=m.position.clone()
  const rest=reply.position.clone(),height=reply.scale.y
  const blink=(time,period)=>1-.92*ease(1-Math.abs(time%period-.128)/.112)
  return (t,dt,story,eye,level,still,answer,pulse,marked,elapsed,restored)=>{
    const s=still?0:t,beat=story?.line,listen=story?.choosing
    const emphasis=story&&!listen?Math.sin(PI*story.progress):0
    const gesture=beat===1?.93:beat===0?.44:beat===3?.79:beat===4?.25:0
    const view=atan2(eye.x-host.position.x,eye.z-host.position.z)
    const aim=beat===1?1.33:!story&&Math.abs(view)>2.2?.28:clamp(view,-1.29,1.45)
    gaze=still?aim:damp(gaze,aim,6.6,dt)
    const body=lerp(.22,gaze,.46)
    host.rotation.y=body
    head.rotation.y=gaze-body+(still?0:.036*sin(s*tempo))
    const want=atan2(head.position.y-eye.y,Math.max(.7,Math.hypot(eye.x-host.position.x,eye.z-host.position.z)))
    say=still?0:damp(say,level,35,dt)
    head.rotation.x=clamp(want,-.31,.26)+(still?0:.023*cos(s*2.9)+.064*say*sin(s*5.7))
    const ask=beat===2?.073:beat===3?-.08:beat===4?.09:0
    tilt=damp(tilt,ask,7,dt)
    head.rotation.z=tilt+(still?0:.021*sin(s*2.12))
    head.position.y=1.711+(still?0:.009*sin(s*tempo*1.49))
    eyes.scale.y=still?1:blink(s+.19*tempo,3.47+.49*tempo)
    mouth.scale.y=.55+say*1.28
    mouth.scale.x=(listen?.89:1)-say*.19
    arm.rotation.z=damp(arm.rotation.z,-.34+gesture*(.64+emphasis*.45)+(still?0:.083*sin(s*1.77)),5,dt)
    arm.rotation.x=damp(arm.rotation.x,story?-.11-.22*say-.14*emphasis:.68+.11*sin(s*tempo),5,dt)
    arm.rotation.y=.09+.12*emphasis
    far.rotation.x=-.046-(still?0:.057*sin(s*tempo))-.15*emphasis
    far.rotation.z=-(.077+.14*gesture)
    const engage=marked||answer!==-1
    const select=answer===0?1:0
    travel=still||restored?select:damp(travel,select,2.4,dt)
    const open=engage&&(!story||beat>=3||marked)?1:0
    const tap=(at,width=.126)=>still?0:ease(1-Math.abs(at-elapsed)/width)
    // The printer starts feeding after the key strike. The fourth peak
    // appears only when the remote station answers the three taps.
    const delay=story?0:id==='relay'?2.52:id==='studio'?.76:0
    const showing=elapsed<delay&&!still?0:open
    reveal=still||restored?showing:damp(reveal,showing,3.35,dt)
    token.visible=reveal>.015
    switch(id){
      case 'hall':
        token.position.y=1.154+.174*reveal+.074*pulse
        token.rotation.z=.052+.113*pulse
        m.rotation.z=(1-travel)*7*PI/30-.135*tap(.15,.2)-.087*tap(.6,.22)
        reply.rotation.z=m.rotation.z/12
        a.rotation.z=.272*sin(s*2.94)
        break
      case 'college':
        token.position.y=3.68-.74*reveal+.043*sin(s)
        token.position.z=-2.27+.36*sin(s*.39)
        token.rotation.z=.08*sin(s*.87)
        m.rotation.order='YXZ'
        m.rotation.y=1.34+.071*sin(s*.59)+.2*pulse
        m.rotation.x=-.215+travel*.19-(answer===1?.213:0)-.023*sin(s*.91)
        spin+=still?0:dt*(.012+.19*pulse+(answer===1?.034:0))
        a.rotation.z=spin
        reply.rotation.z=3.26*(1-pulse)
        break
      case 'bureau':
        token.position.set(1.102-.043*reveal,1.088+.698*reveal,-.716+.161*reveal)
        token.rotation.x=-(1-reveal)*PI/2
        m.rotation.y=-.25+.17*sin(s*1.34)-.22*travel+.52*pulse
        m.position.y=move.y+.003*sin(s*2.39)
        reply.scale.y=height*((answer===1||marked)&&(!story||beat>=3)?blink(s+.73,3.08):.112)
        a.rotation.z=-.329+.073*sin(s*1.66)+.44*pulse
        break
      case 'atelier':
        spin+=still?0:dt*(engage?.075:.14)
        m.rotation.y=.42*sin(spin)+(answer===1?.42:-.41)*reveal+.39*pulse
        token.rotation.y=-1.06*reveal
        reply.rotation.y=sin(s*1.08)*.324+travel*PI+.57*pulse
        a.position.set(1.54*sin(s*.66),2.44+.22*sin(s*1.32),-2.4+.44*cos(s*.66))
        a.rotation.z=.17*sin(s*.66);a.rotation.y=-.44*cos(s*.66)
        break
      case 'relay':
        reply.rotation.z=-.184*(tap(.175)+tap(.6)+tap(1.025))
        token.scale.y=(.62+.35*cos(s*3.98)+tap(2.65,.29)*.84)*Math.max(.001,reveal)
        spin+=still?0:dt*(.77+2.31*pulse)
        m.position.x=move.x+.713*sin(spin*2.98)
        a.rotation.z=-spin
        break
      case 'forge':
        token.position.y=.674+.095*(1-reveal)
        token.position.z=.34*(1-reveal)
        spin+=still?0:dt*(.28+2.34*pulse+(engage?.55:0))
        m.rotation.z=spin;a.rotation.z=-spin*.52
        reply.rotation.z=spin*.52*26/17
        break
      case 'studio':
        reply.position.y=rest.y-.028*tap(.2,.16)
        token.scale.y=Math.max(.001,reveal)
        m.scale.y=still?1:blink(s+.08,2.91)
        m.position.x=move.x+.066*sin(s*1.92)
        a.position.x=2.41*sin(s*.87)
        break
    }
  }
}

// Ordinary ray picking is performed only on a click. The walking HUD
// projects five fixed anchors and never raycasts all the meshes per frame.
function exploration(root,world,c,camera){
  const ray=new T.Raycaster(),point=new T.Vector2()
  const spots=[
    {key:'talk',at:v(-1.29,1.69,-.57),label:'和'+c.host+'交谈',reach:2.48,pad:.74,top:2.48},
    {key:'item',at:v(...c.prop),label:c.item,reach:2.39,pad:c.id==='college'?1.41:1.28,top:c.prop[1]+.84},
    ...details[c.id].map(([x,y,z,label,text],i)=>({key:'note'+i,at:v(x,y,z),label,text,reach:2.42,pad:1.55,top:y+.37})),
    {key:'exit',at:v(0,1.53,c.size[1]/2-.28),label:'返回街道',reach:2.12,pad:1.39,top:1.78}
  ]
  const destination=new T.Mesh(new T.RingGeometry(.143,.178,36),new T.MeshBasicMaterial({
    color:0xfff0aa,transparent:true,opacity:.94,depthWrite:false,toneMapped:false}))
  destination.rotation.x=-Math.PI*.5
  destination.visible=false
  world.add(destination)
  function mark(pos){
    destination.visible=!!pos
    if(pos)destination.position.set(pos.x,.046,pos.z)
  }
  function pick(x,y){
    point.set(x,y)
    ray.setFromCamera(point,camera)
    const hit=ray.intersectObject(root,true).find(h=>!h.object.material.transparent)
    if(!hit)return null
    for(let node=hit.object;node;node=node.parent){
      if(node.name==='Host')return {spot:spots[0]}
      if(node.name==='Motion')return {spot:spots[1]}
    }
    const p=hit.point
    if(p.y<.083)return {floor:{x:p.x,z:p.z}}
    let spot=null,best=Infinity
    for(const s of spots.slice(1)){
      const d=Math.hypot(s.at.x-p.x,s.at.z-p.z)
      if(d<s.pad&&Math.abs(s.at.y-p.y)<1.7&&d<best){spot=s;best=d}
    }
    return spot?{spot}:null
  }
  return {spots,pick,mark}
}

// In the two highest settings, brass and glass reflect the actual room.
// Convolve the probe only on entry and release it on the way out.
function roomReflection(world,renderer){
  const target=new T.WebGLCubeRenderTarget(256,{type:T.HalfFloatType})
  const probe=new T.CubeCamera(.07,23,target)
  probe.position.set(.09,1.79,.44)
  const prefilter=new T.PMREMGenerator(renderer)
  const update=renderer.shadowMap.needsUpdate
  try{
    renderer.shadowMap.needsUpdate=true
    probe.update(renderer,world)
    return prefilter.fromCubemap(target.texture)
  }finally{
    renderer.shadowMap.needsUpdate=update
    target.dispose()
    prefilter.dispose()
  }
}

function sunlitDust(world,{dims,slope},renderer){
  // Particles occupy the real volume of the window beam and are depth tested.
  const xyz=[]
  let seed=39138
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  for(let i=0;i<360;i++){
    const distance=.25+random()*dims.x*1.34
    const x=distance-dims.x,y=1.18+random()*(dims.z-2.2)-slope.y*distance
    if(y>.34)xyz.push(x,y,(random()-.5)*1.82-slope.x*distance)
  }
  const shape=new T.BufferGeometry()
  shape.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
    uniforms:{t:{value:0},pixels:{value:720}},
    vertexShader:`
      uniform float t,pixels;
      varying float gain;
      void main(){
        float q=position.x*318.71;
        vec3 u=position+vec3(.064*sin(q+t*.29),.138*cos(t*.27+q),.076*sin(t*.18-q));
        vec4 p=modelViewMatrix*vec4(u,1.);
        gain=(.136+.091*sin(t*.73+q))*smoothstep(.41,1.92,-p.z);
        gl_PointSize=clamp(pixels*(.0047+.002*cos(q))/max(.7,-p.z),1.15,10.);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying float gain;
      void main(){
        vec2 d=gl_PointCoord-.5;
        gl_FragColor=vec4(1.,.893,.653,gain*exp(-dot(d,d)*16.));
      }`
  })
  const dots=new T.Points(shape,material)
  dots.frustumCulled=false
  dots.update=t=>{material.uniforms.t.value=t;material.uniforms.pixels.value=renderer.domElement.height}
  world.add(dots)
  return dots
}
