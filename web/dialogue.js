import {cues,effects} from './cues.js'

// One buffer per visit. Playback, subtitles and the actor share a transport.
// Timekeeping falls back to the animation clock if audio is unavailable.
export function dialogue(){
  let context,output,track,source,chapter,objects,foley,waiting=false,epoch=0
  let start=0,offset=0,duration=0,stamp=0,line=-1
  let enabled=true,paused=false,playing=false,unavailable=false
  function unlock(){
    if(!window.AudioContext)return
    try{
      if(!context||context.state==='closed'){
        context=new AudioContext()
        output=context.createGain()
        output.connect(context.destination)
      }
      if(context.state!=='running')context.resume().catch(()=>{})
    }catch{unavailable=true}
  }
  function stop(){
    if(source){
      const {node,volume}=source,now=context.currentTime
      volume.gain.cancelScheduledValues(now)
      volume.gain.setTargetAtTime(0,now,.005)
      try{node.stop(now+.026)}catch{}
      source=null
    }
    playing=false
  }
  function clear(){
    stamp++
    stop();hush();objects=null
    track=chapter=null;line=-1;paused=false;offset=duration=0
    if(context?.state==='running')context.suspend().catch(()=>{})
  }
  function hush(){
    epoch++;waiting=false
    if(!foley)return
    const {node,volume}=foley,t=context.currentTime
    volume.gain.setTargetAtTime(0,t,.008)
    try{node.stop(t+.045)}catch{}
    foley=null
  }
  async function sound(id,pan,level){
    hush()
    const token=epoch
    unlock()
    if(!context)return
    try{
      waiting=true
      if(!objects)objects=fetch('./rooms/objects.mp3',{credentials:'omit',redirect:'error'}).then(r=>{
        if(!r.ok)throw Error('Missing foley')
        return r.arrayBuffer()
      }).then(data=>context.decodeAudioData(data))
      const buffer=await objects
      if(token!==epoch||document.hidden)return
      const node=context.createBufferSource(),volume=context.createGain()
      const direction=context.createStereoPanner()
      node.buffer=buffer;volume.gain.value=level;direction.pan.value=pan
      node.connect(direction);direction.connect(volume);volume.connect(output)
      node.onended=()=>{node.disconnect();direction.disconnect();volume.disconnect();if(node===foley?.node)foley=null}
      foley={node,volume,at:context.currentTime}
      node.start(0,...effects[id])
    }catch{if(token===epoch){objects=null;foley=null}}
    finally{if(token===epoch)waiting=false}
  }
  async function prepare(id,voice,signal){
    const token=++stamp
    stop();chapter=id;track=null;line=-1;paused=false
    enabled=voice;unavailable=false
    if(!window.AudioContext){unavailable=true;return}
    // Called synchronously in the initiating button or key handler.
    if(enabled)unlock()
    try{
      const response=await fetch('./rooms/'+id+'.mp3',{signal,credentials:'omit',redirect:'error'})
      if(!response.ok)throw Error('Could not load dialogue')
      const bytes=await response.arrayBuffer()
      if(token!==stamp)return
      if(!context){
        context=new AudioContext()
        output=context.createGain()
        output.connect(context.destination)
      }
      const buffer=await context.decodeAudioData(bytes)
      if(token!==stamp)return
      const [last,length]=cues[id][4]
      if(buffer.duration+.04<last+length)throw Error('Incomplete dialogue')
      track=buffer
    }catch{if(token===stamp)unavailable=true}
  }
  function time(){
    if(!playing||paused)return offset
    return Math.min(duration,offset+Math.max(0,performance.now()/1000-start))
  }
  function run(){
    start=performance.now()*.001
    playing=true
    if(!track||!enabled||!context||duration-offset<.01)return
    // Offsets are seconds in the decoded track. The alternate reply is
    // never scheduled as part of the selected one.
    const node=context.createBufferSource(),volume=context.createGain()
    node.buffer=track;node.connect(volume);volume.connect(output)
    volume.gain.value=0
    volume.gain.linearRampToValueAtTime(1,context.currentTime+.015)
    node.onended=()=>{node.disconnect();volume.disconnect();if(source?.node===node)source=null}
    source={node,volume}
    node.start(0,cues[chapter][line][0]+offset,duration-offset)
  }
  function speak(which){
    stop();line=which;paused=false
    duration=cues[chapter][which][1];offset=0
    run()
  }
  function pause(on){
    if(on===paused)return
    if(on){offset=time();stop();paused=true}
    else if(line>=0){paused=false;if(enabled)unlock();run()}
  }
  function volume(on){
    if(enabled===on)return
    enabled=on
    if(on)unlock()
    if(playing){
      offset=time();stop();run()
    }
  }
  // Use a 38 ms window of the decoded syllable. Mute keeps the lip sync.
  function mouth(){
    if(!playing||paused)return 0
    const t=time()
    if(!track)return t>.2&&t<duration-.45?.37+.27*Math.sin(t*27):0
    const pcm=track.getChannelData(0),rate=track.sampleRate
    const start=Math.floor((cues[chapter][line][0]+t)*rate)
    const end=Math.min(pcm.length,start+Math.floor(.038*rate))
    let power=0
    for(let i=start;i<end;i+=4)power+=pcm[i]**2
    return Math.min(1,Math.sqrt(4*power/Math.max(1,end-start))*7)
  }
  return {prepare,clear,speak,stop,pause,volume,mouth,unlock,sound,hush,
    get effect(){return !!foley&&context.state==='running'},
    get effectTime(){return waiting?0:foley&&context.state==='running'?context.currentTime-foley.at:null},
    get time(){return time()},get duration(){return duration},
    get ready(){return !!track},get missing(){return unavailable},
    get audible(){return Boolean(enabled&&source&&context?.state==='running')}}
}
