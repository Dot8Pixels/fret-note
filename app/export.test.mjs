import test from 'node:test'
import assert from 'node:assert/strict'
import {createCanvas} from '@napi-rs/canvas'
import {PDFDocument} from 'pdf-lib'
import {newSong,measure} from './editor.mjs'
import {defaults,layout,pdfBytes} from './export.mjs'

test('large zoom splits long measures without dropping notes or lyrics',()=>{
  const song=newSong()
  song.bars=[{chord:'Am',cols:Array.from({length:60},()=>[12,0,'x',null,null,null]),lyrics:Array(60).fill('ใจ')}]
  const ctx=createCanvas(10,10).getContext('2d')
  const doc=layout(ctx,song,{...defaults,paper:'A5',landscape:true,zoom:150})
  assert.ok(doc.pages.length>1)
  assert.equal(doc.pages.flat().filter(x=>x.fret).length,180)
  assert.equal(doc.pages.flat().filter(x=>x.value==='ใจ').length,60)
  assert.ok(doc.pages.flat().every(x=>x.top*doc.scale<doc.height-doc.margin))
})
test('export uses requested page dimensions and hides optional labels',async()=>{
  const song=newSong()
  song.bars.push(measure())
  song.bars[0].lyrics=['word']
  song.bars[0].chord='Dm'
  const canvas=createCanvas(10,10)
  const doc=layout(canvas.getContext('2d'),song,{...defaults,paper:'Letter',landscape:true,chords:false,lyrics:false})
  assert.ok(!doc.pages.flat().some(x=>['word','Dm'].includes(x.value)))
  const pdf=await PDFDocument.load(await pdfBytes(doc,song.title,canvas))
  assert.deepEqual(pdf.getPage(0).getSize(),{width:792,height:612})
})
