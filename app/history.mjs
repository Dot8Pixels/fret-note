export function historyShortcut(event){
  if(!(event.ctrlKey||event.metaKey)||event.altKey||event.isComposing)return
  const key=event.key.toLowerCase()
  const letter=/^[a-z]$/.test(key)?key:event.code?.slice(3).toLowerCase()
  if(letter==='z')return event.shiftKey?'redo':'undo'
  if(letter==='y'&&!event.shiftKey)return 'redo'
}

// Keep both targets with the edit so later navigation cannot change redo focus.
export function step(from,to,song,auto){
  if(!from.length)return
  const entry=from.pop()
  if(typeof entry==='boolean'){
    to.push(auto)
    return {auto:entry}
  }
  const [snapshot,position,reverse,field]=entry
  to.push([song,reverse,position,field])
  return {song:snapshot,position:[...position],field}
}
