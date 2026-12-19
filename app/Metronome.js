'use client'
import {useEffect,useRef,useState} from 'react'
import {clickTrack,clampTempo,tapTempo,minTempo,maxTempo,defaults,sounds,patterns} from './metronome.mjs'

const storage='fretnote.metronome.v1'
const levels=['Muted','Soft','Normal','Accent']
const colors=['#176555','#295baf','#884baa','#b64725']
const range=n=>Array.from({length:n},(_,i)=>i+1)

export default function Metronome(){
  const [settings,set]=useState(defaults)
  const [pulse,show]=useState(null)
  const [message,notify]=useState('')
  const audio=useRef(null), track=useRef(null), taps=useRef([])
  const {bpm,beats,unit,volume,color}=settings
  const running=!!pulse
  useEffect(()=>{
    try{
      const saved=JSON.parse(localStorage.getItem(storage))
      if(saved&&Object.keys(defaults).every(k=>Object.hasOwn(saved,k))&&
        saved.bpm===clampTempo(saved.bpm)&&range(16).includes(saved.beats)&&
        Array.isArray(saved.levels)&&saved.levels.length===16&&saved.levels.every(n=>[0,1,2,3].includes(n))&&
        Object.hasOwn(sounds,saved.sound)&&Object.hasOwn(patterns,saved.pattern))set(Object.fromEntries(Object.keys(defaults).map(k=>[k,saved[k]])))
    }catch{}
    return ()=>{track.current?.stop();audio.current?.close();track.current=null;audio.current=null}
  },[])
  useEffect(()=>{
    if(!running)return
    const timer=setInterval(()=>{
      const state=track.current?.read()
      if(!state)return
      show(old=>old?.beat===state.beat&&old.flash===state.flash?old:state)
    },25)
    return ()=>clearInterval(timer)
  },[running])
  function stop(){
    track.current?.stop()
    track.current=null
    show(null)
  }
  function change(patch){
    const next={...settings,...patch}
    set(next)
    notify('')
    try{localStorage.setItem(storage,JSON.stringify(next))}catch{notify('Settings will only last for this session.')}
    try{track.current?.update(next)}catch{stop();notify('Audio stopped. Try starting again.')}
  }
  function toggle(){
    if(track.current)return stop()
    notify('')
    try{
      const context=audio.current??=new AudioContext()
      const resumed=context.resume()
      const current=clickTrack(context,settings)
      track.current=current
      show(current.read())
      resumed.catch(()=>{
        if(track.current===current){stop();notify('Check browser audio permissions.')}
      })
    }catch{notify('Could not start audio. Check browser audio permissions.')}
  }
  function select(name,title,options,format=String){
    return <label>{title}<select value={settings[name]} onChange={e=>change({
      [name]:typeof settings[name]==='number'?Number(e.target.value):e.target.value
    })}>{options.map(v=><option key={v} value={v}>{format(v)}</option>)}</select></label>
  }
  function tempo(value){change({bpm:clampTempo(value)})}
  return <div className="metronome" role="group" aria-label="Metronome" style={{'--beat':color}}
    onPointerDown={e=>e.stopPropagation()}
    onMouseDown={e=>{if(e.target.closest('button'))e.preventDefault()}}>
    <div className="transport">
      <button className="primary" onClick={toggle}>{running?'Stop':'Start'}</button>
      <button aria-label="Decrease tempo" disabled={bpm===minTempo} onClick={()=>tempo(bpm-1)}>−</button>
      <label>{bpm} BPM<input type="range" aria-label="Tempo in BPM" min={minTempo} max={maxTempo}
        value={bpm} onChange={e=>tempo(e.target.value)}/></label>
      <button aria-label="Increase tempo" disabled={bpm===maxTempo} onClick={()=>tempo(bpm+1)}>+</button>
      <button onClick={()=>{
        const next=tapTempo(taps.current,performance.now())
        if(next)tempo(next)
      }}>Tap tempo</button>
      <label>Volume<input type="range" min="0" max="100" value={volume}
        onChange={e=>change({volume:Number(e.target.value)})}/></label>
    </div>
    <div className="beatRow">
      <strong>{beats}/{unit}</strong>
      {range(beats).map(n=>{
        const level=settings.levels[n-1]
        const label='Beat '+n+' · '+levels[level]
        return <button key={n} title={label+' · Click to change'} aria-label={label}
          aria-current={pulse?.beat===n-1?'step':undefined} data-level={level}
          data-flash={pulse?.beat===n-1&&pulse.flash}
          onClick={()=>change({levels:settings.levels.map((v,i)=>i===n-1?(v+1)%4:v)})}>
          {n}<i aria-hidden="true">{['×','·','••','•••'][level]}</i>
        </button>
      })}
    </div>
    <details>
      <summary>Rhythm &amp; sound · {settings.pattern} · {settings.sound}</summary>
      <div className="rhythm">
        {select('beats','Beats per bar',range(16))}
        {select('unit','Beat value',[1,2,4,8,16],n=>'1/'+n)}
        {select('pattern','Per beat',Object.keys(patterns))}
        {select('sound','Sound',Object.keys(sounds))}
        {select('color','Beat color',colors,c=>['Green','Blue','Purple','Rust'][colors.indexOf(c)])}
        <button onClick={()=>{stop();taps.current=[];change(defaults)}}>Reset</button>
      </div>
      <p>Click a beat to cycle through accent, mute, soft and normal. Each numbered beat lasts one BPM pulse.</p>
    </details>
    {message&&<div role="status">{message}</div>}
  </div>
}
