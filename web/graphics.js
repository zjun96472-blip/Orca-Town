// Preferences are local to this browser origin, separate from stamps and mail.
const storageKey='orca.harbour.picture.v1'
const initial={mode:'auto',limit:0,scale:100,idle:true,shadows:true,hud:false}
const modes={
  auto:[30,'根据实际帧率自动调整清晰度，适合日常游览。'],
  eco:[24,'减少像素和镜头特效，适合轻薄本和电池供电。'],
  balanced:[30,'保留景深和灯光，兼顾画面细节与耗电量。'],
  original:[60,'保留原版光影和抗锯齿，适合高性能设备拍照。'],
  cinema:[24,'16∶9 满清晰度下渲染 3840 × 2160。按窗口比例取景，适合独立显卡。']
}
const levels={
  lean:{label:'轻量',pixels:[360000,320000],ratio:[.8,.8],shadow:0,ao:0,samples:0},
  eco:{label:'省电',pixels:[590000,520000],ratio:[1,1],shadow:1024,ao:0,samples:0},
  balanced:{label:'均衡',pixels:[1440000,1280000],ratio:[1.35,1.25],shadow:2048,ao:5,samples:0},
  original:{label:'原画',pixels:[2460000,1780000],ratio:[1.7,1.55],shadow:4096,ao:11,samples:4},
  cinema:{label:'电影',pixels:[9216000,9216000],ratio:[Infinity,Infinity],shadow:4096,ao:14,samples:4}
}
export function bufferSize(q,w,h,walking,dpr,maxSide){
  const i=Number(walking)
  const density=q.mode==='cinema'?3840/Math.max(w,h):Math.min(dpr,q.ratio[i])
  const ratio=Math.min(density,Math.sqrt(q.pixels[i]/(w*h)),maxSide/Math.max(w,h))*q.scale
  const pixels=d=>Math.max(1,Math.floor(d*ratio+.00001))
  return [pixels(w),pixels(h)]
}
const adaptive=['lean','eco','balanced']
export function preferences(stored){
  const v={...initial}
  if(!stored)return v
  if(Object.hasOwn(modes,stored.mode)&&typeof stored.mode==='string')v.mode=stored.mode
  if([0,24,30,60].includes(stored.limit))v.limit=stored.limit
  if(Number.isInteger(stored.scale)&&stored.scale>=50&&stored.scale<=100&&stored.scale%5===0)v.scale=stored.scale
  for(const key of ['idle','shadows','hud'])if(typeof stored[key]==='boolean')v[key]=stored[key]
  return v
}
export function qualityPolicy(onChange,limited=false){
  let prefs=initial,step=2,bad=0,good=0,cooldown=0
  function current(){
    const requested=prefs.mode==='auto'?adaptive[step]:prefs.mode
    const mode=limited&&levels[requested].ao?'eco':requested
    const preset=levels[mode]
    return {...preset,mode,limited,shadow:prefs.shadows?preset.shadow:0,
      cap:prefs.limit||modes[prefs.mode][0],scale:prefs.scale/100,idle:prefs.idle,
      adaptive:prefs.mode==='auto'}
  }
  function edit(p){
    if(p.mode!==prefs.mode||p.limit!==prefs.limit||p.scale!==prefs.scale){
      step=2;bad=good=cooldown=0
    }
    prefs={...p}
    onChange(current())
  }
  // Only grade sustained foreground performance. Slow launch, shader recompiles
  // and the intentional idle throttle should never lower the picture quality.
  function sample(fps,active){
    const v=current()
    if(!v.adaptive||!active){good=bad=0;return}
    if(cooldown){cooldown--;return}
    const target=v.cap
    bad=fps<target*.8?bad+1:0
    good=fps>target*.94?good+1:0
    if(bad>=2&&step>0){step--;cooldown=3}
    else if(good>=12&&step<(limited?1:2)){step++;cooldown=6}
    else return
    good=bad=0
    onChange(current())
  }
  return {current,edit,sample}
}

