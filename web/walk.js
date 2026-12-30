import * as T from './vendor/build/three.module.min.js'
import {ground,radius} from './ground.js'
import {atlas} from './atlas.js'

const $=s=>document.querySelector(s)
const clamp=T.MathUtils.clamp,rad=180/Math.PI
const damp=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt))
const movement=new Set(['KeyA','KeyD','KeyS','KeyW','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','Space','PageUp','PageDown'])

// The figure has the same joints for the street, its portrait and the view
// looking down. Only the head disappears at eye level.
function rig(root,batch,scene,contact){
  const joint=name=>root.getObjectByName(name)
  const body=joint('Jacket'),head=joint('Head'),eyes=joint('Eyes')
  const arms=[joint('Arm_R'),joint('Arm_L')],legs=[joint('Leg_R'),joint('Leg_L')]
  const parts=[root,body,head,eyes,...arms,...legs]
  const parents=parts.map(o=>o.parent)
  parts.forEach(o=>o.removeFromParent())
  parts.forEach(o=>{
    batch(o)
    for(const child of o.children)child.castShadow=false
  })
  parts.forEach((o,i)=>{if(i)parents[i].add(o)})
  const shade=new T.Group()
  contact(shade,0,0,1.77,1.21,.69,.047)
  contact(shade,-.34,-.18,2.15,1.31,.21,.048)
  scene.add(root,shade)
  function visible(on){root.visible=shade.visible=on}
  visible(false)
  function pose({x,z,floor,altitude,yaw,first,speed,phase,time,still,card,signal,vertical,strafe,forward}){
    const run=clamp(speed/5.9,0,1),blend=clamp(speed/1.7,0,1),air=clamp(altitude*3,0,1)
    const gait=Math.sin(phase)*blend*(.53+.24*run)*(1-air)
    const lift=(1-Math.cos(phase*2))*.013*blend
    const breathe=still?0:.004*Math.sin(time*2.36)
    root.position.set(x,floor+altitude+.011,z)
    root.rotation.y=Math.PI-yaw
    shade.position.set(x,floor,z)
    shade.scale.setScalar(1-.25*air)
    head.visible=!first
    head.rotation.set(card?-.053:0,card?-.157:0,card?-.043:0)
    eyes.scale.y=!still&&time%4.53>4.405?.07:1
    body.position.y=lift+breathe
    body.rotation.set(.052*run,card?0:-gait*.094,-.032*strafe)
    for(let i=0;i<2;i++){
      const s=i?1:-1,leg=legs[i],arm=arms[i]
      leg.rotation.x=s*(card?-.126:gait*forward+air*.4)
      leg.rotation.z=-s*gait*strafe*.79
      leg.position.y=.656+Math.max(0,-Math.cos(phase)*s)*.079*blend*(1-air)+.041*air
      const signalLift=i?0:signal*.817
      arm.rotation.x=card?(i?.209:-.565):s*gait*.7-(i?.042:.122)-air*(.489+vertical*.028)-signalLift
      arm.rotation.y=card&&!i?-.05:0
      arm.rotation.z=s*(.039+.086*run+.41*air+(i?0:.132*signal))
    }
  }
  return {visible,pose,relocate(parent){parent.add(root,shade)}}
}

// Quiet, non-musical heel taps and stone grit. No microphone or sound at
// startup. Use the same opt-in mute switch as the harbour fireworks.
function footsteps(){
  let ctx,buf,channel=0
  function off(){if(ctx)ctx.close().catch(()=>{});ctx=buf=null}
  function enable(on){
    if(!on){off();return}
    if(ctx||!window.AudioContext)return
    try{
      ctx=new AudioContext({latencyHint:'interactive'})
      ctx.resume().catch(()=>{})
      buf=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.16),ctx.sampleRate)
      const v=buf.getChannelData(0)
      let r=483884
      for(let i=0;i<v.length;i++){
        const t=i/ctx.sampleRate
        r=(Math.imul(1664525,r)+1013904223)>>>0
        v[i]=(r/2147483648-1)*(.95*Math.exp(-38*t)+.29*Math.exp(-65*Math.abs(t-.048)))
      }
    }catch{off()}
  }
  function tap(landing=false){
    if(!ctx||ctx.state!=='running'||!buf)return
    const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain()
    channel=1-channel;src.buffer=buf;src.playbackRate.value=(channel?.96:1.06)*(landing?.82:1)
    filter.type='lowpass';filter.frequency.value=landing?610:850;filter.Q.value=.47
    gain.gain.value=landing?.39:.23
    src.connect(filter);filter.connect(gain);gain.connect(ctx.destination);src.start()
  }
  return {enable,tap,off}
}

