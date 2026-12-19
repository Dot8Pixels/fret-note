import assert from 'node:assert/strict'
import {newSong} from '../app/editor.mjs'

const base='http://127.0.0.1:3000/api/song'
async function request(method,id,data){
  const res=await fetch(base+(id?'?id='+id:''),{
    method,headers:{'Content-Type':'application/json'},body:JSON.stringify(data)
  })
  assert.ok(res.ok,method+' '+res.status)
  if(res.status!==204)return res.json()
}
const song={...newSong(),title:'Library test '+Date.now()}
song.tuning[5]='D2'
song.bars[0].lyrics=['ทด','สอบ','Second','line']
const created=new Set()
try{
  for(let i=0;i<2;i++){
    const {id}=await request('PUT',null,song)
    assert.ok(id?.startsWith('song-library-test-'))
    created.add(id)
  }
  assert.equal(created.size,2)
  const [a,b]=created
  const updated={...song,title:'Updated test'}
  await request('PUT',a,updated)
  assert.deepEqual(await request('GET',a),updated)
  assert.deepEqual(await request('GET',b),song)
  assert.equal((await request('GET')).filter(row=>created.has(row.id)).length,2)
}finally{
  for(const id of created)await request('DELETE',id)
}
assert.ok(!(await request('GET')).some(row=>created.has(row.id)))
console.log('Library round trip passed')
