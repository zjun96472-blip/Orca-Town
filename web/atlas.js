// Plot in the same X,Z coordinates as the final town and its street performers.
// The player passport has no connection to the inbox or to real resident data.
import {chapters} from './chapters.js'
const blocks=[
  [0,-2.56,0,12.57,5.75,'#b56543','市政厅','厅'],
  [-13.12,-2.41,.147,11.2,6.24,'#a5432a','天文学院','星'],
  [-16.27,14.24,.529,6.87,5.98,'#0c674e','侦探事务所','探'],
  [-20.96,5.31,.99,7.15,5.58,'#c57b1f','建筑事务所','筑'],
  [12.93,-3.37,-.133,10.26,6.28,'#236a9f','海缆机房','讯'],
  [12.48,6.67,-.824,7.66,5.56,'#a3482b','齿轮工坊','轮'],
  [18.66,14.32,-.624,7.65,6.17,'#177b86','电脑工作室','码']
]
// Each district can be visited at the door or by greeting its resident.
export const places=[
  [-2.015,4.43,2.57,'项目管家','欢迎回家。你画的那盏灯，昨晚把最后一艘船带回了港。',0],
  [-5.288,6.135,2.54,'学院学者','看见穹顶的缝了吗？今晚望远镜正对着北极星。',1],
  [-11.964,17.605,2.68,'侦探','猫爪上的颜料是蓝的。看来它又去偷看街头画家了。',2],
  [-16.191,7.845,2.65,'小镇建筑师','我把整座市政厅缩小，摆进事务所的橱窗了。',3],
  [5.823,6.636,2.56,'海缆工程师','海面平静的时候，水下也有成千上万封信在旅行。',4],
  [8.628,10.308,2.5,'机械师','抬头看看黄铜飞轮。天一黑，我就用它给码头的灯供电。',5],
  [17.35,18.75,3.38,'楼上的程序员','我在二楼！你看，屋顶那台老电脑又笑了。',6],
  [0,.87,2.68,'市政厅铜门','钟楼敲响之前，广场上的鸽子总会先飞起来。',0],
  [-12.48,1.87,2.74,'天文学院','穹顶朝海打开，白天研究潮汐，夜里记录星光。',1],
  [-14.25,17.89,2.35,'侦探事务所','门口一串湿脚印，正好通往白猫的午睡角。',2],
  [-19.18,9.14,2.45,'建筑事务所','橱窗里的模型和远处的钟塔，连表针都指向同一刻。',3],
  [12.32,.7,2.46,'海缆机房','从这幢楼寄出的信号，先潜入海底，再抵达对岸。',4],
  [9.7,9.14,2.45,'齿轮工坊','侧过身，透过大门就能看见工坊的铜管。',5],
  [18.7,18.43,2.18,'电脑工作室大门','楼梯拐角，一串小灯正对你微笑。',6],
  [0,10.96,4.68,'潮汐喷泉','脚下的八角罗盘指向海岸。背对大海抬起头，就能看见市政厅的钟。'],
  [-2.926,14.389,1.77,'海堤小狗','它的铜牌上刻着「罗盘广场巡逻员」。'],
  [-13.013,18.376,1.91,'白猫','它眯起眼，把沾了蓝颜料的爪子藏到了肚子下面。'],
  [-5.3,18.76,2.06,'街头画家','灯塔最亮的那一点，要把纸留白，最后再画。'],
  [-4.99,11.66,1.87,'旅行摄影师','我在等喷泉的水珠反光。你可以按 H 收起界面，一起取景。'],
  [4.626,10.557,2.16,'街头乐手','我喜欢等海浪退去再拨第一下弦。'],
  [-8.017,13.383,3.57,'七路电车','这一站是罗盘广场。往海边走，右手边有位画灯塔的姑娘。'],
  [3.529,5.219,1.69,'红色邮筒','一枚小小的海螺印在投信口旁。'],
  [14.2,17.794,1.99,'咖啡摊','两杯热咖啡，一杯留给楼上那个总忘了下班的人。'],
  [-22.947,10.65,2.24,'柑橘摊','今早刚从树上摘下来的橘子，还带着海雾。'],
  [22.113,18.995,2.3,'水果摊','橘子和柠檬之间，藏着第一颗熟透的苹果。']
]
export const doors=new Set(places.slice(7,14))
// Keep the facing test identical on the street and in the traversal tests.
export function closest({x,z,yaw},points=places){
  let pick=null,best=1e5
  for(const item of points){
    const [tx,tz,range]=item,dx=tx-x,dz=tz-z,d=Math.hypot(dx,dz)
    if(d>range)continue
    const dot=(dx*Math.sin(yaw)-dz*Math.cos(yaw))/Math.max(.01,d)
    if(dot<.14&&d>1.23)continue
    const score=d/range-.48*dot
    if(score<best){best=score;pick=item}
  }
  return pick
}
const $=s=>document.querySelector(s)
const key='orca.harbour.stamps.v1'
export function atlas(van,onVisit){
  const cards=[],pins=[]
  let bits=0
  try{bits=(Number(localStorage.getItem(key))|0)&127}catch{}
  const lot=$('#lots'),marker=$('#you'),meet=$('#meet'),speech=$('#speech'),quarter=$('#quarter')
  const set=(el,t)=>{if(el.textContent!==t)el.textContent=t}
  const svg=(parent,name,attributes)=>{
    const el=document.createElementNS('http://www.w3.org/2000/svg',name)
    for(const [k,v] of Object.entries(attributes))el.setAttribute(k,v)
    parent.append(el);return el
  }
  blocks.forEach(([x,z,a,w,d,c,name,label])=>{
    const block=svg(lot,'g',{transform:'translate('+x+' '+z+') rotate('+(-a*180/Math.PI)+')'})
    svg(block,'rect',{x:-w/2,y:-d/2,width:w,height:d,rx:.65,fill:c,stroke:'#fffbdf','stroke-width':.39})
    svg(block,'path',{d:'M'+(-w*.34)+' 0H'+w*.34,stroke:'#fff5d5','stroke-width':.4,opacity:.56})
    const pin=svg(block,'circle',{cx:0,cy:0,r:1.29,stroke:'#faf4df','stroke-width':.38})
    pins.push(pin)
    const el=document.createElement('i')
    el.textContent=label;el.title=name;$('#marks').append(el);cards.push(el)
  })
  let count=0,near=null,talk=null,remaining=0,sayTime=0
  const invite=$('#invite')
  const vanEntry=[van.x,van.z,3.19,'黄色邮车','信封上的七角星，和你领口那枚徽章出自同一家工坊。']
  const points=[...places,vanEntry]
  function stamps(){
    count=0
    cards.forEach((item,i)=>{
      const found=Boolean(bits&(1<<i))
      if(found)count++
      item.classList.toggle('found',found)
      item.setAttribute('aria-label',item.title+(found?'已收集':'未收集'))
      pins[i].setAttribute('fill',found?'#ffdc66':'#173d47')
    })
    for(const e of [$('#count'),$('#progress b')])set(e,count+' / 7')
    const todo=blocks.filter((_,i)=>!(bits&(1<<i))).map(b=>b[6])
    set($('#task'),!todo.length?'七枚印章集齐了！在海堤按 F，放一场属于你的焰火。':
        count?'还可以去'+todo.slice(0,2).join('、')+'。':'走近居民，按 E 或点提示收集印章。')
  }
  stamps()
  function award(stamp){
    if(stamp===undefined||bits&(1<<stamp))return false
    bits|=1<<stamp;stamps()
    try{localStorage.setItem(key,''+bits)}catch{}
    return true
  }
  function clear(){
    speech.hidden=invite.hidden=true;talk=null;remaining=0
    meet.hidden=true;near=null;sayTime=0
  }
  function say(name,text,seconds=5.6){
    invite.hidden=true
    set(speech.querySelector('b'),name);set(speech.querySelector('p'),text)
    remaining=seconds
    speech.hidden=false;meet.hidden=true;$('#touchHelp').hidden=true
  }
  function interact(){
    if(!invite.hidden&&talk){onVisit(talk[5]);return true}
    if(!near||!speech.hidden)return false
    const [,,,name,words,stamp]=near
    if(doors.has(near)){onVisit(stamp);return true}
    talk=near
    if(award(stamp)){
      say(name+'　·　获得「'+blocks[stamp][7]+'」印章 '+count+'/7',words+
        (count===7?'\n七枚印章都齐了。试试按 F，点亮海湾！':''),count===7?8:6)
    }else say(name,words)
    if(stamp!==undefined){
      remaining=10
      invite.textContent='跟'+chapters[stamp].host+'去'+chapters[stamp].room+'　E'
      invite.hidden=false
    }
    return true
  }
  invite.onclick=meet.onclick=interact
  function update(p,dt){
    const {x,z,yaw}=p
    marker.setAttribute('transform','translate('+x.toFixed(2)+' '+z.toFixed(2)+') rotate('+((yaw*180/Math.PI)%360).toFixed(2)+')')
    if(vanEntry[0]!==van.x||!$('#mapVan').hasAttribute('x')){
      vanEntry[0]=van.x;$('#mapVan').setAttribute('x',van.x-1.725)
    }
    if(remaining>0){
      remaining-=dt
      if(remaining<=0||talk&&Math.hypot(x-talk[0],z-talk[1])>talk[2]+.59)clear()
    }
    sayTime-=dt
    if(sayTime>0)return
    sayTime=.066
    const pick=closest(p,points)
    let district=z>18.79?'海滨大道':z<-5.8?'北岸花园':Math.abs(x)>22?'环岛海堤':
      Math.hypot(x,z-10.96)<5.94?'罗盘广场':z>14?'七路电车街':'市政厅前街'
    if(pick&&pick[5]!==undefined)district=blocks[pick[5]][6]
    else if(z<17.85&&z>-5.7&&Math.abs(x)>7){
      let nearest=8.4
      for(const [u,v,,,,,label] of blocks){
        const d=Math.hypot(x-u,z-v)
        if(d<nearest){nearest=d;district=label}
      }
    }
    set(quarter,district)
    near=pick
    meet.hidden=!near||!speech.hidden
    if(near){
      $('#touchHelp').hidden=true
      const i=near[5]
      set(meet.querySelector('span'),doors.has(near)?'进入'+chapters[i].name:
        near[3]+(i!==undefined&&!(bits&(1<<i))?' · 收集印章':' · 互动'))
    }
  }
  return {update,clear,say,award,interact,get nearby(){return near?.[3]||null},get count(){return count}}
}
