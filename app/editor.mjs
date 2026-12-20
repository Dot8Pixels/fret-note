const names=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']
export const standard=['E4','B3','G3','D3','A2','E2']
export const pitches=[1,2,3,4,5].flatMap(octave=>names.map(name=>name+octave))
export function tuningFor(song){
  const t=song.tuning
  return Array.isArray(t)&&t.length===6&&t.every(n=>pitches.includes(n))?t:standard
}
const flats=['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B']
// Krumhansl-Kessler profiles, ordered chromatically from the tonic.
// https://rnhart.net/articles/key-finding/
const profiles=[
  [6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88],
  [6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17]
]
function normalize(values){
  const mean=values.reduce((a,b)=>a+b,0)/12
  const centered=values.map(n=>n-mean)
  const norm=Math.hypot(...centered)||1
  return centered.map(n=>n/norm)
}
const candidates=profiles.flatMap((profile,minor)=>{
  const weights=normalize(profile)
  return names.map((_,root)=>{
    const major=(root+(minor?3:0))%12
    const flat=[1,3,5,8,10].includes(major)
    const spelling=flat?flats:names
    const label=spelling[major]+' Major / '+spelling[(major+9)%12]+' Minor'
    return {label,flat,major,
      weights:weights.map((_,i)=>weights[(i-root+12)%12])}
  })
})
const chordIntervals={
  '':[0,4,7],maj:[0,4,7],m:[0,3,7],min:[0,3,7],
  '7':[0,4,7,10],maj7:[0,4,7,11],m7:[0,3,7,10],
  dim:[0,3,6],sus2:[0,2,7],sus4:[0,5,7]
}
function parseChord(text){
  const match=text?.trim().replaceAll('♯','#').replaceAll('♭','b')
    .match(/^([A-Ga-g])([#b]?)(maj7|maj|min|m7|m|7|dim|sus2|sus4)?(?:\/[A-Ga-g][#b]?)?$/)
  if(!match)return null
  const root=(names.indexOf(match[1].toUpperCase())+12+(match[2]==='#'?1:match[2]?-1:0))%12
  const intervals=chordIntervals[match[3]??'']
  return {root,third:intervals[1],tones:intervals.map(n=>(root+n)%12)}
}
function chordEvidence(chords,major){
  const scale=[0,2,4,5,7,9,11].map(n=>(major+n)%12)
  let count=0,fit=0,resolution=0
  chords.forEach((chord,i)=>{
    if(!chord)return
    count++
    if(chord.tones.every(n=>scale.includes(n)))fit++
    const prev=chords[i-1]
    if(prev?.third!==4||prev.root!==(chord.root+7)%12)return
    if((chord.root===major&&chord.third===4)||
       (chord.root===scale[5]&&chord.third===3&&chord.tones.includes(scale[2])))resolution++
  })
  // Keep isolated annotations from swamping a short melody.
  return count<2?0:0.24*(fit/count-0.5)+0.1*Math.min(1,4*resolution/count)
}
export function detectKey(bars,tuning){
  const offsets=tuning.map(open=>pitches.indexOf(open))
  const counts=Array(12).fill(0)
  for(const bar of bars)for(const col of bar.cols){
    col.forEach((fret,i)=>{
      if(Number.isInteger(fret))counts[(offsets[i]+fret)%12]++
    })
  }
  if(counts.filter(Boolean).length<3)return null
  const notes=normalize(counts)
  const chords=bars.map(bar=>parseChord(bar.chord))
  const evidence=names.map((_,major)=>chordEvidence(chords,major))
  const ranked=candidates.map(key=>({
    key,score:key.weights.reduce((sum,w,i)=>sum+w*notes[i],0)+evidence[key.major]
  })).sort((a,b)=>b.score-a.score)
  // Relative keys agree on the signature, so compare against a different pair.
  const best=ranked[0]
  const next=ranked.find(entry=>entry.key.major!==best.key.major)
  return best.score>=0.45&&best.score-next.score>=0.05?best.key:null
}
export function noteName(open,fret,key){
  if(!Number.isInteger(fret))return ''
  const pitch=pitches.indexOf(open)+fret
  const pc=pitch%12
  const name=key?.major===6&&pc===5?'E#':(key?.flat?flats:names)[pc]
  return name+(1+Math.floor(pitch/12))
}
export function lyricsFor(bar){
  const values=Array.isArray(bar.lyrics)?bar.lyrics:[bar.lyrics]
  return bar.cols.map((_,i)=>values[i]??'')
}
export function noteTabTarget(bars,[m,c,s]){
  if(m<bars.length-1)return {position:[m+1,0,s],append:false}
  const end=bars[m].cols.length
  return {position:[m,Math.min(c+1,end),s],append:c>=end-1}
}
export function editBar(bar,index,string,value){
  const lyrics=lyricsFor(bar)
  if(value==='insert')lyrics.splice(index,0,'')
  if(value==='remove')lyrics.splice(index,1)
  edit(bar.cols,index,string,value)
  if(bar.lyrics!==undefined)bar.lyrics=bar.cols.map((_,i)=>lyrics[i]??'')
}
export function splitMeasure(bars,index,column){
  const {cols}=bars[index]
  if(column<=0||column>=cols.length)return
  const right={chord:''}
  if(bars[index].lyrics!==undefined){
    const lyrics=lyricsFor(bars[index])
    right.lyrics=lyrics.splice(column)
    bars[index].lyrics=lyrics
  }
  right.cols=cols.splice(column)
  bars.splice(index+1,0,right)
}
export function insertMeasure(bars,index){
  bars.splice(index,0,measure())
}
export const blank=()=>Array(6).fill(null)
export function measure(){
  return {chord:'',cols:Array.from({length:4},blank)}
}
export function newSong(){
  return {title:'Untitled',artist:'',tuning:[...standard],bars:[measure()]}
}
export function edit(cols,index,string,value){
  if(value==='insert') cols.splice(index,0,blank())
  else if(value==='remove'){
    cols.splice(index,1)
    if(!cols.length) cols.push(blank())
  } else {
    if(index===cols.length) cols.push(blank())
    cols[index][string]=value
  }
}
