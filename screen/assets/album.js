'use strict'
const plates=[
  ['home','海湾晨光','从帆船向岸上看，钟楼和海螺喷泉标出了广场的中心。'],
  ['blue-home','华灯初上','同一片海湾，太阳沉向莺角，冷蓝的水光映着暖黄的拱窗。'],
  ['square','罗盘广场','八角罗盘铺地把喷泉围在中央，七路电车沿弧形轨道穿过广场。'],
  ['hall','章鱼市政厅','铜绿钟塔、蓝金旗帜，门楣上还有一只珊瑚粉章鱼。'],
  ['college','天文学院','藤花爬过红砖拱窗，屋顶的观测缝朝着海湾。'],
  ['bureau','侦探事务所','沿着深绿转角橱窗，找一找黄铜放大镜招牌和红色邮筒。'],
  ['atelier','建筑事务所','两片锯齿形天窗为画室引光。楼下的橱窗陈列着市政厅缩尺模型。'],
  ['relay','海缆机房','蓝色玻璃后面是机柜和指示灯，散热设备与卫星天线设在屋顶。'],
  ['forge','齿轮工坊','大门向两边敞开，露出铜制压力罐、管线和机床。'],
  ['studio','海滨电脑工作室','一楼卖咖啡，二楼有临海工位，抬头能看见屋顶的笑脸电脑。'],
  ['steward','项目管家','手提公文包，西装翻领上别着和门楣相配的章鱼徽章。'],
  ['scholar','城院工作台管家','方帽垂着金流苏，怀里抱着一册烫金星图。'],
  ['investigator','情报处','格纹猎鹿帽、红围巾和放大镜，台阶旁还守着一只白猫。'],
  ['architect','小镇建筑师','贝雷帽、圆框眼镜、比例尺和成卷的图纸。'],
  ['network_engineer','服务器管家','橙色安全帽下戴着护目镜，手里拿着对讲机。'],
  ['mechanic','电脑性能管理','工装裤上有金属扣，扳手与护目镜都已备好。'],
  ['developer','win 管家','戴着蓝色耳机，在玻璃栏杆后展示一台便携电脑。'],
  ['post','黄色邮车','信封上的红色封蜡与车身侧线相呼应。信件只在交互版里打开。'],
  ['tram','七路电车','绿色车厢配奶油色窗框，车顶的菱形受电弓用细杆连接。'],
  ['tide','潮汐喷泉','海湾精灵举起金色贝壳，八组水柱落回花坛之间的水池。'],
  ['sail','白帆号','两面有弧度的船帆兜住海风，红白救生圈挂在船尾。'],
  ['light','莺角灯塔','穿过港湾，红白灯塔和守塔人的小屋立在同一块礁石上。'],
  ['coffee','一杯咖啡','遮阳伞下，两只杯子、一块点心，背后就是咖啡吧台。'],
  ['paper','晨报','长椅上的读报人背靠工坊，旁边停着一辆载花的自行车。'],
  ['watercolour','海边写生','画架上的红白条纹正是对岸的莺角灯塔。'],
  ['dome','圆顶观星台','望远镜从分片穹顶中伸出，镜筒上有黄铜箍与蓝色镜片。'],
  ['feed','屋顶天线','近看抛物面、支撑杆和散热风扇。'],
  ['engine','黄铜与蒸汽','铜管绕过压力表，红色指针和表盘刻度都由独立几何构成。'],
  ['terminal','屋顶的笑脸','键盘、散热槽和一张由像素拼出的笑脸。'],
  ['breakwater','沿堤远望','穿过铁栏、系船环和石拱，海浪在脚下碎成白色泡沫。']
]
const english={
  home:['First Light','From the deck of a sailboat, look for the clock tower and the shell fountain at the heart of the square.'],
  'blue-home':['Blue Hour','The sun sinks behind Warbler Point. Amber light spills from the arched windows onto the blue of the bay.'],
  square:['Compass Square','Tram No. 7 curves around the eight-point compass set into the paving by the fountain.'],
  hall:['Town Hall','Above the door, a coral octopus keeps watch beneath a copper-green clock tower and blue-and-gold flags.'],
  college:['The Academy','Vines climb the red brick arches. A narrow opening in the dome faces the bay.'],
  bureau:['The Agency','Follow the green shopfront around the corner to a brass magnifying glass and a red letter box.'],
  atelier:['Atelier','Twin skylights bring daylight to the drafting tables. A model of Town Hall sits in the window below.'],
  relay:['Cable Station','Rows of server lights blink behind blue glass. The cooling fans and satellite dish share the roof.'],
  forge:['Gear Works','Through the open doors, copper pipes curl around a pressure tank and the workshop machinery.'],
  studio:['The Studio','Coffee at street level, a sea view upstairs and a smiling computer on the roof.'],
  steward:['The Steward','The tiny octopus on his lapel matches the one above the doors of Town Hall.'],
  scholar:['The Scholar','A gold tassel hangs from a square cap. Under one arm is a star atlas stamped in gold.'],
  investigator:['The Detective','A checked deerstalker, a red scarf and a magnifying glass. A white cat stands guard by the steps.'],
  architect:['The Architect','A beret, round glasses, a scale ruler and a roll of plans.'],
  network_engineer:['The Engineer','Safety goggles sit just below the orange hard hat. A radio is ready in hand.'],
  mechanic:['The Mechanic','Metal clasps catch the light on a pair of overalls. Goggles and a wrench are within reach.'],
  developer:['The Developer','Behind the glass railing, a resident in blue headphones shows off a laptop.'],
  post:['The Post Van','The red wax seal on the envelope matches the stripe on the van.'],
  tram:['Tram No. 7','A slender diamond of metal rises above the green carriage and cream window frames.'],
  tide:['The Fountain','A golden shell crowns the fountain. Eight jets arc back into the pool between the flower beds.'],
  sail:['White Sail','Two sails fill with sea air. A red and white lifebuoy hangs from the stern.'],
  light:['Warbler Point','Across the harbour, a striped lighthouse and the keeper’s cottage stand together on a rocky outcrop.'],
  coffee:['Café Terrace','Under the parasol, two cups and a pastry wait by the coffee counter.'],
  paper:['Morning News','A reader settles in on a bench outside the workshop. A bicycle with a basket of flowers stands nearby.'],
  watercolour:['Watercolours','The red and white stripes on the easel belong to the lighthouse across the bay.'],
  dome:['Observatory','A telescope with brass bands and a blue lens peers through the ribs of the dome.'],
  feed:['The Dish','A close look at the curve of the dish, its support rods and the fans on the roof.'],
  engine:['Brass & Steam','Pipes wind around the pressure gauge. Even the red needle and the marks on the dial are separate pieces.'],
  terminal:['A Pixel Smile','Look above the keyboard and the cooling slots for a smile made of pixels.'],
  breakwater:['Breakwater','Past the iron railings and mooring rings, the waves break into foam beneath the stone arches.']
}
const $=q=>document.querySelector(q)
const films={
  zh:{key:'movie',title:'一封请柬',path:'ZH',description:'36 秒 · 普通话男声 · 立体声',language:'zh-Hans',label:'简体中文'},
  en:{key:'movie-en',title:'The Invitation',path:'EN',description:'36 seconds · English narration · Stereo',language:'en',label:'English'},
  clean:{key:'clean',title:'海湾之夜',path:'Clean',description:'30 秒 · 纯画面，无片名、字幕和声音',language:'zxx'}
}
const lines={
  "zh": [
    [
      1.275,
      3.989,
      "在海的那一边，有一座小镇。"
    ],
    [
      4.285,
      6.619,
      "七个好朋友住在这里。"
    ],
    [
      8.028,
      10.635,
      "今天晚上，最后一封信"
    ],
    [
      10.688,
      12.874,
      "穿过了灯火通明的广场。"
    ],
    [
      13.911,
      15.276,
      "信封上，写着"
    ],
    [
      15.384,
      17.142,
      "你的名字。"
    ]
  ],
  "en": [
    [
      1.061,
      3.423,
      "On the far shore of the bay,"
    ],
    [
      3.487,
      7.091,
      "seven friends keep watch over a little town."
    ],
    [
      7.942,
      11.059,
      "Tonight, one last invitation"
    ],
    [
      11.084,
      13.477,
      "is making its way across the square."
    ],
    [
      14.027,
      17.142,
      "It bears your name."
    ]
  ]
}
// An editor can open the work print before the final conform. The release
// package has no dependency on intermediates or private production files.
const proof=document.documentElement.hasAttribute('data-workprint')
const teaser=document.documentElement.hasAttribute('data-teaser')
const cycles=document.documentElement.hasAttribute('data-cycles')
const cyclesHDR=document.documentElement.hasAttribute('data-hdr-master')
if(cyclesHDR){
  films.zh.description='36 秒 · 杜比视界 · 普通话男声 · 立体声 / 5.1'
  films.en.description='36 s · Dolby Vision · English narration · Stereo / 5.1'
  $('button[data-edition="clean"]').hidden=true
}
if(cycles){
  films.zh.description='36 秒 · 全片路径追踪 · 普通话男声 · 立体声'
  films.en.description='36 s · Cycles · English narration · Stereo'
}
if(teaser){
  films.zh.description='先导片 · 18.5 秒 · 普通话男声 · 立体声'
  films.en.description='Teaser · 18.5 s · English · Stereo'
  for(const lang of ['zh','en'])lines[lang]=lines[lang].slice(0,2)
  $('button[data-edition="clean"]').hidden=true
}
let edition='zh',showText=false,en=false
function source(key,hdr=false){
  if(cyclesHDR)return 'movies/Orca-Town-'+films[key].path+'.mov'
  const file=(teaser?'Invitation-Teaser-':'Orca-Town-')+films[key].path
  const folder=teaser?'blender/film/Trailer/':proof?'blender/work/preview/':(cycles||(hdr&&cyclesHDR))?'blender/film/Cycles/':'blender/film/'
  return folder+(hdr?'Dolby-Vision/':'')+file+(hdr?'.mov':'.mp4')
}
const poster=k=>'screen/assets/'+k+'.jpg'
const full=k=>poster(k)
const live=k=>'screen/game/'+k+'.png'
const movie=$('#movie'),view=$('#view'),reel=$('#reel'),range=$('#slider')
let i=0,mode='',large=false
function count(n){return String(n).padStart(2,'0')}
const items=plates.map(([key,name],n)=>{
  const button=document.createElement('button'),thumb=new Image(),label=document.createElement('span')
  button.dataset.key=key
  thumb.src=poster(key);thumb.alt='';thumb.decoding='async'
  label.textContent=name;button.title=count(n+1)+'  '+name
  button.append(thumb,label)
  button.onclick=()=>{go(n);if(innerWidth<=700)window.scrollTo(0,0)}
  reel.append(button)
  return button
})
const chapters=teaser?[
  [0,114,'白帆归港','Homeward'],
  [8.5,499,'钟楼','The Clock Tower'],
  [11.5,731,'海湾焰火','Fireworks']
]:[
  [0,114,'白帆归港','Homeward'],
  [8.5,238,'黄色邮车','The Post Van'],
  [12.5,350,'请柬','For You'],
  [17,499,'钟楼','The Clock Tower'],
  [23,581,'第一束烟花','First Fireworks'],
  [29,731,'金色垂柳','Golden Willow']
]
const startTime=t=>Math.max(0,t-(edition==='clean'?3:0))
const chaptersBar=$('#chapters')
const entries=chapters.map(([t,f])=>{
  const b=document.createElement('button'),thumb=new Image()
  b.type='button'
  b.dataset.frame=f
  thumb.alt=''
  thumb.src=poster('scene-'+f)
  thumb.decoding='async'
  const title=document.createElement('span'),code=document.createElement('small')
  b.append(thumb,title,code)
  b.onclick=()=>{
    if(movie.readyState<1)return
    movie.currentTime=startTime(t)
    movie.play().catch(()=>{})
  }
  const frame=document.createElement('div'),link=document.createElement('a')
  link.href=poster('scene-'+f)
  link.className='still';link.target='_blank';link.rel='noopener'
  link.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h4l2-3h6l2 3h4v13H3z" /><circle cx="12" cy="13" r="4"/></svg>'
  link.addEventListener('click',()=>movie.pause())
  frame.append(b,link);chaptersBar.append(frame)
  return {b,t,title,code,link}
})
function highlight(){
  const current=entries.findLastIndex(({t})=>movie.currentTime>=startTime(t))
  entries.forEach(({b},idx)=>{
    if(idx===current)b.setAttribute('aria-current','step')
    else b.removeAttribute('aria-current')
  })
}
movie.addEventListener('timeupdate',highlight)
movie.addEventListener('seeked',highlight)
function language(playing){
  document.documentElement.lang=en?'en':'zh-Hans'
  document.title=playing?(en?'The Invitation · Orca Town':'一封请柬 · 海滨小镇'):(en?'Orca Town · 4K Gallery':'海滨小镇 · 4K 画廊')
  $('#back').setAttribute('aria-label',en?'Previous photograph':'上一张')
  $('#next').setAttribute('aria-label',en?'Next photograph':'下一张')
  $('#reel').setAttribute('aria-label',en?'Photographs':'镜头目录')
  range.setAttribute('aria-label',en?'Blender share of the split view':'左侧 Blender 成片占比')
  $('#liveLink').textContent=en?'Live still ↗':'实机截图 ↗'
  if(!playing&&reel.lang!==document.documentElement.lang){
    reel.lang=document.documentElement.lang
    items.forEach((button,n)=>{
      const name=en?english[button.dataset.key][0]:plates[n][1]
      button.querySelector('span').textContent=name
      button.title=count(n+1)+'  '+name
    })
  }
  $('h1').firstChild.nodeValue=en?'Orca Town':'海滨小镇'
  $('h1 small').textContent=en?'A NIGHT ON THE BAY':playing?'海 湾 之 夜':'ORCA TOWN'
  const labels=en?['Gallery','Compare','Film']:['画廊','同机位对照','短片']
  document.querySelectorAll('nav button').forEach((el,j)=>el.textContent=labels[j])
  const buttons={'#expand':['放大画面','Expand player'],'#shrink':['退出大图','Exit full view']}
  for(const [q,pair] of Object.entries(buttons)){
    const text=pair[en?1:0]
    $(q).title=text
    $(q).setAttribute('aria-label',text)
  }
  $('nav').setAttribute('aria-label',en?'Views':'浏览模式')
  $('#screen').setAttribute('aria-label',en?'Screening room':'放映窗口')
  $('#editions').setAttribute('aria-label',en?'Film edition':'选择影片版本')
  for(const [key,zh,text] of [['zh','中文','Mandarin'],['en','英文','English'],['clean','纯画面','Clean']]){
    const b=$('button[data-edition="'+key+'"]')
    b.textContent=en?text:zh
    b.lang=document.documentElement.lang
  }
  chaptersBar.hidden=!playing
  if(!playing)return
  chaptersBar.setAttribute('aria-label',en?'Play from chapter':'从指定章节播放')
  entries.forEach(({b,t,title,code,link},idx)=>{
    const s=startTime(t)
    title.textContent=chapters[idx][en?3:2]
    link.title=(en?'Open still · ':'查看剧照 · ')+title.textContent
    link.setAttribute('aria-label',link.title)
    code.textContent='00:'+count(Math.floor(s))
    b.setAttribute('aria-label',(en?'Play from ':'从这里播放 ')+title.textContent+' '+code.textContent)
  })
  highlight()
}
function go(num){
  i=(num+plates.length)%plates.length
  const [key,cn,desc]=plates[i]
  const [label,caption]=en?english[key]:[cn,desc]
  const film=(edition==='clean'&&en)?{title:'A Night on the Bay',description:'30 seconds · Picture only, without titles or audio'}:films[edition]
  const playing=mode==='movie',comparison=mode==='compare'
  language(playing)
  $('#name').textContent=playing?film.title:label
  $('.copy').lang=en?'en':'zh-Hans'
  $('#caption').textContent=playing?film.description:caption
  $('#number').textContent=playing?(en?'4K · 24 FPS':'4K · 24 帧'):count(i+1)+' / '+count(plates.length)
  if(playing&&proof)$('#number').textContent=en?'PREVIEW · 24 FPS':'样片 · 24 帧'
  $('#offline').hidden=playing
  $('#offline').src=poster(key)
  $('#offline').alt=label+' · Cycles'
  $('#live').hidden=!comparison
  if(comparison){$('#live').src=live(key);$('#live').alt=label+' · WebGL'}
  $('#liveLink').hidden=!comparison
  $('#liveLink').href=live(key)
  $('#full').href=playing?source(edition):full(key)
  $('#full').hidden=playing&&cyclesHDR
  $('#full').textContent=playing?(cyclesHDR?'MOV ↗':'MP4 ↗'):en?'Photo ↗':'大图 ↗'
  const print=$('#print')
  print.hidden=!playing||edition==='clean'
  if(!print.hidden){
    print.href=poster('poster-'+edition)
    print.querySelector('img').src='screen/assets/poster-'+edition+'.jpg'
    print.title=edition==='en'?'Open theatrical poster':'查看竖版海报'
    print.setAttribute('aria-label',print.title)
  }else print.removeAttribute('href')
  const hdr=$('#vision')
  hdr.hidden=proof||!playing||edition==='clean'
  if(!hdr.hidden){
    hdr.href=source(edition,true)
    hdr.textContent=edition==='en'?'Dolby Vision · 5.1 ↗':'杜比视界 · 5.1 ↗'
    hdr.title=edition==='en'?'Open the HDR movie in a compatible player. Choose Stereo or 5.1 Surround in the audio menu.':'请用支持杜比视界的播放器打开 HDR 影片，在音频菜单中可选立体声或 5.1 环绕声。'
    if(cyclesHDR)hdr.title=(edition==='en'?'Full Cycles master. ':'全片 Cycles 母版。')+hdr.title
  }else hdr.removeAttribute('href')
  $('#editions').hidden=!playing
  $('#subs').hidden=!playing||edition==='clean'
  $('#turn').hidden=playing
  for(let j=0;j<items.length;j++)items[j].setAttribute('aria-pressed',i===j)
  if(!playing&&innerWidth>700){
    const entry=items[i]
    reel.scrollLeft+=entry.getBoundingClientRect().left-reel.getBoundingClientRect().left-(reel.clientWidth-entry.offsetWidth)/2
  }
  const hash='#'+(playing?films[edition].key+(edition==='clean'&&en?'-en':''):(en?'en-':'')+key)
  if(location.hash!==hash)history.replaceState(null,'',hash)
}
function textDisplay() {
  const st=movie.querySelector('track')
  if(!st)return
  st.track.mode=showText?'showing':'disabled'
  $('#subs').setAttribute('aria-pressed',String(showText))
}
function programme(which){
  const meta=films[which]
  const running=!movie.paused&&!movie.ended
  const was=movie.currentTime
  let to=was>0&&!movie.ended ? Math.max(0,was+(edition==='clean'?3:0)-(which==='clean'?3:0)) : 0
  if(to>=(teaser?18.5:which==='clean'?30:36))to=0
  edition=which
  if(which!=='clean')en=which==='en'
  movie.pause()
  for(const button of document.querySelectorAll('button[data-edition]'))button.setAttribute('aria-pressed',String(button.dataset.edition===edition))
  movie.lang=meta.language
  movie.setAttribute('aria-label',which==='clean'&&en?'A Night on the Bay':meta.title)
  movie.querySelector('track')?.remove()
  movie.onloadedmetadata=()=>{
    if(to>0)movie.currentTime=to
    textDisplay()
  }
  movie.onerror=()=>{
    if(!cyclesHDR||mode!=='movie')return
    $('#caption').textContent=which==='en'?'Place the original MOV files in movies/. If HEVC is unavailable, open the file in QuickTime Player.':'请先将原片放入 movies 文件夹。若浏览器不支持 HEVC，可用 QuickTime Player 打开。'
  }
  movie.src=source(which)
  if(which!=='clean'){
    const control=$('#subs')
    const name=which==='en'?'Subtitles':'字幕'
    control.title=name
    control.setAttribute('aria-label',name)
    const sub=document.createElement('track')
    sub.kind='subtitles'
    sub.srclang=meta.language
    sub.label=meta.label
    const stamp=s=>'00:00:'+s.toFixed(3).padStart(6,'0')
    const cues=lines[which].map(([a,b,t])=>stamp(a)+' --> '+stamp(b)+'\n'+t).join('\n\n')
    sub.src='data:text/vtt;charset=utf-8,'+encodeURIComponent('WEBVTT\n\n'+cues+'\n')
    movie.appendChild(sub)
    textDisplay()
  }
  movie.dataset.edition=which
  if(running)movie.play().catch(()=>{})
}
movie.textTracks.addEventListener('change',()=>{
  const item=movie.querySelector('track')
  if(!item||movie.readyState===0)return
  showText=item.track.mode==='showing'
  $('#subs').setAttribute('aria-pressed',String(showText))
})
$('#subs').onclick=()=>{showText=!showText;textDisplay()}
for(const el of document.querySelectorAll('button[data-edition]'))el.onclick=()=>{
  if(el.dataset.edition===edition)return
  programme(el.dataset.edition)
  go(i)
}
function setMode(key,version=edition){
  mode=key
  document.body.dataset.mode=key
  for(const b of document.querySelectorAll('button[data-mode]'))b.setAttribute('aria-pressed',b.dataset.mode===key)
  movie.hidden=key!=='movie'
  if(key==='movie'){
    if(movie.dataset.edition!==version)programme(version)
  }else movie.pause()
  go(i)
}
function wide(value){
  large=value;document.body.classList.toggle('wide',value)
  $('#shrink').hidden=!value
  if(mode==='compare'&&value)range.focus({preventScroll:true})
}
function divide(){view.style.setProperty('--cut',range.value+'%')}
range.oninput=divide
$('#next').onclick=()=>go(i+1);$('#back').onclick=()=>go(i-1)
for(const b of document.querySelectorAll('button[data-mode]'))b.onclick=()=>setMode(b.dataset.mode)
$('#expand').onclick=()=>wide(true)
$('#shrink').onclick=()=>wide(false)
view.addEventListener('click',()=>{if(mode==='gallery')wide(!large)})
document.addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey)return
  if(e.key==='Escape'){wide(false);return}
  if(e.key.toLowerCase()==='f'&&e.target!==movie){wide(!large);return}
  if(mode==='movie'||e.target===range)return
  if(e.key==='ArrowLeft')go(i-1)
  if(e.key==='ArrowRight')go(i+1)
})
function readHash(){
  let dest=location.hash.slice(1)||document.documentElement.dataset.film||''
  if((teaser||cyclesHDR)&&['clean','clean-en'].includes(dest))dest=dest==='clean'?'movie':'movie-en'
  const n=plates.findIndex(([k])=>k===dest||'en-'+k===dest)
  en=dest==='movie-en'||dest==='clean-en'||dest.startsWith('en-')
  if(n>=0)i=n
  const option=dest==='clean-en'?'clean':Object.keys(films).find(k=>films[k].key===dest)
  if(!option&&movie.dataset.edition!==(en?'en':'zh'))edition=en?'en':'zh'
  setMode(option?'movie':document.documentElement.dataset.open,option)
}
addEventListener('hashchange',readHash)
readHash()
divide()
