const names=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']
export const standard=['E4','B3','G3','D3','A2','E2']
export const pitches=[1,2,3,4,5].flatMap(octave=>names.map(name=>name+octave))
export function tuningFor(song){
  const t=song.tuning
  return Array.isArray(t)&&t.length===6&&t.every(n=>pitches.includes(n))?t:standard
}
export function noteName(open,fret){
  if(!Number.isInteger(fret))return ''
  const pitch=pitches.indexOf(open)+fret
  return names[pitch%12]+(1+Math.floor(pitch/12))
}
export function splitMeasure(bars,index,column){
  const {cols}=bars[index]
  if(column<=0||column>=cols.length)return
  bars.splice(index+1,0,{chord:'',cols:cols.splice(column)})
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
