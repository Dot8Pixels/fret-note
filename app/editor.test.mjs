import {noteTabTarget} from './editor.mjs'
test('Tab appends only at the final column or its auto-advance placeholder',()=>{
 const bars=[measure(),measure()]
 for(const c of [0,2,3,4])for(let s=0;s<6;s++){
   assert.deepEqual(noteTabTarget(bars,[0,c,s]),{position:[1,0,s],append:false})
 }
 assert.deepEqual(noteTabTarget(bars,[1,2,2]),{position:[1,3,2],append:false})
 for(const c of [3,4])assert.deepEqual(noteTabTarget(bars,[1,c,2]),{position:[1,4,2],append:true})
 bars[1].lyrics=['a','b','c','d']
 editBar(bars[1],4,2,'insert')
 assert.equal(bars.length,2)
 assert.deepEqual(bars[1].cols[4],blank())
 assert.equal(bars[1].lyrics[4],'')
})
import {detectKey} from './editor.mjs'
test('chord tones and resolutions distinguish otherwise ambiguous notes',()=>{
 const tuning=['C4',...standard.slice(1)]
 const cols=[5,0,4,0,3,0,0,7,0,8,0,0].flatMap((count,i)=>
   Array.from({length:count},()=>[i,null,null,null,null,null]))
 const estimate=(...labels)=>detectKey(labels.map((chord,i)=>({chord,cols:i?[blank()]:cols})),tuning)?.label
 assert.equal(estimate('','unknown'),undefined)
 assert.equal(estimate('G','C','Am','Dm','G'),'C Major / A Minor')
 assert.equal(estimate('Dm7','Am'),'C Major / A Minor')
 assert.equal(estimate('G7','C/E'),'C Major / A Minor')
 assert.equal(estimate('D7','G'),'G Major / E Minor')
 assert.equal(estimate('E7','Am'),'C Major / A Minor')
})
test('live key detection follows major and minor triads in all transpositions',()=>{
 const tuning=['C4',...standard.slice(1)]
 const analyze=frets=>detectKey([{chord:'C',cols:frets.map(f=>[f,null,null,null,null,'x'])}],tuning)
 assert.equal(analyze([0,7]),null)
 assert.equal(analyze([0,2,4,5,7,9,11])?.label,'C Major / A Minor')
 const pairs=['C Major / A Minor','Db Major / Bb Minor','D Major / B Minor',
   'Eb Major / C Minor','E Major / C# Minor','F Major / D Minor',
   'F# Major / D# Minor','G Major / E Minor','Ab Major / F Minor',
   'A Major / F# Minor','Bb Major / G Minor','B Major / G# Minor']
 for(let i=0;i<12;i++){
   for(const third of [4,3]){
     const key=analyze([i,i+third,i+7])
     assert.equal(key?.label,pairs[(i+(third===3?3:0))%12])
   }
 }
 assert.equal(noteName('E4',6,analyze([5,9,12])),'Bb4')
 assert.equal(noteName('E4',6,analyze([11,15,18])),'A#4')
})
import test from 'node:test'
import assert from 'node:assert/strict'
import {blank,edit,standard,noteName,tuningFor} from './editor.mjs'
test('pitch labels follow each open string and cross octave boundaries',()=>{
 assert.deepEqual(tuningFor({}),standard)
 assert.equal(noteName('E4',0),'E4')
 assert.equal(noteName('E4',2),'F#4')
 assert.equal(noteName('B3',1),'C4')
 assert.equal(noteName('E2',24),'E4')
 assert.equal(noteName('E2','x'),'')
 assert.equal(noteName('E2',null),'')
 const song=newSong()
 song.tuning[5]='D2'
 assert.equal(noteName(tuningFor(song)[5],3),'F2')
 assert.equal(newSong().tuning[5],'E2')
})
test('clear one fret and shift whole columns independently',()=>{
 const a=[blank(),blank()]
 edit(a,0,0,12); edit(a,0,4,0); edit(a,1,2,'x')
 edit(a,0,0,null)
 assert.equal(a[0][4],0)
 edit(a,0,0,'insert')
 assert.equal(a[2][2],'x')
 edit(a,1,0,'remove')
 assert.equal(a[1][2],'x')
 edit(a,2,0,24)
 assert.equal(a.length,3)
})

import {newSong,measure,insertMeasure,splitMeasure,editBar,lyricsFor} from './editor.mjs'
test('lyrics stay aligned through edits, insertion, removal and splitting',()=>{
 const bars=[{...measure(),lyrics:['one','สอง','three','four']}]
 editBar(bars[0],1,2,5)
 editBar(bars[0],1,0,'insert')
 assert.deepEqual(lyricsFor(bars[0]),['one','','สอง','three','four'])
 editBar(bars[0],0,0,'remove')
 splitMeasure(bars,0,2)
 assert.deepEqual(bars.map(lyricsFor),[['','สอง'],['three','four']])
})
test('split before the selected column, preserving groups and following bars',()=>{
 const bars=[measure(),measure()]
 bars[0].chord='C'
 bars[0].lyrics='First line'
 bars[0].cols[0][2]=3
 bars[0].cols[2]=[12,null,0,'x',null,3]
 bars[1].chord='G'
 const [first,last]=structuredClone(bars)
 splitMeasure(bars,0,0)
 splitMeasure(bars,0,4)
 assert.deepEqual(bars,[first,last])
 splitMeasure(bars,0,2)
 assert.deepEqual(bars,[{chord:'C',lyrics:['First line',''],cols:first.cols.slice(0,2)},
   {chord:'',lyrics:['',''],cols:first.cols.slice(2)},last])
})
test('insert a blank bar between two existing chords without changing either',()=>{
 const bars=['C','G'].map(chord=>({...measure(),chord}))
 bars[1].cols[0][2]=7
 const original=structuredClone(bars)
 insertMeasure(bars,1)
 assert.deepEqual(bars,[original[0],measure(),original[1]])
})
test('one empty four-position measure, expandable and independent',()=>{
 const {bars}=newSong()
 assert.equal(bars.length,1)
 assert.equal(bars[0].chord,'')
 assert.deepEqual(bars[0].cols,Array.from({length:4},blank))
 edit(bars[0].cols,4,2,7)
 assert.equal(bars[0].cols.length,5)
 assert.equal(measure().cols.length,4)
})
