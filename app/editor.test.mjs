import test from 'node:test'
import assert from 'node:assert/strict'
import {blank,edit} from './editor.mjs'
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

import {newSong,measure} from './editor.mjs'
test('one empty four-position measure, expandable and independent',()=>{
 const {bars}=newSong()
 assert.equal(bars.length,1)
 assert.equal(bars[0].chord,'')
 assert.deepEqual(bars[0].cols,Array.from({length:4},blank))
 edit(bars[0].cols,4,2,7)
 assert.equal(bars[0].cols.length,5)
 assert.equal(measure().cols.length,4)
})