export function walker({scene,camera,canvas,van,model,grid,batch,contact,reduced,onVisit}){
  const outdoors=ground(grid,van.position),avatar=rig(model,batch,scene,contact),book=atlas(van.position,onVisit)
  let field=outdoors,saved=null,room=null,acting=false,route=null
  const sounds=footsteps(),keys=new Set(),pad=$('#pad'),stick=pad.querySelector('i')
  const walkPanel=$('#explore'),card=$('#profile'),pointer=$('#grabMouse'),view=$('#viewMode')
  const largeCard=matchMedia('(min-width:651px) and (min-aspect-ratio: 9/10), (min-width:480px) and (max-height:530px)')
  let active=false,showCard=false,third=false,cameraArm=0,grab=null,thumb=null,grip=false
  let vx=0,vz=0,stickX=0,stickY=0,phase=0,time=0,raise=0,lookUp=null,tiltBack=null
  let softY=0,turn=0,desiredTurn=0,steps=0,walkDistance=0,enabledSound=false
  let pos={x:0,z:0,yaw:0,pitch:0,floor:0,altitude:0,vertical:0}
  let velocity=0,first=true,paused=false,hasWalked=false,heldView=false
  const loupe=$('#loupe')
  let magnified=false,magnification=1
  function magnify(on){
    magnified=on
    loupe.querySelector('span').textContent=on?'还原':'放大'
    loupe.setAttribute('aria-pressed',String(on))
    loupe.title=(on?'还原视野':'放大查看')+' · Z'
    if(!room)magnification=1
  }
  loupe.onclick=()=>{if(room&&!acting){magnify(!magnified);focus()}}
  function lensAngle(){
    const fov=third?58:68
    const base=clamp(2*rad*Math.atan(Math.tan(fov/(2*rad))*Math.max(1,1.075/camera.aspect)),fov,89)
    camera.fov=2*rad*Math.atan(Math.tan(base/(2*rad))/magnification)
  }
  const oldLabel=canvas.getAttribute('aria-label')
  const isLocked=()=>document.pointerLockElement===canvas
  function focus(){canvas.focus({preventScroll:true})}
  function unlock(){if(isLocked())document.exitPointerLock?.()}
  function releasePad(){
    if(thumb!==null&&pad.hasPointerCapture(thumb))pad.releasePointerCapture(thumb)
    stickX=stickY=0;thumb=null;pad.classList.remove('held');stick.style.transform=''
  }
  function stop(){
    route=null
    keys.clear();releasePad()
    if(grab&&canvas.hasPointerCapture(grab.id))canvas.releasePointerCapture(grab.id)
    grab=null;vx=vz=velocity=0
  }
  function go(path){
    if(!room||acting)return
    stop()
    if(path?.length)route={path,idx:0,stuck:0}
    focus()
  }
  function spawn(){
    stop()
    pos={x:-.44,z:18.87,yaw:.031,pitch:.189,floor:0,altitude:0,vertical:0}
    if(field.space(pos.x,pos.z)<radius){pos.x=0;pos.z=16.73}
    phase=softY=cameraArm=steps=0
    book.clear();lookUp=tiltBack=null
  }
  function resize(){
    if(!active)return
    const w=canvas.clientWidth,h=canvas.clientHeight
    camera.clearViewOffset()
    if(showCard){
      const wide=largeCard.matches
      const tall=wide?(h<365?3.78:h<655?3.39:3.14):(h<645?4.72:4.27)
      camera.fov=2*rad*Math.atan(tall/(2*4.23))
      camera.setViewOffset(w,h,wide?-w*.16:0,wide?0:h*.052,w,h)
    }else lensAngle()
    camera.updateProjectionMatrix()
  }
  function sound(on){
    enabledSound=on
    sounds.enable(active&&on&&!showCard&&!reduced.matches)
  }
  function portrait(on){
    if(!active)return
    stop();unlock();showCard=on
    book.clear()
    walkPanel.hidden=on;card.hidden=!on
    document.body.classList.toggle('dressing',on)
    if(on){
      turn=desiredTurn=.305
      $('#resume').lastChild.textContent=hasWalked?'继续逛小镇':'出发逛小镇'
      $('#resume').focus({preventScroll:true})
    }else focus()
    sound(enabledSound)
    resize()
  }
  function swap(){
    third=!third;cameraArm=0
    view.querySelector('span').textContent=third?'第一人称':'第三人称'
    if(!lookUp&&!tiltBack)pos.pitch=third?-.192:room?-.09:.152
    resize();focus()
  }
  function enter(profile=false){
    if(active)return
    active=true;paused=false;time=0;steps=0;walkDistance=0
    canvas.classList.remove('over')
    canvas.setAttribute('aria-label','海滨小镇。WASD 移动，拖动环顾，空格跳跃，V 切换视角，C 查看角色，P 返回全景。')
    document.body.classList.add('walking')
    avatar.visible(true);spawn()
    if(third)swap()
    first=true
    $('#touchHelp').hidden=false
    portrait(profile)
    frame(0,false)
  }
  function leave(){
    if(!active)return
    stop();unlock();book.clear();sounds.off()
    active=showCard=false
    raise=0;lookUp=tiltBack=null;heldView=false
    document.body.classList.remove('walking','dressing')
    walkPanel.hidden=card.hidden=true
    avatar.visible(false)
    camera.clearViewOffset()
    canvas.setAttribute('aria-label',oldLabel)
    focus()
  }
  const rescue=$('#rescue')
  function resetRoom(){
    stop();unlock();book.clear()
    magnify(false);magnification=1
    const z=room.size[1]*.5-1.27
    pos={x:0,z,yaw:0,pitch:-.075,floor:0,altitude:0,vertical:0}
    phase=softY=cameraArm=steps=raise=0
    first=true;third=false;tiltBack=lookUp=null
    view.querySelector('span').textContent='第三人称'
    $('#touchHelp').hidden=true
    resize();focus()
  }
  function inside(parent,atlas,chapter){
    if(saved||!active||showCard)throw Error('Invalid player transition')
    saved={pos,third,first,phase,softY,steps,cameraArm,label:canvas.getAttribute('aria-label')}
    room=chapter;field=atlas
    avatar.relocate(parent)
    rescue.title='回到房间入口 · R';rescue.setAttribute('aria-label','回到房间入口')
    canvas.setAttribute('aria-label',chapter.room+'。WASD 移动，E 互动，T 重听故事，Esc 返回街道。')
    resetRoom()
  }
  function cinematic(on){
    stop();unlock();acting=on;avatar.visible(!on)
    if(!on){resize();focus()}
  }
  function outside(){
    if(!saved)return
    stop();unlock();book.clear()
    ;({pos,third,first,phase,softY,steps,cameraArm}=saved)
    canvas.setAttribute('aria-label',saved.label)
    field=outdoors;room=saved=null
    magnify(false)
    view.querySelector('span').textContent=third?'第一人称':'第三人称'
    rescue.title='回到海堤起点 · R';rescue.setAttribute('aria-label','回到海堤起点')
    avatar.relocate(scene)
    cinematic(false);frame(0,false)
  }
  function angle(dx,dy){
    if(showCard){desiredTurn+=dx*.011;return}
    if(Math.abs(dx)+Math.abs(dy)<.05)return
    lookUp=tiltBack=null
    const turnRate=clamp(2.89/Math.min(canvas.clientWidth,canvas.clientHeight),.0024,.0062)/magnification
    pos.yaw+=dx*turnRate
    pos.pitch=clamp(pos.pitch-dy*turnRate,-1.55,1.484)
    $('#touchHelp').hidden=true
  }
  function jump(){
    if(!active||showCard||pos.altitude>.0001||pos.vertical!==0)return
    if(field.ceiling(pos.x,pos.z)>.08)pos.vertical=5.4
    focus()
  }
  function startShow(){
    if(showCard)portrait(false)
    book.clear()
    heldView=third
    if(third)swap()
    lookUp={pitch:pos.pitch}
    tiltBack=null
    return {x:pos.x,z:pos.z,yaw:pos.yaw}
  }
  function endShow(){
    if(lookUp)tiltBack=lookUp.pitch
    lookUp=null
    if(active&&heldView&&!third)swap()
    heldView=false
  }
  function rotate(value){
    desiredTurn+=value
    if(reduced.matches)turn=desiredTurn
  }
  function reset(){
    if(room){resetRoom();return}
    if(showCard)portrait(false)
    spawn()
    if(third)swap()
    focus()
  }
  // Call from the existing shortcut router so typing never goes to two modes.
  function key(e){
    if(!active||acting)return false
    if(showCard){
      if(['Space','Enter'].includes(e.code)&&e.target.tagName==='BUTTON')return true
      if(e.repeat)return true
      switch(e.code){
        case 'KeyC':case 'Escape':case 'Space':case 'Enter':portrait(false);break
        case 'KeyA':case 'ArrowLeft':rotate(-Math.PI/4);break
        case 'KeyD':case 'ArrowRight':rotate(Math.PI/4);break
        case 'KeyP':case 'Home':return false
        default:return true
      }
      e.preventDefault();return true
    }
    if(movement.has(e.code)){
      route=null
      if(e.code==='Space'&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible'))return true
      e.preventDefault()
      if(e.code==='Space'){if(!e.repeat)jump()}
      else keys.add(e.code)
      return true
    }
    if(e.repeat)return true
    switch(e.code){
      case 'KeyV':swap();break
      case 'KeyZ':if(!room)return false;loupe.click();break
      case 'KeyE':if(room)return false;book.interact();break
      case 'KeyG':pointer.click();break
      case 'Escape':if(isLocked()){unlock();break}return false
      default:return false
    }
    e.preventDefault();return true
  }
  document.addEventListener('pointerlockchange',()=>{
    grip=isLocked()
    pointer.querySelector('span').textContent=grip?'Esc 释放':'锁定鼠标'
    if(grip&&(!active||showCard||acting)){unlock();return}
    if(active){stop();if(!showCard&&!acting&&!document.querySelector('dialog[open]'))focus()}
  })
  function unavailable(){
    if(active)book.say('继续拖动环顾','浏览器没有开启鼠标锁定，也可以用左右方向键转身。',3.5)
  }
  document.addEventListener('pointerlockerror',unavailable)
  if(!canvas.requestPointerLock)pointer.hidden=true
  pointer.onclick=()=>{
    if(!active)return
    if(isLocked()){unlock();return}
    focus()
    try{canvas.requestPointerLock()?.catch(unavailable)}catch{unavailable()}
  }
  window.addEventListener('keyup',e=>keys.delete(e.code))
  window.addEventListener('blur',()=>{if(active)stop()})
  document.addEventListener('visibilitychange',()=>{
    paused=document.hidden
    if(active&&paused){stop();unlock();sounds.off()}
    else if(active)sound(enabledSound)
  })
  canvas.addEventListener('pointerdown',e=>{
    if(!active||acting||grab||e.button!==0||isLocked())return
    focus();canvas.setPointerCapture(e.pointerId)
    grab={id:e.pointerId,x:e.clientX,y:e.clientY}
  })
  function release(e){if(grab?.id===e.pointerId)grab=null}
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,release)
  canvas.addEventListener('pointermove',e=>{
    if(!active||isLocked()||grab?.id!==e.pointerId)return
    angle(e.clientX-grab.x,e.clientY-grab.y)
    grab.x=e.clientX;grab.y=e.clientY
  })
  document.addEventListener('mousemove',e=>{
    if(active&&isLocked()&&!showCard&&!acting)angle(e.movementX,e.movementY)
  })
  function joystick(e){
    if(thumb!==e.pointerId)return
    const r=pad.getBoundingClientRect(),x=e.clientX-(r.x+r.width*.5),y=e.clientY-(r.y+r.height*.5)
    const length=Math.hypot(x,y),limit=r.width*.333
    const factor=length<4?0:Math.min(1,limit/length)
    stickX=x*factor/limit;stickY=-y*factor/limit
    stick.style.transform='translate('+x*factor+'px,'+y*factor+'px)'
  }
  pad.addEventListener('pointerdown',e=>{
    if(thumb!==null)return
    route=null
    thumb=e.pointerId;pad.setPointerCapture(thumb);pad.classList.add('held')
    $('#touchHelp').hidden=true;joystick(e)
  })
  pad.addEventListener('pointermove',joystick)
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    pad.addEventListener(type,e=>{if(e.pointerId===thumb)releasePad()})
  }
  $('#jump').onpointerdown=e=>{e.preventDefault();jump()}
  $('#jump').onclick=e=>{if(e.detail===0)jump()}
  $('#resume').onclick=$('#closeProfile').onclick=()=>portrait(false)
  $('#spinRight').onclick=()=>rotate(Math.PI/4)
  $('#spinLeft').onclick=()=>rotate(-Math.PI/4)
  view.onclick=swap
  const down=code=>keys.has(code)?1:0
  function frame(dt,showing){
    if(!active||acting)return
    if(paused)dt=0
    time+=dt
    if(showCard){
      turn=reduced.matches?desiredTurn:damp(turn,desiredTurn,13,dt)
      camera.position.set(-.72,1.44,21.79)
      camera.lookAt(-.72,1.14,17.56)
      avatar.pose({x:-.72,z:17.56,yaw:Math.PI-turn,floor:0,altitude:0,speed:0,phase:0,vertical:0,
        first:false,time,still:reduced.matches,card:true,signal:0,forward:0,strafe:0})
      return
    }
    if(time>5)$('#touchHelp').hidden=true
    const zoom=magnified?2.4:1
    if(room&&magnification!==zoom){
      magnification=reduced.matches||Math.abs(magnification-zoom)<.002?zoom:damp(magnification,zoom,16,dt)
      lensAngle();camera.updateProjectionMatrix()
    }
    const rotateX=down('ArrowRight')-down('ArrowLeft'),rotateY=down('PageUp')-down('PageDown')
    pos.yaw+=rotateX*dt*2.16/magnification
    if(rotateY){
      lookUp=tiltBack=null
      pos.pitch=clamp(pos.pitch+rotateY*dt*1.47/magnification,-1.55,1.484)
    }
    if(lookUp)pos.pitch=reduced.matches?.94:damp(pos.pitch,.94,5.4,dt)
    if(tiltBack!==null){
      pos.pitch=reduced.matches?tiltBack:damp(pos.pitch,tiltBack,6.6,dt)
      if(Math.abs(pos.pitch-tiltBack)<.001)tiltBack=null
    }
    raise=damp(raise,showing?1:0,9,dt)
    const sin=Math.sin(pos.yaw),cos=Math.cos(pos.yaw)
    let f=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'))+stickY
    let r=down('KeyD')-down('KeyA')+stickX
    if(route){
      // Approach corners slowly. Manual input always takes priority.
      const point=route.path[route.idx]
      const dx=point.x-pos.x,dz=point.z-pos.z,d=Math.hypot(dx,dz)
      if(d<.056||route.stuck>.56){
        vx=vz=0
        if(++route.idx>=route.path.length||route.stuck>.56)route=null
      }else{
        const k=Math.min(1/d,4.2)
        f=(dx*sin-dz*cos)*k
        r=(dx*cos+dz*sin)*k
      }
    }
    const norm=Math.max(1,Math.hypot(r,f))
    const running=keys.has('ShiftLeft')||keys.has('ShiftRight')||Math.hypot(stickX,stickY)>.944
    const target=(room?(running?3.89:2.25):(running?5.84:3.03))/norm
    const k=f||r?15.9:24
    vx=damp(vx,(sin*f+cos*r)*target,k,dt)
    vz=damp(vz,(-cos*f+sin*r)*target,k,dt)
    if(!r&&!f&&Math.hypot(vx,vz)<.004)vx=vz=0
    const x0=pos.x,z0=pos.z
    field.move(pos,vx*dt,vz*dt)
    const distance=Math.hypot(pos.x-x0,pos.z-z0)
    if(route)route.stuck=distance<.0008?route.stuck+dt:0
    walkDistance+=distance
    if(distance>.0008)hasWalked=true
    velocity=damp(velocity,dt?distance/dt:0,21,dt)
    pos.floor=field.height(pos.x,pos.z)
    softY=damp(softY,pos.floor,23,dt)
    if(pos.vertical||pos.altitude>0){
      const cap=field.ceiling(pos.x,pos.z)
      const falling=pos.vertical
      pos.altitude+=pos.vertical*dt-8.3*dt*dt
      pos.vertical-=16.6*dt
      if(pos.altitude>cap){pos.altitude=cap;pos.vertical=Math.min(0,pos.vertical)}
      if(pos.altitude<=0){
        pos.altitude=pos.vertical=0
        if(falling<-.42)sounds.tap(true)
      }
    }
    if(!pos.altitude){
      phase+=distance*Math.PI/(.862+clamp(velocity/5.84,0,1)*.314)
      if(Math.floor(phase/Math.PI)>steps){steps=Math.floor(phase/Math.PI);sounds.tap()}
    }
    const sway=reduced.matches||pos.altitude?0:Math.min(1,velocity/3.03)
    const bob=(1-Math.cos(phase*2))*.012*sway
    const dHeight=softY+pos.altitude
    first=!third
    if(third){
      const d=3.76*Math.cos(clamp(pos.pitch,-1.14,.79))
      const maxArm=field.boom(pos.x,pos.z,-sin,cos,d)
      cameraArm=Math.min(maxArm,damp(cameraArm||maxArm,maxArm,7.7,dt))
      first=cameraArm<1.18
      if(!first){
        camera.position.set(pos.x-sin*cameraArm,Math.max(softY+.39,dHeight+1.37-Math.tan(clamp(pos.pitch,-1.14,.79))*cameraArm),pos.z+cos*cameraArm)
        if(room)camera.position.y=Math.min(camera.position.y,room.size[2]-.48)
        camera.lookAt(pos.x,dHeight+1.34,pos.z)
      }
    }
    if(first){
      const shift=.065+.193*clamp(-pos.pitch/1.19,0,1)
      camera.position.set(pos.x+sin*shift,1.75+dHeight+bob,pos.z-cos*shift)
      camera.rotation.set(pos.pitch,-pos.yaw,0,'YXZ')
    }
    // Lean over the scarf when looking down. Keep the eye inside the
    // collision capsule, even with the player pressed against a wall.
    const lean=first?.367*clamp((-pos.pitch-.37)/1.12,0,1):0
    avatar.pose({...pos,x:pos.x-sin*lean,z:pos.z+cos*lean,
       first,time,phase,speed:velocity,still:reduced.matches,card:false,signal:raise,
       forward:f/norm,strafe:r/norm})
    if(!room)book.update(pos,dt)
  }
  const metrics=()=>active?{...pos,firstPerson:first&&!showCard,following:third,profile:showCard,
    locked:grip,nearby:book.nearby,stamps:book.count,speed:velocity,distance:walkDistance,room:field.space(pos.x,pos.z),steps,magnification}:null
  return {enter,leave,frame,resize,portrait,reset,key,sound,metrics,startShow,endShow,stop,
    inside,outside,cinematic,unlock,go,award:book.award,clear:book.clear,get position(){return pos},
    get destination(){return route?.path.at(-1)},
    get moving(){return active&&(route||keys.size>0||thumb!==null||velocity>.01||pos.altitude>0||grab!==null)},
    get active(){return active},get profile(){return showCard}}
}
