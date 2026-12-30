import {chapters} from './chapters.js'
import {interior} from './interiors.js'
import {dialogue} from './dialogue.js'
import {roomPath} from './ground.js'

const $=q=>document.querySelector(q)
const focus=el=>el.focus({preventScroll:true})
const tag=(name,text,cls='')=>{
  const e=document.createElement(name)
  e.textContent=text;e.className=cls
  return e
}
function icon(name){
  const ns='http://www.w3.org/2000/svg'
  const svg=document.createElementNS(ns,'svg'),use=document.createElementNS(ns,'use')
  use.setAttribute('href','#'+name);svg.setAttribute('aria-hidden','true');svg.append(use)
  return svg
}
const store='orca.harbour.visits.v1'
function readBook(){
  let data
  try{data=JSON.parse(localStorage.getItem(store))}catch{}
  return {voice:data?.voice!==false,
    effects:data?.effects!==false,
    replies:chapters.map((_,i)=>[0,1].includes(data?.replies?.[i])?data.replies[i]:-1),
    items:chapters.map((_,i)=>data?.items?.[i]===true),
    notes:chapters.map((_,i)=>Number(data?.notes?.[i])&7)}
}
const count=list=>list.filter(Boolean).length
const chapterNumber=i=>'0'+(i+1)
const instruction='走近主人或展品，按 E 或点提示互动。'

