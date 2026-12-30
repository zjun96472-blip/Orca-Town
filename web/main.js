import {start} from './scene.js'
import {pictureControls} from './graphics.js'
const $=s=>document.querySelector(s)
const el=(tag,text,cls='')=>{const e=document.createElement(tag);e.textContent=text;e.className=cls;return e}
const clickable=(name,fn,cls='row')=>{const e=el('button',name,cls);e.onclick=fn;return e}
const isolated=document.documentElement.dataset.service==='demo'
const demo={id:'DEMO-01',sender:'情报处',recipient:'服务器管家',time:'模拟日 · 09:30',
  project:'灯塔观测站（虚构）',source:'独立演示 · 虚构直连',waiting:'服务器管家确认',
  body:'灯塔的观测相册整理好了。请确认海港服务器还有足够空间，今晚就可以接收新照片。'}
const aside=$('aside'),content=$('#content'),status=$('#status'),send=$('#send'),history=$('#history')
let scene,local=false,busy=false,moving=false,current=demo,items=[],queue=[],label='模拟演示',revision=0
const salute=$('#salute'),score=$('#score')
const still=matchMedia('(prefers-reduced-motion: reduce)')
const graphics=pictureControls({
  release(){
    scene?.walk?.stop()
    if(document.pointerLockElement)document.exitPointerLock?.()
    stopTour()
  },
  change:options=>scene?.quality(options),
  capture:()=>scene?.capture()
})
function setSound(enabled,failed=false){
  score.setAttribute('aria-pressed',String(enabled))
  score.querySelector('use').setAttribute('href',enabled?'#sound':'#muted')
  score.title=failed?'原声暂时不可用，点此重试':(enabled?'静音':'开启焰火原声')+' · M'
  scene?.audio?.(enabled,()=>setSound(false,true))
}
function soundMode(){
  score.hidden=still.matches||!window.AudioContext
  if(score.hidden)setSound(false)
}
still.addEventListener('change',soundMode)
soundMode()
score.onclick=()=>{if(!score.hidden)setSound(score.getAttribute('aria-pressed')!=='true')}
function sync(){
  salute.disabled=!scene?.hasShow||busy||moving
  score.disabled=salute.disabled
  $('#demo').setAttribute('aria-pressed',!local)
  $('#local').setAttribute('aria-pressed',local)
  $('#demo').disabled=$('#local').disabled=busy||moving
  send.disabled=!scene||busy||moving
  $('#walkIn').disabled=!scene?.walk||busy||moving
  $('#journey').disabled=!scene?.visit||busy||moving
  if(scene&&!scene.walk)$('#walkIn').title='步行素材加载失败，请刷新后重试'
  history.hidden=!local||!items.length;history.disabled=moving||busy
  $('#send span').textContent=busy?'正在核验':moving?'送信途中':local?'手动刷新':'模拟送信'
}
function close(){
  ++revision;aside.hidden=true;content.replaceChildren();scene?.pause(false)
}
function open(stamp,title){
  scene?.endShow();stopTour();guide(false);photo(false);close();scene.pause(true)
  aside.hidden=false;$('#stamp').textContent=stamp
  content.append(el('h2',title));$('#close').focus({preventScroll:true})
}
async function request(action,data={}){
  if(isolated)throw new Error()
  const res=await fetch('/api/'+action,{method:'POST',cache:'no-store',redirect:'error',credentials:'same-origin',
    headers:{'Content-Type':'application/json','X-Town-Request':'local-ui'},body:JSON.stringify(data)})
  if(!res.ok)throw new Error()
  return res.json()
}
function when(item){
  return item===demo?item.time:new Date(item.time).toLocaleString('zh-CN',{hour12:false})
}
function detail(item=current,stamp=label){
  if(!item){
    if(items.length)return archive()
    status.textContent='先手动刷新，再选择一封历史来信。'
    return
  }
  const fake=item===demo
  open(stamp,'一封来信')
  const dl=el('dl','')
  for(let [k,v] of Object.entries({'发件人':item.sender,'收件人':item.recipient,'项目':item.project,'时间':when(item),'正等待':item.waiting,'来源':item.source,'编号':item.id})){
    dl.append(el('dt',k),el('dd',v))
  }
  content.append(dl)
  if(fake)content.append(el('div',item.body,'letter'),el('p','虚构示例 · 两位居民直接通信','note'))
  else{
    const rev=revision
    const show=clickable('查看脱敏原文',async()=>{
      show.disabled=true
      try{
        const result=await request('reveal',{id:item.id})
        if(revision!==rev)return
        show.replaceWith(el('div',result.text||'（空消息）','letter'))
      }catch{if(revision===rev)show.replaceWith(el('p','无法重新核验这封信，请关闭并刷新。'))}
    })
    content.append(show,el('p','仅本机显示，按规则遮盖常见凭据。消息为纯文本，关闭后移除。','note'))
    if(!moving)content.append(clickable('历史回放',()=>{close();deliver(item,'历史回放')},'primary'))
  }
}
function archive(){
  open('本机只读 · 手动刷新','历史来信')
  content.append(el('p','仅显示获准方向的本机记录。选择来信查看来源或回放。','note'))
  for(let item of items)content.append(clickable(item.sender+' → '+item.recipient+' · '+when(item),()=>detail(item,'历史来信')))
}
function deliver(item,tag){
  if(moving||!scene)return
  scene.endShow();stopTour();guide(false)
  if(!document.querySelector('[data-shot=home][aria-pressed=true]'))shot('post')
  current=item;label=tag;moving=true
  sync();status.textContent=tag+' · 点击邮车看信'
  scene.send(()=>{
    moving=false;sync();status.textContent=tag+' · 邮车已到达'
    if(queue.length)deliver(queue.shift(),'新增来信')
  })
}
function mode(isLocal){
  scene?.endShow();stopTour();guide(false);close()
  if(isLocal&&isolated){
    status.textContent='隔离演示已关闭本机收件接口。';return
  }
  local=isLocal;current=local?null:demo;items=[];queue=[]
  label=local?'本机历史':'模拟演示'
  status.textContent=local?'本机只读 · 仅手动刷新\n首次列为历史，点选后可回放。':''
  sync()
}
$('#demo').onclick=()=>mode(false)
$('#local').onclick=()=>mode(true)
$('#close').onclick=close
history.onclick=archive
send.onclick=async()=>{
  scene?.endShow();close()
  if(!local)return deliver(demo,'模拟演示')
  busy=true;sync()
  try{
    const batch=await request('refresh')
    items=batch.items
    current=items.find(it=>it.id===current?.id)||null
    queue=batch.new.map(id=>items.find(it=>it.id===id)).filter(Boolean)
    status.textContent='本机手动刷新 · '+(batch.initial?'首次历史 ':'已核验 ')+items.length+' 封'+
      (batch.window?'（最近 20 条内）':'')+'\n新增 '+queue.length+' 封'
    if(queue.length)deliver(queue.shift(),'新增来信')
  }catch{
    status.textContent='本机只读入口不可用，请稍后重试。'
  }finally{busy=false;sync()}
}
const directory=$('#directory'),places=$('#places'),tourStop=$('#tourStop'),restore=$('#restore')
const lots=[
  ['hall','章鱼市政厅','steward','项目管家'],
  ['college','天文学院','scholar','城院工作台管家'],
  ['bureau','侦探事务所','investigator','情报处'],
  ['atelier','建筑事务所','architect','小镇建筑师'],
  ['relay','海缆机房','network_engineer','服务器管家'],
  ['forge','齿轮工坊','mechanic','电脑性能管理'],
  ['studio','电脑工作室','developer','win 管家'],
  ['post','黄色邮车','tram','七路电车']
]
const sights={square:'广场鸟瞰',tide:'潮汐喷泉',sail:'港湾白帆',light:'莺角灯塔',dome:'观星台',
  feed:'卫星天线',engine:'蒸汽机',terminal:'笑脸电脑',coffee:'午后咖啡',paper:'晨报',watercolour:'街头画家',breakwater:'沿堤远望'}
