import {lyricsFor,tuningFor,noteName,detectKey} from './editor.mjs'

export const papers={A4:[595.28,841.89],Letter:[612,792],A5:[419.53,595.28],Legal:[612,1008]}
export const defaults={paper:'A4',landscape:false,zoom:100,margin:14,perRow:3,chords:true,lyrics:true,numbers:true,pitches:false}
const ink='#172c30',accent='#146553',muted='#56686b'
const font=(size,bold=false)=>(bold?'bold ':'')+size+'px Tahoma, Arial, sans-serif'

function wrap(ctx,text,width,size,bold=false){
  ctx.font=font(size,bold)
  const lines=[]
  for(const paragraph of text.split('\n')){
    let line=''
    for(const {segment} of new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(paragraph)){
      if(line&&ctx.measureText(line+segment).width>width){lines.push(line);line=''}
      line+=segment
    }
    lines.push(line)
  }
  return lines
}

export function layout(ctx,song,opt){
  const [w,h]=papers[opt.paper]
  const width=opt.landscape?h:w,height=opt.landscape?w:h
  const margin=opt.margin*72/25.4
  const scale=opt.zoom/100
  const area=(width-2*margin)/scale
  const bottom=(height-margin-22)/scale
  const tuning=tuningFor(song), key=detectKey(song.bars,tuning)
  const pages=[]
  let page,y
  function nextPage(){
    page=[]
    pages.push(page)
    y=margin/scale
  }
  function text(value,x,top,size,color=ink,bold=false,align='left',max=area){
    if(value!=='')page.push({value:String(value),x,top,size,color,bold,align,max})
  }
  function line(x,top,x2,y2,weight=.6){page.push({x,top,x2,y2,weight})}
  function room(space){
    if(y+space>bottom)nextPage()
    if(y+space>bottom)throw Error('This row is too tall. Reduce zoom or use a larger page.')
  }
  nextPage()
  text(song.title||'Untitled',0,y+21,21,ink,true)
  y+=28
  if(song.artist){text(song.artist,0,y+10,10,muted);y+=16}
  text('Tuning   '+tuning.join('   ')+(key?'      /      '+key.label:''),0,y+10,9,accent,true)
  y+=20
  line(0,y,area,y,1)
  y+=14

  const available=area-24
  const gap=opt.pitches?24:19
  const capacity=Math.max(1,Math.floor(available/gap))
  let row=[],count=0
  function flush(){
    if(!count)return
    const spacing=opt.pitches?21:13
    const cell=available/count
    for(const part of row){
      part.words=part.cols.map((_,i)=>opt.lyrics&&part.words[i]?wrap(ctx,part.words[i],cell-3,9):[])
      part.label=opt.chords&&part.chord?wrap(ctx,part.chord,cell*part.cols.length-6,11,true):[]
    }
    const heading=Math.max(1,...row.map(p=>p.label.length))*15+(opt.numbers?11:0)
    const lyricHeight=Math.max(0,...row.flatMap(p=>p.words.map(l=>l.length)))*13
    const depth=heading+spacing*5+(opt.pitches?18:9)+lyricHeight
    room(depth)
    const top=y+heading+4
    for(let r=0;r<6;r++){
      const yy=top+r*spacing
      text(tuning[r],0,yy+3,9,muted,false,'left',22)
      line(24,yy,area,yy)
    }
    let x=24
    for(const part of row){
      if(opt.numbers)text(part.number+(part.offset?' cont.':''),x+3,y+7,7,muted,false,'left',cell*part.cols.length-5)
      part.label.forEach((word,i)=>text(word,x+3,top-10-(part.label.length-1-i)*15,11,accent,true))
      line(x,top,x,top+spacing*5,1)
      part.cols.forEach((col,i)=>{
        const center=x+cell/2
        col.forEach((fret,r)=>{
          if(fret===null)return
          const yy=top+r*spacing
          page.push({fret:String(fret),x:center,top:yy})
          if(opt.pitches)text(noteName(tuning[r],fret,key),center,yy+12,7,muted,false,'center')
        })
        part.words[i].forEach((word,j)=>text(word,center,top+spacing*5+(opt.pitches?26:17)+13*j,9,ink,false,'center'))
        x+=cell
      })
    }
    line(area,top,area,top+spacing*5,1.2)
    y+=depth+19
    row=[];count=0
  }
  song.bars.forEach((bar,index)=>{
    const lyrics=lyricsFor(bar)
    for(let offset=0;offset<bar.cols.length;offset+=capacity){
      const cols=bar.cols.slice(offset,offset+capacity)
      if(count+cols.length>capacity||row.length>=opt.perRow)flush()
      row.push({cols,number:index+1,offset,chord:bar.chord,words:lyrics.slice(offset,offset+cols.length)})
      count+=cols.length
    }
  })
  flush()
  return {pages,width,height,margin,scale}
}

export function paint(canvas,doc,index,resolution=2){
  const {width,height,margin,scale,pages}=doc
  canvas.width=Math.round(width*resolution)
  canvas.height=Math.round(height*resolution)
  const ctx=canvas.getContext('2d')
  ctx.scale(canvas.width/width,canvas.height/height)
  ctx.fillStyle='white'
  ctx.fillRect(0,0,width,height)
  ctx.fillStyle=muted
  ctx.font=font(8,true)
  ctx.fillText('FretNote',margin,height-margin)
  ctx.textAlign='right'
  ctx.fillText((index+1)+' / '+pages.length,width-margin,height-margin)
  ctx.translate(margin,0)
  ctx.scale(scale,scale)
  for(const item of pages[index]){
    const {x,top}=item
    if(item.weight){
      ctx.strokeStyle='#57666a'
      ctx.lineWidth=item.weight
      ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(item.x2,item.y2);ctx.stroke()
    }else if(item.fret!==undefined){
      ctx.font=font(11,true)
      const size=ctx.measureText(item.fret).width+3
      ctx.fillStyle='white'
      ctx.fillRect(x-size/2,top-5,size,10)
      ctx.fillStyle=ink
      ctx.textAlign='center'
      ctx.fillText(item.fret,x,top+4)
    }else{
      ctx.fillStyle=item.color
      ctx.textAlign=item.align
      ctx.font=font(item.size,item.bold)
      ctx.fillText(item.value,x,top,item.max)
    }
  }
}
export async function pdfBytes(doc,title,canvas){
  const {PDFDocument}=await import('pdf-lib')
  const pdf=await PDFDocument.create()
  pdf.setTitle(title)
  pdf.setCreator('FretNote')
  for(let i=0;i<doc.pages.length;i++){
    paint(canvas,doc,i,4)
    const image=await pdf.embedJpg(canvas.toDataURL('image/jpeg',.97))
    const page=pdf.addPage([doc.width,doc.height])
    page.drawImage(image,{width:doc.width,height:doc.height})
  }
  return pdf.save()
}