export function visits({walk,renderer,camera,canvas,contact,environment,reduced,quality,dusk,prepare,finale,hasShow}){
  const book=readBook(),voice=dialogue(),journal=$('#visits'),threshold=$('#threshold')
  const story=$('#story'),indoors=$('#indoors'),memory=$('#memory'),action=$('#roomAction')
  const answers=$('#answers'),buttons=[...answers.querySelectorAll('button')]
  const next=$('#advance'),pause=$('#pauseStory'),meter=$('#storyProgress i')
  const journey=$('#journey'),indoorLabel=$('.indoorLabel')
  const invitation=$('#finale')
  const portraits=[]
  let active=null,loading=null,shot=null,index=-1,opening=false,paused=false
  let target=null,timer=0,writable=true,manual=false,sid=0,preparing=null
  const discover=$('#discover'),spots=$('#landmarks')
  let pointer=null,pins=false
  const total=()=>count(book.replies.map(n=>n!==-1))
  function save(){
    try{localStorage.setItem(store,JSON.stringify(book))}catch{writable=false}
    update()
  }
  function update(){
    $('#visitCount').textContent=total()+'/7'
    $('#memoryCount').textContent=(writable?'':'仅本次 · ')+'故事 '+total()+'/7　纪念物 '+count(book.items)+'/7'
    for(const button of [$('#storyVoice'),$('#journalVoice')]){
      button.setAttribute('aria-pressed',String(book.voice))
      button.querySelector('use').setAttribute('href',book.voice?'#sound':'#muted')
    }
    $('#journalVoice span').textContent=book.voice?'普通话配音开':'普通话配音关'
    $('#storyVoice').title=(book.voice?'关闭配音':'开启配音')+' · M'
    $('#effects').setAttribute('aria-pressed',String(book.effects))
    $('#effects use').setAttribute('href',book.effects?'#sound':'#muted')
    $('#effects').title=(book.effects?'关闭物件音效':'开启物件音效')+' · M'
    $('#voiceStatus').hidden=!book.voice||!voice.missing
    $('#voiceStatus').textContent='配音暂时不可用 · 正在播放字幕'
    if(active)progress()
  }
  update()
  function toggleVoice(){book.voice=!book.voice;voice.volume(book.voice);save()}
  $('#storyVoice').onclick=$('#journalVoice').onclick=toggleVoice
  $('#effects').onclick=()=>{
    book.effects=!book.effects
    if(!book.effects)voice.hush()
    save()
  }
  function openJournal(){
    if(loading||preparing||shot||journal.open||walk.profile)return
    if(document.body.classList.contains('print'))$('#restore').click()
    walk.stop();walk.unlock();walk.clear()
    const list=$('#visitList')
    list.replaceChildren()
    chapters.forEach((c,i)=>{
      const card=tag('button','','entry'),text=tag('span','','caption'),seal=tag('span','','seal')
      card.dataset.room=c.id
      card.style.setProperty('--accent',c.accent)
      const complete=book.replies[i]!==-1
      card.classList.toggle('complete',complete)
      if(!portraits[i]){
        const portrait=portraits[i]=new Image()
        portrait.alt='';portrait.src='./rooms/'+c.id+'.jpg'
        portrait.addEventListener('error',()=>{
          portraits[i]=null
          portrait.replaceWith(icon(c.icon))
        },{once:true})
      }
      seal.append(portraits[i])
      const meta=tag('small',chapterNumber(i)+'　'+c.name)
      const progress=book.items[i]?c.keepsake:complete?'已听完':'进屋参观'
      const byline=tag('span',c.host,'owner')
      byline.append(tag('span',progress,'record'))
      text.append(meta,tag('b',c.title),byline)
      card.append(seal,text,icon('chevron'))
      card.title=complete?'上次选择 · '+c.options[book.replies[i]]:c.room+' · '+c.role
      card.onclick=()=>{journal.close();enter(i)}
      list.append(card)
    })
    invitation.hidden=!hasShow
    invitation.disabled=total()<7
    invitation.querySelector('span span').textContent=total()<7?'再听 '+(7-total())+' 段故事解锁':'前往海湾 · 放焰火'
    list.append(invitation)
    journal.showModal()
    journal.scrollTop=0
    journey.setAttribute('aria-expanded','true')
    focus($('#closeVisits'))
  }
  journal.addEventListener('click',e=>{
    if(e.target!==journal)return
    const r=journal.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)journal.close()
  })
  journal.addEventListener('close',()=>{
    journey.setAttribute('aria-expanded','false')
    if(!shot&&!loading)focus(canvas)
  })
  $('#closeVisits').onclick=()=>journal.close()
  invitation.onclick=()=>{journal.close();exit();finale()}
  indoorLabel.onclick=openJournal
  function curtains(visible){
    threshold.hidden=!visible
    document.body.classList.toggle('entering',visible)
    if(visible)focus($('#returnOutside'))
  }
  function stage(on){
    document.body.classList.toggle('narrating',on)
    story.hidden=!on;indoors.hidden=on||!active
    walk.cinematic(on)
    active?.explore.mark(null)
    action.hidden=memory.hidden=true;target=null;timer=0
  }
  function speak(line){
    const {lines,breaks}=active.chapter,words=lines[line]
    const [at,stop]=breaks?.[line]??[Infinity,'']
    const cut=stop?words.indexOf(stop)+1:0
    shot={line,time:0,progress:0,choosing:false,at,rest:cut?words.slice(cut):''}
    $('#subtitle').textContent=cut?words.slice(0,cut):words
    answers.hidden=true;next.hidden=pause.hidden=false
    next.querySelector('span').textContent=line===2?'选择回应':line>2?'自由探索':'下一句'
    for(const b of buttons)b.disabled=true
    paused=manual=false
    setPause(document.hidden)
    voice.speak(line)
    if(paused)voice.pause(true)
    showProgress()
    focus(story)
  }
  function showProgress(){
    const n=Math.min(3,shot.line)
    meter.style.transform='scaleX('+((n+shot.progress)/4)+')'
  }
  function setPause(on){
    if(!shot||shot.choosing)return
    paused=on;voice.pause(on)
    pause.setAttribute('aria-label',on?'继续播放':'暂停')
    pause.title=(on?'继续播放':'暂停')+' · 空格'
    pause.querySelector('use').setAttribute('href',on?'#play':'#pause')
    story.classList.toggle('paused',on)
  }
  function togglePause(){manual=!paused;setPause(manual)}
  function talkButton(){
    const replay=book.replies[index]!==-1
    $('#restartStory span').textContent=replay?'重听故事':'和'+active.chapter.host+'交谈'
    $('#restartStory use').setAttribute('href',replay?'#rewind':'#person')
    $('#restartStory').title=(replay?'重听故事':'和主人交谈')+' · T'
  }
  async function begin(){
    if(!active||loading||preparing||shot)return
    // The visitor owns the room. Only an explicit conversation starts a cut
    // or creates an audio context, including on first entry.
    const c=active.chapter
    voice.hush()
    walk.stop();walk.unlock()
    if(document.body.classList.contains('print'))$('#restore').click()
    if(!voice.ready){
      const task=preparing=new AbortController()
      $('#restartStory span').textContent='准备对白…'
      const deadline=setTimeout(()=>task.abort(),8000)
      await voice.prepare(c.id,book.voice,task.signal)
      clearTimeout(deadline)
      if(preparing!==task)return
      preparing=null
      talkButton()
      update()
    }else if(book.voice)voice.unlock()
    stage(true)
    $('.sceneTop small').textContent='第八盏灯　/　'+chapterNumber(index)+'　'+c.name
    $('.sceneTop b').textContent=c.title
    $('#speaker').textContent=c.host+'　·　'+c.role
    camera.clearViewOffset()
    speak(0)
  }
  function question(){
    voice.stop()
    shot.choosing=true;shot.progress=1
    // Advancing early should still show the question, not its preamble.
    if(shot.rest)$('#subtitle').textContent=shot.rest
    shot.time=voice.duration
    next.hidden=pause.hidden=true
    answers.hidden=false
    buttons.forEach((b,i)=>{
      b.replaceChildren(tag('kbd',String(i+1)),tag('span',active.chapter.options[i]))
      b.disabled=false
    })
    showProgress();focus(story)
  }
  function answer(i){
    if(!shot?.choosing)return
    book.replies[index]=i;save()
    active.react(i)
    speak(3+i)
  }
  function notice(title,text,duration=5){
    memory.querySelector('b').textContent=title
    memory.querySelector('p').textContent=text
    timer=duration;memory.hidden=false
  }
  function finish(skipped=false){
    if(!shot)return
    const done=shot.line>2
    shot=null;paused=manual=false;voice.stop()
    stage(false)
    talkButton()
    const c=active.chapter,complete=done&&!skipped
    notice(complete?'你选择了「'+c.options[book.replies[index]]+'」':'继续参观 · '+c.room,
      (complete&&total()===7?'七段故事已集齐，打开居民手册可点亮第八盏灯。':
        '靠近展品可以「'+c.item+'」。')+' '+(skipped?'按 T 可以随时重听。':'按 E 或点提示互动。'),5.4)
  }
  function advance(){
    if(!shot||shot.choosing)return
    if(shot.line<2)speak(shot.line+1)
    else if(shot.line===2){setPause(false);question()}
    else finish()
  }
  $('#skipStory').onclick=()=>finish(true)
  next.onclick=advance
  buttons.forEach((b,i)=>b.onclick=()=>answer(i))
  pause.onclick=togglePause
  $('#restartStory').onclick=begin
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)voice.hush()
    if(shot&&!shot.choosing)setPause(document.hidden||manual)
  })
  async function enter(i){
    const c=chapters[i]
    if(!c||shot||loading||!prepare())return
    if(active)exit()
    index=i
    walk.stop();walk.unlock();walk.clear()
    const ticket=++sid,controller=new AbortController()
    const {signal}=controller
    loading=controller
    $('#threshold use').setAttribute('href','#'+c.icon)
    $('#threshold strong').textContent=c.room
    $('#threshold span').textContent='正在推开'+c.name+'的门…'
    curtains(true)
    let loaded
    try{
      loaded=await interior(c,{renderer,environment,contact,camera,reduced,signal,dusk})
      if(ticket!==sid){loaded.dispose();return}
      loaded.quality(quality())
      walk.inside(loaded.world,loaded.field,c)
      active=loaded
      if(book.items[i]||book.replies[i]!==-1)active.react(book.replies[i],book.items[i],true)
      walk.award(i)
      indoorLabel.querySelector('use').setAttribute('href','#'+c.icon)
      indoorLabel.querySelector('small').textContent=c.name+'　/　'+c.host
      indoorLabel.querySelector('b').textContent=c.room
      document.body.classList.add('inside')
      setPins(false);buildPins()
      update();talkButton()
      // Draw the first frame under the veil so shader compilation never
      // consumes the opening sentence or flashes the previous street.
      opening=true
    }catch(e){
      if(ticket!==sid)return
      controller.abort()
      voice.clear()
      if(loaded){walk.outside();loaded.dispose();active=null}
      $('#threshold span').textContent='房间暂时打不开，回到街上可以再试。'
      if(document.documentElement.dataset.service==='demo')console.warn('Room unavailable',c.id,e.message)
    }
  }
  function revealed(){
    if(!opening)return
    loading=null;opening=false
    curtains(false);stage(false)
    const c=active.chapter
    const way=matchMedia('(any-pointer:coarse)').matches?'点地面或推摇杆走动':'点地面或用 WASD 走动'
    notice('自由参观 · '+c.room,way+'，拖动环顾。点「探索」找线索，点'+c.host+'交谈。',6)
  }
  function exit(){
    if(!loading&&!active)return
    ++sid;loading?.abort();loading=null;opening=false
    preparing?.abort();preparing=null
    curtains(false);voice.clear()
    shot=null;paused=manual=false
    document.body.classList.remove('inside','narrating')
    story.hidden=indoors.hidden=memory.hidden=action.hidden=true
    spots.replaceChildren();pointer=null
    if(active){
      walk.outside()
      active.dispose()
      active=null
      renderer.shadowMap.needsUpdate=true
    }
    target=null;timer=0;index=-1
    focus(canvas)
  }
  $('#returnOutside').onclick=$('#returnStreet').onclick=exit

  function found(key){
    return key==='item'?book.items[index]:key==='talk'?book.replies[index]!==-1:
      key.startsWith('note')&&Boolean(book.notes[index]&(1<<Number(key[4])))
  }
  function progress(){
    const n=active.explore.spots.filter(s=>s.key!=='talk'&&found(s.key)).length
    discover.querySelector('span').textContent='探索 '+n+'/4'
    for(const b of spots.children)b.classList.toggle('seen',found(b.dataset.key))
  }
  function setPins(on){
    pins=on;spots.hidden=!on
    discover.setAttribute('aria-pressed',String(on))
    discover.title=(on?'收起探索提示':'显示可查看的位置')+' · Q'
  }
  function buildPins(){
    for(const s of active.explore.spots){
      if(s.key==='exit')continue
      const b=tag('button','','pin')
      b.dataset.key=s.key
      b.append(icon(s.key==='talk'?'person':s.key==='item'?active.chapter.icon:'search'),tag('span',s.label))
      b.onclick=()=>interact(s)
      b.hidden=true
      spots.append(b)
      s.pin=b
    }
  }
  discover.onclick=()=>{
    setPins(!pins)
    memory.hidden=true;timer=0
    if(pins)project()
  }
  function project(){
    camera.updateMatrixWorld()
    const w=canvas.clientWidth,h=canvas.clientHeight
    const used=[]
    for(const s of active.explore.spots){
      if(!s.pin)continue
      const p=s.at.clone()
      p.y=s.top
      p.project(camera)
      const x=(1+p.x)*w*.5,y=(1-p.y)*h*.5
      s.pin.hidden=p.z>1||p.z<0||x<17||x>w-17||y<60||y>h-66||
        used.some(([u,v])=>Math.abs(u-x)<(w<690?42:134)&&Math.abs(v-y)<39)
      if(!s.pin.hidden){
        used.push([x,y])
        const margin=w<690?22:77
        s.pin.style.left=Math.round(Math.max(margin,Math.min(w-margin,x)))+'px'
        s.pin.style.top=Math.round(y)+'px'
      }
    }
  }
  function prompt(){
    const {x,z,yaw}=walk.position
    const dx=Math.sin(yaw),dz=-Math.cos(yaw)
    let best=Infinity,pick=null
    for(const s of active.explore.spots){
      const {at:{x:u,z:v},reach}=s
      const d=Math.hypot(u-x,v-z)
      if(d>reach)continue
      const facing=(dx*(u-x)+dz*(v-z))/Math.max(d,.001)
      if(s.key==='exit'&&dz<.15)continue
      if(facing<.14&&d>.93)continue
      const score=d/reach-.45*facing
      if(score<best){pick=s;best=score}
    }
    if(pick===target)return
    target=pick;action.hidden=!pick
    if(pick)action.querySelector('span').textContent=pick.label
  }
  function interact(s=target){
    if(!active||shot||loading||preparing)return
    walk.stop()
    if(s?.key==='exit')exit()
    else if(s?.key==='talk')begin()
    else if(s?.key==='item'){
      const c=active.chapter
      const held=book.items[index]
      book.items[index]=true;save()
      active.react(book.replies[index],true)
      if(book.effects){
        const {x,z,yaw}=walk.position
        const dx=s.at.x-x,dz=s.at.z-z,d=Math.max(.2,Math.hypot(dx,dz))
        voice.sound(c.id,(dx*Math.cos(yaw)+dz*Math.sin(yaw))*.69/d,Math.min(.87,1.61/(1+.29*d)))
      }
      notice((held?'再看一眼':'获得纪念物')+' · '+c.keepsake,c.discover,7.4)
    }else if(s?.text){
      book.notes[index]|=1<<Number(s.key[4]);save()
      notice(s.label,s.text,8)
    }else notice(active.chapter.room,instruction,3.5)
  }
  action.onclick=()=>interact()
  canvas.addEventListener('pointerdown',e=>{
    if(!active||shot||loading||preparing||document.pointerLockElement||e.button!==0||!e.isPrimary)return
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY}
  })
  canvas.addEventListener('pointermove',e=>{
    if(pointer?.id===e.pointerId&&Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)>7)pointer=null
  })
  canvas.addEventListener('pointercancel',()=>{pointer=null})
  canvas.addEventListener('pointerup',e=>{
    if(pointer?.id!==e.pointerId)return
    pointer=null
    if(!active||shot||loading||preparing||document.body.classList.contains('print'))return
    const rect=canvas.getBoundingClientRect()
    const hit=active.explore.pick(2*(e.clientX-rect.x)/rect.width-1,1-2*(e.clientY-rect.y)/rect.height)
    if(hit?.spot){interact(hit.spot);return}
    if(!hit?.floor)return
    const path=roomPath(active.field,active.chapter.size,walk.position,hit.floor,.8)
    walk.go(path)
    if(!path)notice('这里过不去','试试旁边的空地。',2.5)
    else{memory.hidden=true;timer=0}
  })

  function key(e){
    const code=e.code
    if(journal.open){
      if(code==='KeyJ'&&!e.repeat){e.preventDefault();journal.close()}
      return true
    }
    if(loading||preparing){
      if(code==='Escape'){e.preventDefault();exit()}
      return true
    }
    if(shot){
      if(code==='Tab'){
        const controls=[...story.querySelectorAll('button')].filter(b=>b.getClientRects().length)
        const current=controls.indexOf(document.activeElement)
        const k=current<0?(e.shiftKey?controls.length-1:0):(current+(e.shiftKey?-1:1)+controls.length)%controls.length
        focus(controls[k]);e.preventDefault();return true
      }
      if(['Space','Enter'].includes(code)&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible'))return true
      e.preventDefault()
      if(e.repeat)return true
      if(code==='Escape')finish(true)
      else if(code==='KeyM')toggleVoice()
      else if(code==='Space'&&!shot.choosing)togglePause()
      else if(code==='KeyE'||code==='Enter')advance()
      else if(['Digit1','Numpad1'].includes(code))answer(0)
      else if(['Digit2','Numpad2'].includes(code))answer(1)
      return true
    }
    if(!active)return false
    if(document.body.classList.contains('print')&&code==='Escape')return false
    if(code==='Escape'&&document.pointerLockElement)return false
    if(['KeyC','KeyF','Digit1','Digit2'].includes(code))return true
    if(!['KeyE','KeyT','KeyQ','KeyM','Escape'].includes(code))return false
    e.preventDefault()
    if(!e.repeat){
      if(code==='Escape')exit()
      else if(code==='KeyT')begin()
      else if(code==='KeyM')$('#effects').click()
      else if(code==='KeyQ')discover.click()
      else interact()
    }
    return true
  }
  function frame(dt){
    if(opening){walk.frame(0,false);return active.frame(0,null,0)}
    if(shot&&!paused&&!shot.choosing){
      shot.time=voice.time
      shot.progress=Math.min(1,shot.time/voice.duration)
      if(shot.rest&&shot.time>=shot.at){
        $('#subtitle').textContent=shot.rest
        shot.rest=''
      }
      showProgress()
      if(shot.progress>=1)advance()
    }
    if(!shot){
      walk.frame(dt,false)
      active.explore.mark(walk.destination)
      if(pins)project()
      if(timer>0&&(timer-=dt)<=0)memory.hidden=true
      prompt()
    }
    return active.frame(paused?0:dt,shot,voice.mouth(),voice.effectTime)
  }
  function metrics(){
    return {id:active?.chapter.id||null,loading:!!loading,preparing:!!preparing,playing:!!shot,line:shot?.line??-1,
      progress:shot?.progress??0,choosing:!!shot?.choosing,paused,near:target?.key||null,stories:total(),
      notes:[...book.notes],destination:walk.destination||null,pins,
      replies:[...book.replies],items:[...book.items],voice:book.voice,audio:voice.ready,
      audible:voice.audible,effect:voice.effect,time:voice.time,duration:voice.duration,...active?.stats}
  }
  return {enter,exit,frame,key,revealed,metrics,openJournal,
    get room(){return active},get busy(){return !!loading||!!shot},
    get playing(){return !!shot&&!paused&&!shot.choosing},get journal(){return journal.open}}
}