const labels={home:'海湾全景',...sights}
let tour=null,night=false,wakeTimer
function icon(id){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  const use=document.createElementNS(svg.namespaceURI,'use')
  use.setAttribute('href','#'+id);svg.setAttribute('aria-hidden','true');svg.append(use)
  return svg
}
function preset(name,label,glyph){
  labels[name]=label
  const button=clickable(label,()=>choose(name),'')
  // Keep unique data-shot selectors on the four shortcuts, too.
  button.dataset.place=name
  if(glyph)button.prepend(glyph)
  return button
}
for(let [house,place,person,name] of lots){
  const group=el('div','','street-choice')
  group.append(preset(house,place,el('i','')),preset(person,name,icon(person==='tram'?'car':'person')))
  $('#inhabitants').append(group)
}
for(const [key,label] of Object.entries(sights))$('#extra').append(preset(key,label))
function guide(active){
  if(active){scene?.endShow();close();stopTour()}
  places.setAttribute('aria-expanded',active);directory.hidden=!active
  if(active)$('#dismiss').focus({preventScroll:true})
}
function wake(){
  if(restore.hidden)return
  document.body.classList.add('awake');clearTimeout(wakeTimer)
  wakeTimer=setTimeout(()=>document.body.classList.remove('awake'),1500)
}
function photo(active){
  if(active){guide(false);close();stopTour()}
  document.body.classList.toggle('print',active)
  restore.hidden=!active
  if(active)wake()
  else{clearTimeout(wakeTimer);document.body.classList.remove('awake')}
}
function shot(name){
  for(const b of document.querySelectorAll('[data-shot],[data-place]'))
    b.setAttribute('aria-pressed',(b.dataset.shot||b.dataset.place)===name)
  const listed=name&&!document.querySelector('nav [data-shot="'+name+'"]')
  places.setAttribute('aria-pressed',Boolean(listed))
  places.querySelector('span').textContent=listed&&innerWidth>=700?labels[name]:'逛小镇'
}
function choose(name,asTour=false){
  if(!scene)return
  scene.endShow(false)
  if(!asTour)stopTour()
  guide(false);close();scene.aim(name);shot(name)
  $('canvas').focus({preventScroll:true})
}
function stopTour(){
  clearTimeout(tour);tour=null;tourStop.hidden=true
}
function play(){
  const route=['square','hall','dome','atelier','investigator','tram','tide','relay','forge','developer','coffee','sail','light','home']
  let index=0
  function advance(){
    const view=route[index++]
    choose(view,true)
    tourStop.hidden=false
    tourStop.querySelector('span').textContent=labels[view]+'　·　结束游览'
    if(index<route.length)tour=setTimeout(advance,4460)
    else stopTour()
  }
  stopTour();advance()
}
function switchShow(on){
  salute.setAttribute('aria-pressed',on)
  salute.setAttribute('aria-label',on?'结束焰火':'海湾焰火')
  salute.querySelector('span').textContent=on?'结束':'焰火'
  salute.querySelector('use').setAttribute('href',on?'#stop':'#flare')
}
function celebrate(){
  if(salute.disabled)return
  if(salute.getAttribute('aria-pressed')==='true'){scene.endShow();return}
  close();stopTour();guide(false)
  if(scene.celebrate(()=>switchShow(false))){
    switchShow(true);if(!scene.walk?.active)shot('home')
    $('canvas').focus({preventScroll:true})
  }
}
salute.onclick=celebrate
function changeTime(){
  scene?.endShow()
  night=!night
  const button=$('#time')
  button.setAttribute('aria-pressed',night)
  button.querySelector('use').setAttribute('href',night?'#sun':'#moon')
  button.querySelector('span').textContent=night?'晨光':'黄昏'
  scene?.evening(night)
}
places.onclick=()=>guide(directory.hidden)
$('#dismiss').onclick=()=>{guide(false);places.focus({preventScroll:true})}
$('#playTour').onclick=play;tourStop.onclick=stopTour
$('#time').onclick=changeTime
$('#photo').onclick=()=>photo(true)
restore.onclick=()=>photo(false)
for(const b of document.querySelectorAll('nav [data-shot]'))b.onclick=()=>choose(b.dataset.shot)
$('#in').onclick=()=>{stopTour();guide(false);scene?.zoom(.8);shot(null)}
$('#out').onclick=()=>{stopTour();guide(false);scene?.zoom(1.25);shot(null)}
const walkButton=$('#walkIn')
const destinations=['#walk','#walk4k','#visits','#visits4k','#hall','#hall4k','#resident']
const walking=()=>Boolean(scene?.walk?.active)
function onFoot(card=false){
  if(walkButton.disabled||walking())return
  scene.endShow(false);stopTour();guide(false);close();photo(false)
  if(scene.enterWalk(card)){
    status.textContent=''
    shot(null)
  }
}
function leave(){
  if(!walking())return
  photo(false);scene.leaveWalk()
  shot('home')
  if(destinations.includes(location.hash))window.history.replaceState(null,'',location.pathname)
}
function card(){
  if(!walking()||scene.visit?.room||scene.visit?.busy)return
  scene.endShow(false);photo(false)
  scene.walk.portrait(!scene.walk.profile)
}
walkButton.onclick=()=>onFoot()
$('#leave').onclick=leave
$('#idCard').onclick=$('#atlas').onclick=card
$('#rescue').onclick=()=>{scene.endShow(false);scene.walk?.reset()}
function destination(){
  if(!scene)return
  if(!destinations.includes(location.hash))return
  const role=location.hash==='#resident'
  if(!walking())onFoot(role)
  else if(role!==scene.walk.profile)card()
  if(location.hash.startsWith('#visits'))showBook()
  else if(scene.visit?.journal)$('#visits').close()
  if(location.hash.startsWith('#hall')&&scene.visit?.room?.chapter.id!=='hall')scene.visit?.enter(0)
}
window.addEventListener('hashchange',destination)
function showBook(){
  if($('#journey').disabled||scene.walk.profile)return
  scene.endShow(false);stopTour();guide(false);close();photo(false)
  scene.visit.openJournal()
}
window.addEventListener('keydown',e=>{
  if(graphics.visible)return
  if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return
  if(e.code==='KeyK'&&!e.repeat&&!scene?.visit?.journal&&aside.hidden){e.preventDefault();scene?.capture();return}
  if(scene?.visit?.key(e))return
  if(e.code==='KeyJ'&&!e.repeat){e.preventDefault();showBook();return}
  if(e.code==='Comma'&&!e.repeat){e.preventDefault();graphics.open($('canvas'));return}
  if(walking()&&scene.walk.key(e))return
  if(e.repeat)return
  const key=e.key.toLowerCase()
  if(key==='p'||e.code==='KeyP'){
    e.preventDefault()
    if(walking())leave()
    else onFoot()
    return
  }
  if(key==='c'||e.code==='KeyC'){
    if(walking())card()
    else onFoot(true)
    return
  }
  if(walking()){
    if(e.code==='KeyR'){$('#rescue').click();return}
    if(e.key==='Home'){leave();return}
    if(e.key==='Escape'){
      if(!restore.hidden)photo(false)
      else if(salute.getAttribute('aria-pressed')==='true')scene.endShow()
      else leave()
      return
    }
  }else{
    if(e.key==='Escape'){scene?.endShow();guide(false);close();photo(false);stopTour()}
    if(e.key==='Home')choose('home')
    if(/^[1-7]$/.test(e.key))choose(lots[Number(e.key)-1][0])
  }
  if(key==='f')celebrate()
  if(key==='m'&&!score.hidden)score.click()
  if(key==='h')photo(restore.hidden)
  if(key==='l')changeTime()
})
window.addEventListener('pagehide',()=>{scene?.endShow();close();stopTour()})
document.addEventListener('visibilitychange',()=>{if(document.hidden){scene?.endShow();stopTour();if(local)close()}})
const canvas=$('canvas')
canvas.addEventListener('wheel',()=>{if(!walking()){stopTour();shot(null)}})
canvas.addEventListener('pointerdown',()=>{if(!walking()){stopTour();guide(false)}wake()})
canvas.addEventListener('pointermove',e=>{wake();if(e.buttons&&!walking())shot(null)})
document.addEventListener('pointermove',e=>{if(e.target===restore)wake()})
sync()
try{
  scene=await start($('canvas'),()=>{if(aside.hidden)detail();else close()},graphics,{
    prepare(){
      if(busy||moving||!scene?.walk||scene.walk.profile)return false
      scene.endShow(false);stopTour();guide(false);close();photo(false)
      if(!walking())onFoot()
      return walking()
    },
    finale(){
      if(walking())leave()
      celebrate()
    }
  })
  $('#journey').onclick=showBook
  $('#loading').hidden=true;scene.evening(night);shot('home');sync()
  if(isolated)window.townTest=scene.metrics
  destination()
}catch(e){
  $('#loading').textContent='场景未能加载，请确认已启用 WebGL 2 后刷新。'
  if(isolated)console.error(e)
}