export function pictureControls({release,change,capture}){
  const $=s=>document.querySelector(s)
  const dialog=$('#graphics'),button=$('#settings'),hud=$('#fpsHud')
  const save=$('#saveNotice')
  const choices=[...dialog.querySelectorAll('input[name=quality]')]
  const cap=$('#frameCap'),scale=$('#renderScale'),idle=$('#idleSaver')
  const shadow=$('#castShadows'),display=$('#showFps')
  let value=preferences(),lastStats=null,opener=null
  try{value=preferences(JSON.parse(localStorage.getItem(storageKey)))}catch{}
  // A direct presentation link opens in 4K without replacing the visitor's
  // everyday settings unless they make an explicit change in this panel.
  let everyday=null
  function followLink(){
    if(['#walk4k','#visits4k','#hall4k'].includes(location.hash)){
      everyday??=value
      value={...value,mode:'cinema',limit:0,scale:100,shadows:true}
      save.textContent='本次使用 4K'
    }else if(everyday){
      value=everyday;everyday=null
      save.textContent='设置自动保存'
    }else return
    sync(false)
    change(value)
  }
  function update(stats){
    if(!stats)return
    lastStats=stats
    const rate=stats.fps>0?String(Math.round(stats.fps)):'—'
    const label=stats.idle?'闲置':stats.label
    if(dialog.open){
      $('#liveFps').textContent=rate
      $('#livePixels').textContent=stats.px.join(' × ')
      $('#liveLevel').textContent=label
      if(stats.limited)$('#pictureTip').textContent='设备仅支持轻量光影，已自动使用兼容画面。'
    }
    $('#saveStill').hidden=stats.mode!=='cinema'
    if(value.hud)hud.querySelector('span').textContent=rate+' 帧/秒 · '+label
  }
  function sync(persist){
    for(const c of choices)c.checked=c.value===value.mode
    const [fps,tip]=modes[value.mode]
    $('#pictureTip').textContent=tip
    cap.options[0].textContent='随画质 · '+fps+' 帧/秒'
    cap.value=String(value.limit)
    idle.checked=value.idle
    display.checked=value.hud
    hud.hidden=!value.hud
    shadow.checked=value.shadows
    scale.value=value.scale
    $('#scaleValue').value=value.scale+'%'
    if(persist){
      everyday=null
      try{
        localStorage.setItem(storageKey,JSON.stringify(value))
        save.textContent='已保存到本机'
      }catch{save.textContent='仅本次有效'}
      change(value)
    }
    update(lastStats)
  }
  sync(false)
  followLink()
  window.addEventListener('hashchange',followLink)
  dialog.addEventListener('change',e=>{
    if(!e.target.matches('input,select'))return
    const mode=choices.find(c=>c.checked).value
    if(mode==='cinema'&&value.mode!=='cinema'){scale.value='100';cap.value='0'}
    value=preferences({mode,limit:Number(cap.value),
      scale:Number(scale.value),idle:idle.checked,shadows:shadow.checked,hud:display.checked})
    sync(true)
  })
  scale.oninput=()=>{$('#scaleValue').value=scale.value+'%'}
  $('#defaults').onclick=()=>{value=preferences();sync(true);save.textContent=save.textContent==='仅本次有效'?'仅本次有效':'已恢复默认'}
  function open(trigger=button){
    if(dialog.open)return
    opener=trigger
    release()
    button.setAttribute('aria-expanded','true')
    dialog.showModal()
    dialog.scrollTop=0
    choices.find(c=>c.checked).focus({preventScroll:true})
    update(lastStats)
  }
  function close(){dialog.close()}
  button.onclick=()=>open()
  $('#saveStill').onclick=()=>{close();capture()}
  $('#applyGraphics').onclick=$('#closeGraphics').onclick=close
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return
    const r=dialog.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()
  })
  dialog.addEventListener('close',()=>{
    button.setAttribute('aria-expanded','false')
    if(opener?.isConnected)opener.focus({preventScroll:true})
    else $('canvas').focus({preventScroll:true})
  })
  return {open,update,get value(){return value},get visible(){return dialog.open}}
}
