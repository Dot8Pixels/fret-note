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

import {newSong,measure,insertMeasure,splitMeasure} from './editor.mjs'
test('split before the selected column, preserving groups and following bars',()=>{
 const bars=[measure(),measure()]
 bars[0].chord='C'
 bars[0].cols[0][2]=3
 bars[0].cols[2]=[12,null,0,'x',null,3]
 bars[1].chord='G'
 const [first,last]=structuredClone(bars)
 splitMeasure(bars,0,0)
 splitMeasure(bars,0,4)
 assert.deepEqual(bars,[first,last])
 splitMeasure(bars,0,2)
 assert.deepEqual(bars,[{chord:'C',cols:first.cols.slice(0,2)},
   {chord:'',cols:first.cols.slice(2)},last])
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
