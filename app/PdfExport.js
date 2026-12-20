'use client'
import {useEffect,useRef,useState} from 'react'
import {defaults,papers,layout,paint,pdfBytes} from './export.mjs'

export default function PdfExport({song,disabled}){
  const dialog=useRef(null),preview=useRef(null)
  const [options,set]=useState(defaults)
  const [open,show]=useState(false)
  const [index,go]=useState(0)
  const [doc,ready]=useState(null)
  const [error,report]=useState('')
  const [busy,working]=useState(false)
  useEffect(()=>{
    if(!open)return
    try{
      const result=layout(preview.current.getContext('2d'),song,options)
      ready(result)
      go(0)
      report('')
    }catch(e){ready(null);report(e.message)}
  },[options,open,song])
  useEffect(()=>{
    if(doc&&open)paint(preview.current,doc,index)
  },[doc,index,open])
  function change(field,value){set({...options,[field]:value})}
  async function download(){
    working(true)
    try{
      const data=await pdfBytes(doc,song.title,document.createElement('canvas'))
      const url=URL.createObjectURL(new Blob([data],{type:'application/pdf'}))
      const link=document.createElement('a')
      link.href=url
      link.download=(song.title.replace(/[<>:"/\\|?*]/g,'').trim()||'FretNote')+'.pdf'
      document.body.append(link)
      link.click()
      link.remove()
      setTimeout(()=>URL.revokeObjectURL(url),60000)
      report('')
    }catch{report('Could not create PDF. Try a smaller paper size or fewer pages.')}
    finally{working(false)}
  }
  return <>
    <button disabled={disabled} onClick={()=>{dialog.current.showModal();show(true)}}>
      <svg aria-hidden="true" viewBox="0 0 20 20"><path d="M10 2v11m-5-5 5 5 5-5M3 13v4h14v-4"/></svg>Export PDF</button>
    <dialog className="pdfExport" ref={dialog} aria-label="Export tablature" onClose={()=>show(false)}>
      <nav><strong>Export PDF</strong><button onClick={()=>dialog.current.close()}>Close</button></nav>
      <div className="pdfGrid">
        <fieldset disabled={busy}>
          <label>Paper size<select value={options.paper} onChange={e=>change('paper',e.target.value)}>
            {Object.keys(papers).map(p=><option key={p}>{p}</option>)}
          </select></label>
          <label>Orientation<select value={String(options.landscape)} onChange={e=>change('landscape',e.target.value==='true')}>
            <option value="false">Portrait</option><option value="true">Landscape</option>
          </select></label>
          <label>Tab zoom · {options.zoom}%<input type="range" min="60" max="180" step="5" value={options.zoom} onChange={e=>change('zoom',+e.target.value)}/></label>
          <label>Margins · {options.margin} mm<input type="range" min="6" max="24" value={options.margin} onChange={e=>change('margin',+e.target.value)}/></label>
          <label>Max measures per row<select value={options.perRow} onChange={e=>change('perRow',+e.target.value)}>
            {[1,2,3,4,5,6].map(n=><option key={n}>{n}</option>)}
          </select></label>
          {Object.entries({chords:'Chords',lyrics:'Lyrics',numbers:'Measure numbers',pitches:'Pitch labels'}).map(([k,name])=>
            <label key={k}><input type="checkbox" checked={options[k]} onChange={e=>change(k,e.target.checked)}/> {name}</label>)}
          <button onClick={()=>set({...defaults})}>Reset settings</button>
          <button className="primary" disabled={!doc} onClick={download}>{busy?'Creating PDF…':'Download PDF'}</button>
          {error&&<div role="alert">{error}</div>}
        </fieldset>
        <div className="paperPreview">
          <div><button disabled={!index} onClick={()=>go(index-1)}>Previous</button>
            {doc?'Page '+(index+1)+' of '+doc.pages.length:'Preview'}
            <button disabled={!doc||index>=doc.pages.length-1} onClick={()=>go(index+1)}>Next</button></div>
          <canvas hidden={!doc} ref={preview} aria-label="Tablature page preview"/>
        </div>
      </div>
    </dialog>
  </>
}
