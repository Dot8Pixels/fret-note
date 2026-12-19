export const minTempo=30, maxTempo=240
export const clampTempo=value=>Math.min(maxTempo,Math.max(minTempo,Math.round(value)))
export const sounds={Click:[1200,145],Wood:[640,85],Bell:[880,20],Tick:[2450,220],Low:[245,50]}
export const patterns={'Single':[0],'Two':[0,.5],'Triplets':[0,1/3,2/3],'Four':[0,.25,.5,.75],'Swing':[0,2/3]}
export const defaults={bpm:80,volume:35,beats:4,unit:4,pattern:'Single',sound:'Click',
  levels:Array.from({length:16},(_,i)=>i?2:3),color:'#176555'}
export function tapTempo(taps,now){
  if(now-taps.at(-1)>2100)taps.length=0
  taps.push(now)
  if(taps.length>5)taps.shift()
  if(taps.length>1)return clampTempo(60000*(taps.length-1)/(now-taps[0]))
}
export function renderBar(rate,{beats,bpm,levels,pattern,sound}){
  const step=rate*60/bpm
  const data=new Float32Array(Math.round(beats*step))
  const [hz,decay]=sounds[sound]
  for(let i=0;i<beats;i++){
    const level=levels[i]
    if(!level)continue
    const offsets=patterns[pattern]
    for(const [index,fraction] of offsets.entries()){
      const start=Math.round((i+fraction)*step)
      const frequency=hz*(fraction ? .8 : level===3 ? 1.5 : 1)
      const amplitude=[0,.25,.6,1][level]*(fraction ? .48 : 1)
      const end=Math.round((i+(offsets[index+1]??1))*step)
      const length=Math.min(Math.ceil(rate*7/decay),end-start)
      for(let j=0;j<length;j++){
        const t=j/rate
        const wave=Math.sin(2*Math.PI*frequency*t)
        data[start+j]+=amplitude*wave*Math.min(1,t*1000,(length-j)/100)*Math.exp(-decay*t)
      }
    }
  }
  return data
}

// Loop a whole bar on the audio clock. Keep phase when the pattern changes.
export function clickTrack(context,settings){
  const gain=context.createGain()
  gain.gain.value=settings.volume/100
  gain.connect(context.destination)
  let source,origin,interval,previous
  function update(next){
    const now=context.currentTime
    gain.gain.setTargetAtTime(next.volume/100,now,.005)
    if(!previous||['beats','bpm','sound','pattern','levels'].some(k=>next[k]!==previous[k])){
      const data=renderBar(context.sampleRate,next)
      const buffer=context.createBuffer(1,data.length,context.sampleRate)
      buffer.getChannelData(0).set(data)
      const at=context.currentTime
      const phase=source?((at-origin)/interval)%next.beats:0
      if(source){source.stop();source.disconnect()}
      source=context.createBufferSource()
      source.buffer=buffer
      source.loop=true
      source.connect(gain)
      interval=data.length/context.sampleRate/next.beats
      origin=at-phase*interval
      source.start(at,phase*interval)
    }
    previous=next
  }
  update(settings)
  return {
    update,
    read(){
      const now=context.currentTime
      const position=(now-origin)/interval
      return {beat:Math.floor(position)%previous.beats,flash:position%1<0.35}
    },
    stop(){source.stop();source.disconnect();gain.disconnect()}
  }
}
