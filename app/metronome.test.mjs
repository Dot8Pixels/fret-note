import test from 'node:test'
import assert from 'node:assert/strict'
import {tapTempo,clickTrack} from './metronome.mjs'

test('tap tempo averages intervals and resets after a pause',()=>{
  const taps=[]
  assert.equal(tapTempo(taps,0),undefined)
  assert.equal(tapTempo(taps,500),120)
  assert.equal(tapTempo(taps,1200),100)
  assert.equal(tapTempo(taps,4000),undefined)
  assert.equal(tapTempo(taps,6000),30)
})

import {defaults,renderBar,patterns,sounds} from './metronome.mjs'
test('all voices and subdivisions have correctly spaced pulses and silence muted beats',()=>{
  for(const sound of Object.keys(sounds))for(const [pattern,offsets] of Object.entries(patterns)){
    const data=renderBar(48000,{...defaults,levels:[3,2,1,0],bpm:120,pattern,sound})
    assert.equal(data.length,96000)
    const peak=i=>Math.max(...data.slice(i,i+500))
    for(const offset of offsets)assert.ok(peak(Math.round(24000*offset))>0.1)
    assert.ok(peak(0)>peak(24000)&&peak(24000)>peak(48000))
    assert.ok(data.slice(72000).every(v=>v===0))
  }
})
test('audio clock tracks beats, tempo changes, volume and manual stop',()=>{
  let source
  const param=()=>({value:0,setTargetAtTime(v){this.value=v}})
  const gain=param()
  const context={
    currentTime:10,sampleRate:48000,
    createBufferSource:()=>source={connect(){},start(t,offset){this.offset=offset},stop(){this.stopped=true},disconnect(){}},
    createGain:()=>({gain,connect(){},disconnect(){}}),
    createBuffer:(_,length)=>{const data=new Float32Array(length);return {getChannelData:()=>data}}
  }
  const settings={...defaults,minutes:1}
  const track=clickTrack(context,settings)
  assert.equal(source.stopped,undefined)
  context.currentTime=11.125
  assert.deepEqual(track.read(),{beat:1,flash:false})
  track.update({...settings,bpm:120,volume:12})
  assert.equal(source.offset,.75)
  assert.equal(gain.value,.12)
  context.currentTime=11.4
  assert.equal(track.read().beat,2)
  context.currentTime=70
  assert.equal(source.stopped,undefined)
  assert.equal(track.read().beat,3)
  track.stop()
  assert.equal(source.stopped,true)
})
