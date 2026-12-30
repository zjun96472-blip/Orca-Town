import * as T from './vendor/build/three.module.min.js'
import {OrbitControls} from './vendor/examples/jsm/controls/OrbitControls.js'
import {GLTFLoader} from './vendor/examples/jsm/loaders/GLTFLoader.js'
import {RoomEnvironment} from './vendor/examples/jsm/environments/RoomEnvironment.js'
import {mergeGeometries} from './vendor/examples/jsm/utils/BufferGeometryUtils.js'
const V=(...args)=>new T.Vector3(...args)
const ease=x=>x*x*(3-2*x)
import {walker} from './walk.js'
import {poses} from './poses.js'
import {salute} from './salute.js'
import {waterFrag,skyFrag,lens} from './optics.js'
import {qualityPolicy,bufferSize} from './graphics.js'
import {visits} from './visits.js'
import {surfaceFields} from './surfaces.js'
// Keep editable GLB hierarchy on disk. On load, batch static geometry by surface.
function batch(parent){
  parent.updateWorldMatrix(true,true)
  const local=parent.matrixWorld.clone().invert(), bySurface=new Map()
  parent.traverse(o=>{
    if(!o.isMesh)return
    const m=o.material,key=[m.roughness,m.metalness,m.emissive.getHex()].join('/')
    if(!bySurface.has(key)){
      const base=m.clone();base.color.set(0xffffff)
      if(base.emissive.r>0){
        base.emissiveIntensity=base.emissive.g>.48?7.5:base.emissive.g>.28?2.6:1.52
        base.roughness=.181
      }
      bySurface.set(key,{base,types:new Map()})
    }
    const {types}=bySurface.get(key)
    if(!types.has(o.geometry))types.set(o.geometry,[])
    types.get(o.geometry).push({matrix:local.clone().multiply(o.matrixWorld),color:m.color})
  })
  parent.clear()
  const add=o=>{o.castShadow=o.receiveShadow=true;parent.add(o)}
  for(let {base,types} of bySurface.values()){
    const rest=[]
    for(let [g,objects] of types){
      if(objects.length>=5){
        const o=new T.InstancedMesh(g,base,objects.length)
        objects.forEach(({matrix,color},i)=>{o.setMatrixAt(i,matrix);o.setColorAt(i,color)})
        add(o)
      }else for(let {matrix,color} of objects){
        const geo=g.clone().applyMatrix4(matrix)
        const n=geo.attributes.position.count,cs=new Float32Array(3*n)
        for(let j=0;j<n;j++)color.toArray(cs,3*j)
        geo.setAttribute('color',new T.BufferAttribute(cs,3));rest.push(geo)
      }
    }
    if(rest.length){
      const mat=base.clone();mat.vertexColors=true
      add(new T.Mesh(mergeGeometries(rest),mat))
      rest.forEach(g=>g.dispose())
    }
  }
}
export async function start(canvas,select,graphics,visitHooks){
  const renderer=new T.WebGLRenderer({canvas,antialias:false})
  const limited=!(renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float'))
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate=false
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.048
  renderer.info.autoReset=false
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.058,790)
  const optics=lens(renderer,camera),renderLens=optics.draw
  const controls=new OrbitControls(camera,canvas)
  controls.enableDamping=true;controls.dampingFactor=.109
  controls.maxPolarAngle=Math.PI*.494
  controls.minPolarAngle=.008
  controls.minDistance=1.17;controls.maxDistance=240
  controls.zoomSpeed=1.05;controls.rotateSpeed=.605
  controls.screenSpacePanning=true
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const dayFog=new T.Color(0xbecce9),nightFog=new T.Color(0x48598a)
  scene.fog=new T.Fog(dayFog,84,218)
  const uniforms={t:{value:0},dusk:{value:0},gala:{value:0},
    sources:{value:Array.from({length:8},()=>V(0,-99,0))},flashes:{value:Array.from({length:8},()=>V())}}
  const display=salute(scene,canvas,reduced,uniforms).catch(()=>null)
  const sky=new T.Mesh(new T.SphereGeometry(678,40,22),new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,toneMapped:false,vertexShader:`
      varying vec3 ray;
      void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:skyFrag}))
  sky.renderOrder=-1;scene.add(sky)
  const light=new T.DirectionalLight(0xffce91,4.562)
  light.position.set(54,38,33)
  light.target.position.set(0,2,7)
  const ashore=light.shadow.camera
  Object.assign(ashore,{near:11,far:117,left:-32,right:32,bottom:-28,top:28})
  ashore.updateProjectionMatrix()
  light.shadow.normalBias=.016;light.shadow.bias=-.000048;light.castShadow=true
  const rim=new T.DirectionalLight(0xffbf81,1.54)
  rim.position.set(8,10,-14)
  const ambient=new T.HemisphereLight(0xbbdaff,0xffcfaa,.692)
  scene.add(light,light.target,rim,ambient)
  if(!limited){
    const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment()
    scene.environment=pmrem.fromScene(room,.038).texture
    scene.environmentIntensity=.487
    pmrem.dispose();room.dispose()
  }
  const walkingAssets=Promise.all([
    new GLTFLoader().loadAsync('./designer.glb'),
    fetch('./quay.bin',{credentials:'omit',redirect:'error'}).then(r=>{
      if(!r.ok)throw Error('No walking atlas')
      return r.arrayBuffer()
    })
  ]).catch(()=>null)
  const gltf=await new GLTFLoader().loadAsync('./town.glb')
  const town=gltf.scene.children[0]
  const get=name=>town.getObjectByName(name)
  const van=get('Mail_van'),person=get('Project_Steward')
  const wheels=van.children.filter(c=>c.name.startsWith('Tire_'))
  const water=get('Water')
  const reflections=new T.ShaderMaterial({uniforms,toneMapped:false,vertexShader:`
    varying vec3 w;
    void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader:waterFrag})
  // Round out the horizon when the phone camera looks diagonally across the bay.
  water.clear()
  const seaDisc=new T.Mesh(new T.CircleGeometry(545,192),reflections)
  seaDisc.rotation.x=-Math.PI/2;seaDisc.position.y=-1.886
  water.add(seaDisc)
  const glow=new Map()
  const evening={Festoon:8.4,'Village window':5.8,'Honey flame':7.48,Amber:2.41,Butterscotch:1.72,
    'Lime diode':1.23,Monitor:1.41,Phosphor:.782,Foam:.093,Mist:.067,Aquamarine:.206}
  const dawn={Festoon:1.01,'Village window':.19,'Honey flame':5.31,Amber:1.38,Butterscotch:.928,
    Monitor:2.27,'Lime diode':1.657,Phosphor:.077,Foam:.13,Mist:.19,Aquamarine:.083}
  for(const group of town.children){
    const tag=group.userData.district
    if(!tag)continue
    group.traverse(o=>{
      if(!o.isMesh)return
      if(group===water){o.material=reflections;return}
      const m=o.material,key=m.userData.finish
      o.castShadow=!m.transparent&&tag!=='Terraced_headlands'
      o.receiveShadow=true
      if(m.transparent){m.depthWrite=false;m.forceSinglePass=true}
      if(key==='Glass'){
        m.side=T.FrontSide;m.opacity=.088;m.color.set(0x668ba4);m.envMapIntensity=1.201
      }
      if(key==='Lagoon glass'){
        m.side=T.FrontSide;m.opacity=.295;m.color.set(0x37759a);m.envMapIntensity=1.463
      }
      if(key==='Alloy'){m.envMapIntensity=1.66}
      if(key in dawn){
        m.emissiveIntensity=dawn[key]
        glow.set(m,[dawn[key],evening[key]])
      }
    })
  }
  // Preserve each moving pivot. All other native meshes were batched in Blender.
  for(let o of [get('Town_Hall'),person])batch(o)
  for(let w of wheels){w.removeFromParent();batch(w)}
  const windows=get('Glazing')
  van.attach(windows);windows.removeFromParent()
  windows.traverse(o=>{
    if(!o.isMesh)return
    o.material=new T.MeshPhysicalMaterial({color:0xa2daef,metalness:.08,roughness:.055,clearcoat:.93,
      transparent:true,opacity:.211,depthWrite:false,envMapIntensity:1.87})
  })
  batch(van);van.add(...wheels,windows)
  const dash=new T.PointLight(0xffe2bf,.089,.64,1.73)
  dash.position.set(-1.043,1.468,.069)
  van.add(dash)
  scene.add(town)
  const surfaces=surfaceFields()
  surfaces.apply(town)
  const fly=get('Flywheel'),axle=fly.quaternion.clone()
  const boats=['Whisper','Indigo','Starling','Buttercup'].map(k=>{
    const object=get(k)
    return {object,rest:object.position.clone(),upright:object.quaternion.clone()}
  })
  const front=new T.Color(0xffce91),moon=new T.Color(0x86aaff)
  const warmth=new T.Color(0xffbf81),lastSun=new T.Color(0xff8d68),spill=new T.Color(0x90b9ff)
  const pools=[]
  for(let [x,y,z,s,h] of [[-9.9,2.67,17,3.8,0xffb059],[5.4,2.37,12.37,3.98,0xffba60],[.05,2.63,11.81,3.17,0x60dfff],
      [13.96,2.261,17.34,3.75,0xffba5b],[-.2,4.41,3.456,6.45,0xffad54]]){
    const l=new T.PointLight(h,0,s*1.9,1.77)
    l.position.set(x,y,z);pools.push([l,s*2.39]);scene.add(l)
  }
  let wanted=0,phase=-1
  function lighting(t){
    if(Math.abs(t-phase)<.0001)return
    phase=t;uniforms.dusk.value=t
    const mix=T.MathUtils.lerp
    light.color.lerpColors(front,moon,t);light.intensity=mix(4.562,.836,t)
    rim.color.lerpColors(warmth,lastSun,t);rim.intensity=mix(1.54,.681,t)
    ambient.intensity=mix(.641,.289,t)
    scene.environmentIntensity=mix(.431,.136,t)
    dash.intensity=mix(.089,.134,t)
    scene.fog.color.lerpColors(dayFog,nightFog,t)
    for(const [m,[a,b]] of glow)m.emissiveIntensity=mix(a,b,t)
    for(const [l,k] of pools)l.intensity=k*t
  }
  lighting(0)
  function contact(p,x,z,w,d,opacity,y=.011){
    const m=new T.Mesh(new T.PlaneGeometry(w,d),new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{opacity:{value:opacity}},
      vertexShader:`varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 v;uniform float opacity; void main(){
       float r=length((v-.5)*2.);
       gl_FragColor=vec4(.099,.059,.037,opacity*pow(max(0.,1.-r*r),2.));}`}))
    m.position.set(x,y,z);m.rotation.x=-Math.PI*.5;p.add(m)
  }
  contact(van,0,0,4.45,2.243,.58,.017)
  for(let w of wheels)contact(van,w.position.x,w.position.z,.967,.622,.77,.021)
  contact(person,0,0,1.621,1.18,.57)
  contact(person,-.5,.132,.947,.831,.42)
  contact(town,0,1.287,11.17,6.811,.31)
  for(const k of ['Scholar','Investigator','Network_Engineer','Architect','Mechanic']){
    contact(get(k),0,.079,1.722,1.191,.615)
  }
  for(const k of ['Academy','Exchange','Bureau','Studio','Foundry','Atelier']){
    contact(get(k),0,2.01,11.23,5.68,.39)
  }
  contact(get('Tram_07'),0,0,7.22,3.37,.684)
  contact(town,0,10.96,8.38,8.27,.476)
  for(let [x,z] of [[-6.721,3.572],[6.42,3.539],[-23.51,15.928],[21.14,-3.711]]){
    contact(town,x,z,3.73,3.58,.471)
  }
  renderer.shadowMap.needsUpdate=true
  const show=await display
  let walk=null,visit=null
  const assets=await walkingAssets
  if(assets){
    try{
      walk=walker({scene,camera,canvas,van,model:assets[0].scene.children[0],grid:assets[1],batch,contact,reduced,
        onVisit:i=>visit?.enter(i)})
      visit=visits({walk,camera,canvas,renderer,contact,reduced,environment:scene.environment,
        quality:()=>quality,dusk:()=>phase,hasShow:Boolean(show),...visitHooks})
    }catch(e){if(document.documentElement.dataset.service==='demo')console.error(e)}
  }
  let done=null
  let mode='home',tween=null,trip=null,hold=false,trim=0,fstop=1
  const mix=T.MathUtils.lerp
  const panoramas=new Set(['home','golden','marina','bay','harbour','coast','vista','overture','plan','panorama'])
  const portraits=new Set(['steward','investigator','architect','network_engineer','developer','mechanic','scholar'])
  function framing(name){
    const film=name==='home'&&show?.active
    const [eye,p,lens,aperture,offset]=film?show.pose():poses[name],target=V(...p)
    const arm=V(...eye).sub(target)
    const portraitHome=!film&&name==='home'&&camera.aspect<.77
    if(portraitHome){
      target.set(-1.684,2.068,9.461)
      arm.set(-36.711,34.127,49.217)
    }
    if(name==='post')target.x=van.position.x
    // Full-frame Blender optics. Adapt horizontal coverage on narrower screens.
    const coverage=film?(camera.aspect<.79?1.722:1.777778):panoramas.has(name)?1.766:portraits.has(name)?.891:name==='post'?1.538:1.21
    const ratio=Math.max(1,coverage/camera.aspect)
    let tan=portraitHome?.451/camera.aspect:10.125/lens*ratio
    const cap=film?.876:portraitHome?.862:1.055
    if(tan>cap&&ratio>1){
      arm.multiplyScalar(tan/cap)
      tan=cap
    }
    const fov=T.MathUtils.radToDeg(2*Math.atan(tan))
    return {dest:target.clone().add(arm),target,fov,aperture,offset}
  }
  function aim(name,instant=false){
    if(!Object.hasOwn(poses,name))return
    mode=name
    const {dest,target,fov,aperture,offset}=framing(name)
    controls.enableDamping=false;controls.update();controls.enableDamping=true
    if(instant||reduced.matches){
      controls.target.copy(target);camera.position.copy(dest)
      camera.fov=fov;camera.updateProjectionMatrix();trim=offset;fstop=aperture
      controls.update();tween=null
    }else{
      const from=camera.position.clone(),prev=controls.target.clone()
      // Arc over obstacles when crossing the square.
      const lift=Math.min(18,from.distanceTo(dest)*.47)*Math.max(0,1-(from.y+dest.y)/68)
      tween={target,dest,from,prev,at:performance.now(),f1:camera.fov,fov,lift,trim1:trim,offset,stop1:fstop,aperture}
    }
  }
  function celebrate(callback){
    if(!show||trip)return false
    const street=walk?.active
    show.start(street?walk.startShow():null);done=callback
    if(!street)aim('home')
    return true
  }
  function endShow(reset=true){
    if(!show?.active)return
    show.stop()
    if(walk?.active)walk.endShow()
    if(reset&&mode==='home')aim('home')
    done?.();done=null
  }
  let quality,shadowSize=-1,idling=false,lastActivity=performance.now()
  let snapshot=false
  const maxSide=Math.min(renderer.capabilities.maxTextureSize,
    renderer.getContext().getParameter(renderer.getContext().MAX_RENDERBUFFER_SIZE))
  let last=0,next=0,frames=0,first=0,statTime=0,fps=0,frameCount=0,raf=0
  function drawSize(){
    const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight)
    const [x,y]=bufferSize(quality,w,h,!!walk?.active,devicePixelRatio,maxSide)
    if(x!==canvas.width||y!==canvas.height)renderer.setDrawingBufferSize(x,y,1)
  }
  function displayStats(){
    return {fps,px:[canvas.width,canvas.height],idle:idling,label:quality.label,
      mode:quality.mode,auto:quality.adaptive,scale:quality.scale,cap:quality.cap,
      effectiveCap:idling?12:quality.cap,shadow:visit?.room?.stats.shadow??shadowSize,ao:quality.ao,samples:optics.samples,
      limited,frameCount}
  }
  function activity(){
    lastActivity=performance.now()
    if(idling){next=0;idling=false;statTime=frames=0;graphics.update(displayStats())}
  }
  const policy=qualityPolicy(q=>{
    const before=quality
    quality=q
    const size=Math.min(q.shadow,renderer.capabilities.maxTextureSize)
    if(shadowSize!==size){
      shadowSize=size
      light.shadow.map?.dispose()
      light.shadow.map=null
      if(size)light.shadow.mapSize.set(size,size)
      light.castShadow=renderer.shadowMap.enabled=!!size
      renderer.shadowMap.needsUpdate=!!size
    }
    visit?.room?.quality(quality)
    surfaces.quality(quality)
    optics.configure(quality)
    if(!before||before.mode!==q.mode||before.scale!==q.scale)drawSize()
    statTime=frames=next=fps=0
    graphics.update(displayStats())
  },limited)
  policy.edit(graphics.value)
  function resize(){
    const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight)
    const street=walk?.active
    drawSize()
    activity()
    camera.aspect=w/h;camera.updateProjectionMatrix()
    if(street)walk.resize()
    else if(mode)aim(mode,true)
  }
  resize();window.addEventListener('resize',resize)
  function enterWalk(card=false){
    if(!walk||trip||walk.active)return false
    endShow(false);tween=null;mode='walk';tap=null
    controls.enableDamping=false;controls.update();controls.enableDamping=true
    controls.enabled=false;panelOffset=0;camera.clearViewOffset()
    walk.enter(card);resize()
    return true
  }
  function leaveWalk(){
    if(!walk?.active)return
    visit?.exit()
    endShow(false);walk.leave();controls.enabled=true
    camera.rotation.order='XYZ'
    mode='home';resize()
  }
  const cancel=()=>{if(walk?.active)return;mode=null;tween=null}
  canvas.addEventListener('wheel',cancel)
  canvas.addEventListener('pointermove',e=>{if(e.buttons)cancel()})
  function zoom(k){
    cancel()
    const v=camera.position.clone().sub(controls.target)
    v.multiplyScalar(k).clampLength(controls.minDistance,controls.maxDistance)
    camera.position.copy(controls.target).add(v);controls.update()
  }
  const ray=new T.Raycaster()
  let tap=null
  function pick(e){
    const r=canvas.getBoundingClientRect()
    ray.setFromCamera(new T.Vector2(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height),camera)
    const hits=ray.intersectObject(van,true)
    return hits.some(h=>!h.object.material.transparent)
  }
  canvas.addEventListener('pointerdown',e=>{if(!walk?.active&&e.button===0)tap=[e.clientX,e.clientY]})
  canvas.addEventListener('pointermove',e=>{if(!walk?.active&&!e.buttons)canvas.classList.toggle('over',pick(e))})
  canvas.addEventListener('pointerup',e=>{
    if(!walk?.active&&tap&&Math.hypot(e.clientX-tap[0],e.clientY-tap[1])<6&&pick(e))select()
    tap=null
  })
  function moveTo(x){
    const dx=x-van.position.x
    van.position.x=x
    wheels.forEach(w=>w.rotation.z-=dx/.392)
    if(mode==='post'){
      if(tween){tween.dest.x+=dx;tween.target.x+=dx}
      else{controls.target.x+=dx;camera.position.x+=dx}
    }
    renderer.shadowMap.needsUpdate=true
  }
  function send(onarrival){
    if(trip)return false
    // The front faces −X. Reverse into the clear bay, then coast to the letter pillar.
    if(mode!=='home'&&mode!=='post')aim('post')
    trip={start:van.position.x,t:0,onarrival}
    return true
  }
  let panelOffset=0
  const gl=renderer.getContext(),dbg=gl.getExtension('WEBGL_debug_renderer_info')
  function tick(now){
    raf=0
    if(document.hidden)return
    raf=requestAnimationFrame(tick)
    if(tween||trip&&!hold||walk?.moving||visit?.playing||show?.active&&!reduced.matches)lastActivity=now
    const idle=quality.idle&&now-lastActivity>=8000
    if(idling!==idle){idling=idle;statTime=frames=next=0;graphics.update(displayStats())}
    if(now+.75<next)return
    const interval=1000/(idling?12:quality.cap)
    // Keep fractional deadlines for 24 Hz on 60 Hz monitors. Do not catch
    // up with bursts after the tab was hidden or a shader took a long time.
    next=next&&now-next<interval?next+interval:now+interval
    const dt=last?Math.min(.1,Math.max(0,(now-last)*.001)):0
    last=now
    const skyTarget=show?.active?1:wanted
    if(phase!==skyTarget){
      const delta=Math.max(.001,dt*1.37)
      lighting(reduced.matches||Math.abs(skyTarget-phase)<=delta?skyTarget:phase+Math.sign(skyTarget-phase)*delta)
    }
    if(visit?.room){
      const focus=visit.frame(dt)
      camera.getWorldDirection(controls.target).multiplyScalar(focus).add(camera.position)
      renderer.info.reset()
      renderLens(visit.room.world,focus,visit.busy?1.04:12,0,!visit.busy)
      visit.revealed()
      endFrame(now)
      return
    }
    if(show?.tick(Math.max(0,dt)))endShow()
    if(show?.active&&mode==='home'&&!tween){
      const {target,dest,fov}=framing(mode)
      controls.target.copy(target);camera.position.copy(dest)
      camera.fov=fov;camera.updateProjectionMatrix()
    }
    if(tween){
      const p=T.MathUtils.clamp((now-tween.at)/864,0,1),u=ease(p)
      controls.target.lerpVectors(tween.prev,tween.target,u)
      camera.position.lerpVectors(tween.from,tween.dest,u)
      camera.position.y+=4*u*(1-u)*tween.lift
      camera.fov=mix(tween.f1,tween.fov,u);camera.updateProjectionMatrix()
      trim=mix(tween.trim1,tween.offset,u);fstop=mix(tween.stop1,tween.aperture,u)
      if(p>=1)tween=null
    }
    if(trip&&!hold){
      trip.t+=Math.max(0,dt)
      const t=trip.t
      const x=t<2.7?T.MathUtils.lerp(trip.start,8.2,ease(t/2.7)):
        T.MathUtils.lerp(8.2,-9.25,ease(Math.min(1,(t-2.7)/6.99)))
      moveTo(x)
      if(t>=9.69){let a=trip.onarrival;trip=null;a()}
    }
    if(!reduced.matches){
      const clock=uniforms.t.value+=Math.max(0,dt)
      fly.quaternion.copy(axle);fly.rotateZ(-clock*.211)
      boats.forEach(({object,rest,upright},i)=>{
        object.position.y=rest.y+.047*Math.sin(clock*2.686+i*2.49)+.019*Math.sin(clock*4.37)
        object.quaternion.copy(upright)
        object.rotateX(.024*Math.sin(clock*1.874+i*1.483))
        object.rotateZ(.011*Math.sin(clock*2.392))
      })
    }
    // The roof edges catch the light of the individual bursts.
    const event=uniforms.gala.value
    rim.color.lerpColors(warmth,lastSun,phase).lerp(spill,event)
    rim.intensity=mix(1.54,.681,phase)+event*.203+.784*(show?.flash||0)
    if(event>0||phase===1){
      for(const [lamp,power] of pools)lamp.intensity=power*phase*(1+event*1.23)
    }
    if(walk?.active){
      walk.frame(Math.max(0,dt),!!show?.active)
      camera.getWorldDirection(controls.target).multiplyScalar(4).add(camera.position)
    }else{
      controls.dampingFactor=1-Math.pow(1-.109,Math.max(.25,dt*60))
      controls.update()
    }
    sky.position.copy(camera.position)
    const want=(hold&&mode==='post'&&canvas.clientWidth>=760)?Math.min(204,canvas.clientWidth*.174):0
    if(Math.abs(panelOffset-want)>.025){
      panelOffset=T.MathUtils.lerp(panelOffset,want,.26)
      if(Math.abs(panelOffset-want)<.1)panelOffset=want
      if(panelOffset===0)camera.clearViewOffset()
      else camera.setViewOffset(canvas.clientWidth,canvas.clientHeight,panelOffset,0,canvas.clientWidth,canvas.clientHeight)
    }
    const focus=camera.position.distanceTo(controls.target)
    scene.fog.near=walk?.active?34:focus+15;scene.fog.far=walk?.active?178:focus+149
    renderer.info.reset()
    if(walk?.active){
      if(walk.profile)renderLens(scene,4.23,1.02,uniforms.gala.value)
      else renderLens(scene,11,12,uniforms.gala.value,true)
    }else renderLens(scene,Math.max(.128,focus+trim),fstop,uniforms.gala.value)
    endFrame(now)
  }
  function endFrame(now){
    if(snapshot){
      snapshot=false
      const name=visit?.room?.chapter.id||mode||'harbour'
      const filename='Orca-Town-'+name+'-'+canvas.width+'x'+canvas.height+'.png'
      canvas.toBlob(blob=>{
        if(!blob)return
        const link=document.createElement('a')
        link.download=filename;link.href=URL.createObjectURL(blob)
        link.click()
        setTimeout(()=>URL.revokeObjectURL(link.href),30000)
      })
    }
    if(!first)first=performance.now()
    frameCount++
    if(!statTime){statTime=now;frames=0;return}
    frames++
    if(now-statTime>=1000){
      fps=frames*1000/(now-statTime);statTime=now;frames=0
      graphics.update(displayStats())
      policy.sample(fps,!idling&&!trip&&!tween&&now-first>2300)
    }
  }
  for(const name of ['pointerdown','keydown','wheel','keyup','pointerup','click']){
    window.addEventListener(name,activity,{passive:true,capture:true})
  }
  window.addEventListener('pointermove',e=>{
    if(e.buttons||document.pointerLockElement===canvas)activity()
  },{passive:true})
  function resume(){
    if(raf)cancelAnimationFrame(raf)
    raf=last=next=statTime=frames=0
    if(!document.hidden){activity();raf=requestAnimationFrame(tick)}
  }
  document.addEventListener('visibilitychange',resume)
  window.addEventListener('pageshow',resume)
  resume()
  function metrics(){
    const pos=van.localToWorld(V(0,1,0)).project(camera)
    return { ...show?.metrics(),renderer:dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
      gl:gl.getParameter(gl.VERSION),px:[canvas.width,canvas.height],viewport:[innerWidth,innerHeight],
      fps,first,quality:displayStats(),visit:visit?.metrics(),memory:{...renderer.info.memory},surfaces:surfaces.available,
      triangles:renderer.info.render.triangles,calls:renderer.info.render.calls,
      camera:camera.position.toArray(),target:controls.target.toArray(),van:van.position.x,wheel:wheels[0].rotation.z,
      screen:[(pos.x+1)*innerWidth/2,(1-pos.y)*innerHeight/2],moving:!!trip,shot:mode,walk:walk?.metrics()||null,dusk:phase,stops:town.children.length}
  }
  return {aim,zoom,send,celebrate,endShow,walk,visit,enterWalk,leaveWalk,quality:policy.edit,
    capture(){snapshot=true;activity()},
    audio:(on,err)=>{show?.audio(on,err);walk?.sound(on)},hasShow:Boolean(show),pause:b=>hold=b,evening:b=>{wanted=b?1:0},metrics}
}
