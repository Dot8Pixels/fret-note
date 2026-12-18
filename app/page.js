'use client'
import {useEffect,useRef,useState} from 'react'
import {newSong,measure,edit} from './editor.mjs'

export default function Editor(){
 const [song,set]=useState(newSong), [pos,move]=useState([0,0,0])
 const [status,report]=useState('New song'), [auto,toggle]=useState(true)
 const [busy,saving]=useState(false)
 const past=useRef([]), future=useRef([]), pending=useRef(null), active=useRef(null)
 const [m,c,s]=pos
 async function loadSaved(){
   saving(true)
   try{
     const r=await fetch('/api/song',{cache:'no-store'})
     if(!r.ok) throw Error()
     const data=await r.json()
     if(!data)return report('No saved song')
     change(x=>Object.assign(x,data),[0,0,0])
     report('Saved')
   }catch{report('Cannot open saved song')}
   finally{saving(false)}
 }
 useEffect(()=>{active.current?.focus({preventScroll:true});active.current?.scrollIntoView({block:'nearest',inline:'nearest'})},[pos])
 const bars=song.bars, cols=bars[m].cols
 function change(fn,next){
   const copy=structuredClone(song)
   fn(copy)
   past.current.push([song,pos])
   if(past.current.length>100)past.current.shift()
   future.current=[]
   set(copy);report('Unsaved changes')
   pending.current=null
   if(next)move(next)
 }
 function history(from,to){
   if(!from.length)return
   to.push([song,pos])
   const [back,where]=from.pop()
   set(back);move([...where]);pending.current=null;report('Unsaved changes')
 }
 async function save(){
   if(busy)return
   saving(true);report('Saving…')
   try{
     const r=await fetch('/api/song',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(song)})
     report(r.ok?'Saved':!song.title.trim()?'Title required':'Save failed')
   }catch{report('API unavailable')}
   finally{saving(false)}
 }
 function add(){change(x=>x.bars.splice(m+1,0,measure()),[m+1,0,s])}
 function column(action){
   change(x=>edit(x.bars[m].cols,c,s,action),[m,Math.max(0,Math.min(c,cols.length-(action==='remove'?2:0))),s])
 }
 function key(e){
   const k=e.key
   if(e.ctrlKey||e.metaKey){
     if(k.toLowerCase()==='s'){e.preventDefault();save();return}
     if(k.toLowerCase()==='z'){
       e.preventDefault()
       return e.shiftKey?history(future,past):history(past,future)
     }
     if(k!=='Delete')return
   }
   if(e.target.tagName==='INPUT')return
   if(!/^(ArrowLeft|ArrowRight|ArrowUp|ArrowDown|Enter|Insert|Backspace|Delete|[0-9xX ])$/.test(k))return
   e.preventDefault()
   const p=pending.current
   pending.current=null
   if(k==='Enter')return add()
   if(k==='Insert')return column('insert')
   if(k==='Delete'&&(e.ctrlKey||e.metaKey))return column('remove')
   if(k==='Backspace'||k==='Delete'){
     const i=c-(k==='Backspace'?1:0)
     if(i>=0&&i<cols.length)change(x=>edit(x.bars[m].cols,i,s,null),[m,i,s])
     return
   }
   if(k==='ArrowUp'||k==='ArrowDown')return move([m,c,Math.max(0,Math.min(5,s+(k==='ArrowDown'?1:-1)))])
   if(k==='ArrowLeft')return move(c?[m,c-1,s]:m?[m-1,bars[m-1].cols.length-1,s]:[m,0,s])
   if(k==='ArrowRight'||k===' '){
     if(c===cols.length)return change(x=>edit(x.bars[m].cols,c,s,null),[m,c+1,s])
     return move([m,c+1,s])
   }
   const pair=p&&Date.now()-p.time<500&&Number(p.key+k)<=24
   const i=pair?p.index:c
   const value=pair?Number(p.key+k):k.toLowerCase()==='x'?'x':Number(k)
   change(x=>edit(x.bars[m].cols,i,s,value),[m,i+Number(auto),s])
   if(!pair&&/^[12]$/.test(k))pending.current={time:Date.now(),key:k,index:i}
 }
 return <main onPointerDown={()=>pending.current=null}>
 <header><strong>♫　Pluck</strong><span>FINGERSTYLE EDITOR</span><small role="status">{status}</small>
 <button disabled={busy} onClick={()=>change(x=>Object.assign(x,newSong()),[0,0,0])}>New song</button>
 <button disabled={busy} onClick={loadSaved}>Load saved</button>
 <button className="primary" disabled={busy} onClick={save}>Save song</button></header>
 <fieldset disabled={busy} onKeyDown={key}>
 <input className="title" aria-label="Song title" value={song.title} placeholder="Song title" onChange={e=>change(x=>x.title=e.target.value)}/>
 <input aria-label="Artist" value={song.artist||''} placeholder="Artist" onChange={e=>change(x=>x.artist=e.target.value)}/>
 <nav>
 <button disabled={!past.current.length} onClick={()=>history(past,future)}>↶ Undo</button>
 <button disabled={!future.current.length} onClick={()=>history(future,past)}>↷ Redo</button>
 <button onClick={()=>column('insert')}>Insert column</button>
 <button disabled={c===cols.length} onClick={()=>column('remove')}>Delete column</button>
 <label><input type="checkbox" checked={auto} onChange={()=>toggle(!auto)}/> Auto-advance</label>
 <button className="primary" onClick={add}>+ Add measure</button>
 </nav>
 <section>{bars.map((bar,b)=><article key={b} className={m===b?'selected':''}>
 <aside>#{String(b+1).padStart(2,'0')}
 <input aria-label={'Chord '+(b+1)} placeholder="+ Chord" value={bar.chord} onChange={e=>change(x=>x.bars[b].chord=e.target.value)}/>
 {[-1,1].map(d=><button key={d} disabled={!bars[b+d]} aria-label={d<0?'Move earlier':'Move later'} onClick={()=>change(x=>x.bars.splice(b+d,0,...x.bars.splice(b,1)),[b+d,0,0])}>{d<0?'←':'→'}</button>)}
 <button aria-label="Delete measure" disabled={bars.length===1} onClick={()=>change(x=>x.bars.splice(b,1),[Math.min(b,bars.length-2),0,0])}>×</button></aside>
 <div className="scroll"><div className="staff">
 {Array.from('eBGDAE',(name,r)=><div className="line" key={r}><b>{name}</b>
 {[...bar.cols,null].map((col,i)=>{
   const on=b===m&&c===i&&s===r
   return <button key={i} aria-label={name+' column '+(i+1)+' '+(col?.[r]??'empty')} ref={on?active:null} tabIndex={on?0:-1}
   className={on?'cursor':b===m&&c===i?'stripe':''}
   onClick={()=>move([b,i,r])}><em>{col?.[r]??(col?'':'+')}</em></button>
 })}</div>)}</div></div></article>)}</section>
 <footer>Click a string to edit　 ·　 0–24 fret　 ·　 X mute　 ·　 Arrows move　 ·　 Delete clears one fret　 ·　 Enter adds a measure</footer>
 </fieldset></main>
}
