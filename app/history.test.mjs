import test from 'node:test'
import assert from 'node:assert/strict'
import {historyShortcut,step} from './history.mjs'
import {newSong,insertMeasure,editBar} from './editor.mjs'

test('undo and both redo shortcuts work with English and Thai layouts',()=>{
  const action=(key,code,shiftKey=false)=>historyShortcut({key,code,ctrlKey:true,shiftKey})
  assert.equal(action('z','KeyZ'),'undo')
  assert.equal(action('y','KeyY'),'redo')
  assert.equal(action('Z','KeyZ',true),'redo')
  assert.equal(action('ผ','KeyZ'),'undo')
  assert.equal(action('ั','KeyY'),'redo')
  assert.equal(historyShortcut({key:'z'}),undefined)
})

test('undo and redo mixed edits across measures restore the original targets',()=>{
  const past=[],future=[],states=[newSong()]
  function edit(before,after,field,apply){
    const song=states.at(-1)
    past.push([song,before,after,field])
    const next=structuredClone(song)
    apply(next.bars)
    states.push(next)
  }
  const a=[0,0,0],b=[1,0,0]
  edit(a,a,null,bars=>editBar(bars[0],0,0,12))
  edit(a,b,null,bars=>insertMeasure(bars,1))
  edit(b,b,'chord1',bars=>bars[1].chord='G')
  edit(a,a,'lyrics0',bars=>bars[0].lyrics=['hello'])
  edit(b,b,'chord1',bars=>bars[1].chord='')
  edit(a,a,'lyrics0',bars=>bars[0].lyrics=[''])
  edit(a,a,null,bars=>editBar(bars[0],0,0,null))
  edit(b,a,null,bars=>bars.splice(1,1))
  const entries=past.slice()
  let current=states.at(-1)
  for(let i=entries.length-1;i>=0;i--){
    const result=step(past,future,current,true)
    assert.deepEqual(result,{song:states[i],position:entries[i][1],field:entries[i][3]})
    current=result.song
  }
  for(const [i,entry] of entries.entries()){
    const result=step(future,past,current,true)
    assert.deepEqual(result,{song:states[i+1],position:entry[2],field:entry[3]})
    current=result.song
  }
  assert.equal(step(future,past,current,true),undefined)
})
