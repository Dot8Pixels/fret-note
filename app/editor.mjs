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
  return {title:'Untitled',artist:'',bars:[measure()]}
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
