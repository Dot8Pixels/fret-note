'use client'
import Metronome from './Metronome'
import PdfExport from './PdfExport'
import {historyShortcut,step} from './history.mjs'
import {useEffect,useMemo,useRef,useState} from 'react'
import {newSong,insertMeasure,splitMeasure,editBar,noteTabTarget,lyricsFor,standard,pitches,tuningFor,noteName,detectKey} from './editor.mjs'

const lastSongKey='pluck.lastSong'
function rememberLast(key){
 try{
   if(key)localStorage.setItem(lastSongKey,key)
   else localStorage.removeItem(lastSongKey)
 }catch{ /* Storage may be unavailable in private browsing. */ }
}

export default function Editor(){
 const [hideMetro,setHideMetro]=useState(true)
 const metroLabel=hideMetro?'Show metronome':'Hide metronome'
 const [song,set]=useState(newSong), [pos,move]=useState([0,0,0])
 const [status,report]=useState('New song'), [auto,toggle]=useState(true)
 const [busy,saving]=useState(true)
 const [autosave,setAutosave]=useState(false)
 const [writing,setWriting]=useState(false)
 const [libraryOpen,setLibraryOpen]=useState(false)
 const locked=busy||writing
 const past=useRef([]), future=useRef([]), pending=useRef(null), active=useRef(null)
 const [m,c,s]=pos

 const [id,identify]=useState(null)
 const [rows,list]=useState([])
 const [baseline,remember]=useState(song)
 const dialog=useRef(null)
 const chordFields=useRef([])
 const lyricFields=useRef([])
 const dirty=baseline!==song
 useEffect(()=>{
   if(!busy||dirty)return
   let key
   try{key=localStorage.getItem(lastSongKey)}catch{}
   if(!key){saving(false);move([0,0,0]);return}
   const controller=new AbortController()
   report('Opening last song…')
   request(key,{signal:controller.signal}).then(data=>{
     if(!controller.signal.aborted)replaceSong(data,key)
   }).catch(error=>{
     if(controller.signal.aborted)return
     if(error.status===404)rememberLast(null)
     failure('Cannot reopen last song',error)
   }).finally(()=>{
     if(!controller.signal.aborted)saving(false)
   })
   return ()=>controller.abort()
 },[])
 useEffect(()=>{
   function shortcut(e){
     if(busy||question||dialog.current?.open||e.target.closest?.('.pdfExport'))return
     const action=historyShortcut(e)
     if(!action)return
     e.preventDefault()
     if(action==='redo')history(future,past)
     else history(past,future)
   }
   window.addEventListener('keydown',shortcut,true)
   return ()=>window.removeEventListener('keydown',shortcut,true)
 })
 useEffect(()=>{
   if(!dirty)return
   function warn(e){e.preventDefault();e.returnValue=''}
   window.addEventListener('beforeunload',warn)
   return ()=>window.removeEventListener('beforeunload',warn)
 },[dirty])
 const [question,ask]=useState(null)
 useEffect(()=>{
   if(!autosave||!dirty||locked||question||libraryOpen||!song.title.trim())return
   const timer=setTimeout(()=>save(false,true),1500)
   return ()=>clearTimeout(timer)
 },[autosave,dirty,locked,question,libraryOpen,song,id])
 const modal=useRef(null)
 useEffect(()=>{
   if(!question)return
   modal.current.showModal()
   modal.current.querySelector('input')?.select()
 },[question])
 function requestChoice(message,action,initial,detail){
   return new Promise(resolve=>ask({message,action,initial,detail,resolve}))
 }
 function failure(message,error){
   const reasons={
     403:'Access denied. Check permissions on the song folder.',
     404:'The song or folder could not be found. Check the library or try Save as.',
     413:'The song exceeds the server’s size limit.',
     422:'Check the song title, fret numbers and measure data.',
     507:'The song drive is full. Free up disk space and try again.'
   }
   const detail=reasons[error.status]||error.detail||'Check that the Rust server is running and the song folder is accessible, then try again.'
   report(message)
   return requestChoice(message,'OK',undefined,detail)
 }
 function finish(value){
   modal.current.close()
   ask(null)
   question.resolve(value)
 }
 function discard(){return !dirty||requestChoice('Discard unsaved changes?','Discard')}
 function replaceSong(data,key){
   rememberLast(key)
   set(data);remember(data);identify(key);move([0,0,0])
   past.current=[];future.current=[];pending.current=null
   report(key?'Saved':'New song')
 }
 async function request(key,options){
   const r=await fetch('/api/song'+(key?'?id='+encodeURIComponent(key):''),{cache:'no-store',...options})
   if(!r.ok)throw Object.assign(new Error(),{status:r.status})
   if(r.status!==204)return r.json()
 }
 async function library(){
   saving(true)
   try{
     const data=await request()
     if(!Array.isArray(data))throw Error()
     list(data);dialog.current.showModal();setLibraryOpen(true)
   }catch(error){await failure('Cannot load library',error)}
   finally{saving(false)}
 }
 async function openSong(key){
   if(!await discard())return
   saving(true)
   try{
     const data=await request(key)
     dialog.current.close()
     replaceSong(data,key)
   }catch(error){await failure('Cannot open song',error)}
   finally{saving(false)}
 }
 async function remove(row){
   if(!await requestChoice('Permanently delete “'+row.title+'” ('+row.filename+')?','Delete'))return
   saving(true)
   try{
     await request(row.id,{method:'DELETE'})
     list(rows.filter(r=>r.id!==row.id))
     if(row.id===id){setAutosave(false);rememberLast(null);identify(null);remember(null);report('Unsaved changes')}
   }catch(error){await failure('Cannot delete song',error)}
   finally{saving(false)}
 }
 const fieldPosition=useRef(null)
 const restoreField=useRef(null)
 function selectField(bar,column){
   const next=[bar,column,s]
   fieldPosition.current=next
   pending.current=null
   move(next)
 }
 useEffect(()=>{
   if(fieldPosition.current===pos)return
   const field=restoreField.current
   restoreField.current=null
   if(field){
     const target=document.querySelector(`[data-edit="${field}"]`)
     if(target){
       const details=target.closest('details')
       if(details)details.open=true
       target.focus({preventScroll:true})
       target.scrollIntoView({block:'nearest',inline:'nearest'})
       return
     }
   }
   active.current?.focus({preventScroll:true})
   active.current?.scrollIntoView({block:'nearest',inline:'nearest'})
 },[pos])
 const bars=song.bars, cols=bars[m].cols
 const lyricOffsets=[0]
 for(const bar of bars)lyricOffsets.push(lyricOffsets.at(-1)+bar.cols.length)
 const tuning=tuningFor(song)
 const estimated=useMemo(()=>detectKey(bars,tuning),[bars,tuning])
 const displayNote=(open,fret)=>noteName(open,fret,estimated).replace('#','♯').replace('b','♭')
 function record(entry){
   past.current.push(entry)
   future.current=[]
   pending.current=null
 }
 function change(fn,next,{merge=false,before=pos,after=next??before,field}={}){
   const copy=structuredClone(song)
   fn(copy)
   if(!merge)record([song,before,after,field])
   set(copy);report('Unsaved changes')
   pending.current=null
   if(next)move(next)
 }
 function history({current:from},{current:to}){
   const result=step(from,to,song,auto)
   if(!result)return
   pending.current=null
   if('auto' in result){
     toggle(result.auto)
     return
   }
   restoreField.current=result.field
   set(result.song);move(result.position)
   report(result.song===baseline?(id?'Saved':'New song'):'Unsaved changes')
 }

 async function save(copy=false,background=false){
   if(locked)return
   const title=copy?await requestChoice('Save a copy','Save copy',song.title+' copy'):song.title
   if(title===null)return
   if(!title.trim())return failure('Title required',{detail:'Enter a song title before saving.'})
   const data={...song,tuning,title:title.trim()}
   if(background)setWriting(true)
   else {pending.current=null;saving(true)}
   report('Saving…')
   try{
     const result=await request(copy?null:id,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
     if(!result.id)throw Error()
     if(background){
       // Keep newer edits in the editor and schedule another save if needed.
       rememberLast(result.id)
       identify(result.id)
       remember(song)
       report(previous=>previous==='Saving…'?'Auto-saved':previous)
       return
     }
     // Carry a Save As name through adjacent edits until an actual title edit.
     for(const stack of [past.current,future.current]){
       for(let i=stack.length-1;i>=0;i--){
         const entry=stack[i]
         if(typeof entry==='boolean')continue
         if(entry[0].title!==song.title)break
         if(data.title!==song.title)entry[0]={...entry[0],title:data.title}
       }
     }
     rememberLast(result.id)
     identify(result.id);set(data);remember(data);report('Saved')
   }catch(error){
     setAutosave(false)
     await failure(background?'Auto-save failed. Auto-save is off.':copy?'Cannot save copy':'Save failed',error)
   }finally{if(background)setWriting(false);else saving(false)}
 }
 function add(index=m+1){change(x=>insertMeasure(x.bars,index),[index,0,s],{before:index===m+1?pos:[index-1,0,s]})}
 function column(action){
   change(x=>editBar(x.bars[m],c,s,action),[m,Math.max(0,Math.min(c,cols.length-(action==='remove'?2:0))),s])
 }
 function navigateField(e,index,fields){
   if(e.key!=='Tab'||e.ctrlKey||e.altKey||e.metaKey||e.nativeEvent.isComposing)return
   const next=fields.current[index+(e.shiftKey?-1:1)]
   if(!next)return
   e.preventDefault()
   next.focus()
   next.select()
 }
 function key(e){
   const k=e.key
   if(e.ctrlKey||e.metaKey){
     if(k.toLowerCase()==='s'){e.preventDefault();save();return}
     if(k!=='Delete')return
   }
   if(e.target.matches('input,textarea')||e.target.closest('.tuning,.measureTools'))return
   if(k==='Tab'&&!e.shiftKey&&!e.altKey&&e.target===active.current){
     e.preventDefault()
     pending.current=null
     const {position,append}=noteTabTarget(bars,pos)
     if(!append)return move(position)
     return change(x=>editBar(x.bars[m],position[1],s,'insert'),position)
   }
   if(!/^(ArrowLeft|ArrowRight|ArrowUp|ArrowDown|Enter|Insert|Backspace|Delete|[0-9xX ])$/.test(k))return
   e.preventDefault()
   const p=pending.current
   pending.current=null
   if(k==='Enter')return add()
   if(k==='Insert')return column('insert')
   if(k==='Delete'&&(e.ctrlKey||e.metaKey))return column('remove')
   if(k==='Backspace'||k==='Delete'){
     const i=c-(k==='Backspace'?1:0)
     if(i>=0&&i<cols.length){
       if(cols[i][s]===null)move([m,i,s])
       else change(x=>editBar(x.bars[m],i,s,null),[m,i,s],{before:[m,i,s]})
     }
     return
   }
   if(k==='ArrowUp'||k==='ArrowDown')return move([m,c,Math.max(0,Math.min(5,s+(k==='ArrowDown'?1:-1)))])
   if(k==='ArrowLeft')return move(c?[m,c-1,s]:m?[m-1,bars[m-1].cols.length-1,s]:[m,0,s])
   if(k==='ArrowRight'||k===' '){
     if(c===cols.length)return change(x=>editBar(x.bars[m],c,s,null),[m,c+1,s])
     return move([m,c+1,s])
   }
   const pair=p&&Date.now()-p.time<500&&Number(p.key+k)<=24
   const i=pair?p.index:c
   const value=pair?Number(p.key+k):k.toLowerCase()==='x'?'x':Number(k)
   change(x=>editBar(x.bars[m],i,s,value),[m,i+Number(auto),s],{merge:pair,after:[m,i,s]})
   if(!pair&&/^[12]$/.test(k))pending.current={time:Date.now(),key:k,index:i}
 }
 return <main onPointerDown={()=>pending.current=null}>
 <header>
 <div className="identity">
 <div className="brandMark" aria-hidden="true">♫</div>
 <div><strong>FretNote</strong><small role="status" className={dirty?'dirty':''}>{status}</small></div>
 </div>
 <div className="preferences">
 <label className="autosave" title="Save after 1.5 seconds without edits"><input type="checkbox" role="switch" disabled={busy} checked={autosave} onChange={e=>setAutosave(e.target.checked)}/> Auto-save</label>
 <button className="metroToggle" aria-controls="metro-panel" aria-expanded={!hideMetro}
   aria-label={metroLabel} title={metroLabel} onClick={()=>setHideMetro(hidden=>!hidden)}>
   <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
     <path d="M14 5.5 13.4 3h-4L4 21h15l-2.4-8M6 17h11M11 17l9-13M15 8l3 2"/>
   </svg>
 </button>
 </div>
 <div className="fileActions" role="group" aria-label="Song actions">
 <button disabled={locked} title="New song" onClick={async()=>{if(await discard())replaceSong(newSong(),null)}}>
 <svg aria-hidden="true" viewBox="0 0 20 20"><path d="M10 3v14M3 10h14"/></svg>New</button>
 <button disabled={locked} title="Open song" onClick={library}>
 <svg aria-hidden="true" viewBox="0 0 20 20"><path d="M2 16V4h6l2 2h7v3M2 16l2-7h15l-2 7Z"/></svg>Open</button>
 <PdfExport song={song} disabled={busy}/>
 <button disabled={locked} onClick={()=>save(true)}>Save as</button>
 <button className="primary" title="Save song (Ctrl+S)" disabled={locked} onClick={()=>save()}>
 <svg aria-hidden="true" viewBox="0 0 20 20"><path d="M3 3h11l3 3v11H3ZM6 3v5h7V3M6 17v-6h8v6"/></svg>Save</button>
 </div></header>
 <div id="metro-panel" hidden={hideMetro}><Metronome/></div>
 <dialog ref={dialog} aria-label="Song library" onClose={()=>setLibraryOpen(false)}>
 <nav><strong>Song library</strong><button disabled={busy} onClick={()=>dialog.current.close()}>Close</button></nav>
 {!rows.length&&<p>No saved songs yet.</p>}
 {rows.map(row=><div className="entry" key={row.id}>
 <button disabled={busy} onClick={()=>openSong(row.id)}>{row.title}{row.id===id?' · Current':''}
 <small>{row.artist||'Unknown artist'} · {row.count} {row.count===1?'measure':'measures'} · {row.filename}</small></button>
 <button disabled={busy} onClick={()=>remove(row)}>Delete</button></div>)}
 </dialog>
 {question&&<dialog ref={modal} aria-labelledby="question" onCancel={e=>{e.preventDefault();finish(null)}}>
 <form onSubmit={e=>{
   e.preventDefault()
   const field=e.currentTarget.elements.namedItem('copyTitle')
   finish(field?field.value.trim():true)
 }}>
 <strong id="question">{question.message}</strong>
 {question.detail&&<div role="alert">
   <p>{question.detail}</p>
   {dirty&&<p>Your edits are still here. Keep this tab open until you save.</p>}
 </div>}
 {question.initial!==undefined&&<label className="copyTitle">Song title
 <input name="copyTitle" defaultValue={question.initial} required pattern=".*\S.*" title="Enter a song title"/>
 </label>}
 <nav>
 {question.action!=='OK'&&<button type="button" onClick={()=>finish(null)}>Cancel</button>}
 <button type="submit" className="primary">{question.action}</button>
 </nav></form></dialog>}
 <fieldset disabled={busy} onKeyDown={key}>
 <div className="songHeading">
 <input data-edit="title" className="title" aria-label="Song title" value={song.title} placeholder="Song title" onChange={e=>change(x=>x.title=e.target.value,null,{field:"title"})}/>
 <output title="Estimated from notes, chords and chord progressions. A dash means the key signature is uncertain.">Key: {estimated?.label.replaceAll('#','♯').replaceAll('b','♭')??'—'}</output>
 </div>
 <input data-edit="artist" aria-label="Artist" value={song.artist||''} placeholder="Artist" onChange={e=>change(x=>x.artist=e.target.value,null,{field:"artist"})}/>
 <details className="tuning">
 <summary>Open strings · {tuning.map(open=>displayNote(open,0)).join(' · ')}</summary>
 <div>
 {tuning.map((open,r)=><label key={r}>String {r+1}
 <select data-edit={"tuning"+r} value={open} onChange={e=>change(x=>{
   x.tuning=[...tuning]
   x.tuning[r]=e.target.value
 },null,{field:"tuning"+r})}>
 {pitches.map(p=><option key={p} value={p}>{displayNote(p,0)}</option>)}
 </select></label>)}
 <button disabled={tuning.every((n,i)=>n===standard[i])}
   onClick={()=>change(x=>x.tuning=[...standard],null,{field:"tuning0"})}>Reset to standard</button>
 </div>
 </details>

 <section>{bars.map((bar,b)=><article key={b} className={m===b?'selected':''}
   aria-label={`Measure ${b+1}`} aria-current={m===b?'true':undefined}
   onClick={e=>{
     if(e.target.closest('button,input,textarea,label,nav'))return
     move(b===m?[...pos]:[b,0,s])
   }}>
 <button className="insertBar" title={`Add measure after ${b+1}`}
   aria-label={`Add measure after ${b+1}`}
   onKeyDown={e=>e.stopPropagation()} onClick={()=>add(b+1)}>
   <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14">
     <path d="M7 1.5V12.5M1.5 7H12.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
   </svg>
 </button>
 <aside>#{String(b+1).padStart(2,'0')}
 <input data-edit={"chord"+b} ref={node=>{chordFields.current[b]=node}} onFocus={()=>selectField(b,b===m?c:0)} onKeyDown={e=>navigateField(e,b,chordFields)}
   aria-label={'Chord '+(b+1)} placeholder="+ Chord" value={bar.chord} onChange={e=>change(x=>x.bars[b].chord=e.target.value,null,{field:"chord"+b})}/>
 {[-1,1].map(d=><button key={d} disabled={!bars[b+d]} aria-label={d<0?'Move earlier':'Move later'} onClick={()=>change(x=>x.bars.splice(b+d,0,...x.bars.splice(b,1)),[b+d,0,0],{before:[b,0,0]})}>{d<0?'←':'→'}</button>)}
 <button aria-label="Delete measure" disabled={bars.length===1} onClick={()=>change(x=>x.bars.splice(b,1),[Math.min(b,bars.length-2),0,0],{before:[b,0,0]})}>×</button></aside>
 <div className="scroll"><div className="staff" style={{gridTemplateColumns:`34px repeat(${bar.cols.length}, minmax(56px,1fr)) 36px`}}>
 {tuning.map((name,r)=><div className="line" key={r}><b>{displayNote(name,0)}</b>
 {[...bar.cols,null].map((col,i)=>{
   const on=b===m&&c===i&&s===r
   const pitch=displayNote(name,col?.[r])
   return <button key={i} aria-label={`String ${r+1} ${name} column ${i+1} ${col?.[r]??'empty'} ${pitch}`.trim()} ref={on?active:null} tabIndex={on?0:-1}
   className={on?'cursor':b===m&&c===i?'stripe':''}
   onClick={()=>move([b,i,r])}><em>{col?.[r]??(col?'':'+')}</em>{pitch&&<small>{pitch}</small>}</button>
 })}</div>)}
 <b aria-label="Lyrics">♪</b>
 {lyricsFor(bar).map((text,i)=>{
   const index=lyricOffsets[b]+i
   return <textarea data-edit={"lyrics"+index} key={i} className="lyrics" rows={1} placeholder="…" aria-label={`Lyrics for measure ${b+1}, note ${i+1}`}
     ref={node=>{lyricFields.current[index]=node}} onFocus={()=>selectField(b,i)} onKeyDown={e=>navigateField(e,index,lyricFields)}
     value={text} onChange={e=>change(x=>{
       const target=x.bars[b]
       target.lyrics=lyricsFor(target)
       target.lyrics[i]=e.target.value
     },null,{field:"lyrics"+index})}/>
 })}
 </div></div>
 {m===b&&<nav className="measureTools" aria-label={`Measure ${b+1} tools`}>
 <button disabled={!past.current.length} title="Undo (Ctrl+Z)" onClick={()=>history(past,future)}>↶ Undo</button>
 <button disabled={!future.current.length} title="Redo (Ctrl+Y or Ctrl+Shift+Z)" onClick={()=>history(future,past)}>↷ Redo</button>
 <button onClick={()=>column('insert')}>Insert column</button>
 <button disabled={c===0||c>=cols.length} title="Start a new measure at the selected column"
   onKeyDown={e=>e.stopPropagation()}
   onClick={()=>change(x=>splitMeasure(x.bars,m,c),[m+1,0,s])}>Split measure</button>
 <button disabled={c===cols.length} onClick={()=>column('remove')}>Delete column</button>
 <label><input type="checkbox" checked={auto} onChange={()=>{record(auto);toggle(!auto)}}/> Auto-advance</label>
 </nav>}
 </article>)}</section>
 <footer>Click a string to edit　 ·　 0–24 fret　 ·　 X mute　 ·　 Arrows move　 ·　 Delete clears one fret　 ·　 Enter adds a measure</footer>
 </fieldset></main>
}
