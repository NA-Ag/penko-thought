import CalcWorker from './calc.worker?worker&inline'
import {archive,guard,zip} from './archive'
import type {SheetData} from './calcEngine'
import {fromBase64} from './files'
import {t} from './language'
import {blankPage,uid,type NotePage,type Notebook,type Page,type TablePage} from './model'
import {markdown,states} from './notebook'
import {paintPreview} from './paintPreview'
import {dec} from './protection'

export interface CalcBook{format:string;sheets:SheetData[]}
interface ShowBook{format:string;name?:string;slides:{items:{kind:string;hidden?:boolean;text?:unknown}[]}[]}

/** Reads a picture or the first frame of a Paint drawing, reduced to at most 1600 pixels a side. */
export async function readPicture(f:File):Promise<string>{
 let url=''
 try{
  let source:HTMLImageElement|HTMLCanvasElement
  if(/\.ppaint$/i.test(f.name))source=await paintPreview(await f.text())
  else{
   guard(/^image\/(png|jpeg|webp)$/.test(f.type))
   source=new Image();source.src=url=URL.createObjectURL(f);await source.decode()
  }
  const [w,h]=source instanceof HTMLImageElement?[source.naturalWidth,source.naturalHeight]:[source.width,source.height]
  guard(w>0&&h>0&&w*h<=40000000)
  const scale=Math.min(1,1600/Math.max(w,h)),c=document.createElement('canvas')
  c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale))
  c.getContext('2d')!.drawImage(source,0,0,c.width,c.height)
  const data=c.toDataURL('image/png')
  guard(data.length<=8000000)
  return data
 }finally{if(url)URL.revokeObjectURL(url)}
}

export async function fromWriter(file:File):Promise<NotePage>{
 const read=await archive(new Uint8Array(await file.arrayBuffer()))
 const json=async<T>(name:string):Promise<T>=>JSON.parse(dec.decode(await read(name)))
 const manifest=await json<{format:string;minReaderVersion:number}>('manifest.json')
 guard(manifest.format==='penko'&&manifest.minReaderVersion<=1)
 const doc=await json<{title?:string}>('document.json')
 const node=document.createElement('template')
 node.innerHTML=dec.decode(await read('content.html'))
 const p=blankPage('note',String(doc.title||file.name).slice(0,120),'Writer'),lines:string[]=[]
 for(const block of node.content.querySelectorAll('h1,h2,h3,h4,h5,h6,p,li,blockquote,tr')){
  if(block.parentElement?.closest('li,blockquote,tr'))continue
  const name=block.localName,text=block.textContent!.trim()
  if(!text)continue
  const start=name==='li'?'- ':name==='blockquote'?'> ':name[0]==='h'?'#'.repeat(Math.min(3,+name[1]))+' ':''
  lines.push(start+(name==='tr'?Array.from(block.children,x=>x.textContent).join(' | '):text))
 }
 p.body=lines.join('\n\n');guard(p.body.length>0&&p.body.length<=1000000)
 return p
}
export function writerFile(book:Notebook,p:Page):Blob{
 const parts:Record<string,string|Uint8Array<ArrayBuffer>>={mimetype:'application/vnd.penko.document','manifest.json':JSON.stringify({format:'penko',version:1,minReaderVersion:1,generator:'Penko Thought',savedAt:Date.now()}),'document.json':JSON.stringify({title:p.title})}
 const escape=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 let html=markdown(book,p).replace(/!\[\[[^\]\n]+\]\]\n?/g,'').split('\n').map(line=>{
  const head=line.match(/^(#{1,3}) /),tag=head?'h'+head[1].length:'p'
  return '<'+tag+'>'+escape(line.slice(head?.[0].length||0)).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>')+'</'+tag+'>'
 }).join('')
 for(const [i,a] of (p.art||[]).entries()){
  const path='media/picture-'+i+'.png'
  parts[path]=fromBase64(a.data.split(',')[1])
  html+='<p><img src="'+path+'" width="580"></p><p>'+escape(a.caption)+'</p>'
 }
 parts['content.html']=html;return zip(parts)
}
export function showOutline(data:ShowBook):NotePage{
 guard(data.format==='present1'&&Array.isArray(data.slides)&&data.slides.length<=500)
 const p=blankPage('note',String(data.name||'Penko Show').slice(0,120),'Show')
 p.body=data.slides.map((s,i)=>{
  const lines=s.items.flatMap(o=>['text','chart','table','diagram'].includes(o.kind)&&!o.hidden&&typeof o.text==='string'?[o.text.trim()]:[]).filter(Boolean)
  return '## '+(lines.shift()||t('Slide ','Diapositiva ')+(i+1))+'\n\n'+lines.join('\n\n')
 }).join('\n\n')
 guard(p.body.length<=1000000&&p.body.length);return p
}
export function showFile(p:Page):Blob{
 const groups:{title:string;body:string[]}[]=[]
 for(const line of p.body.split('\n')){
  if(/^#{1,3} /.test(line))groups.push({title:line.replace(/^#+ /,''),body:[]})
  else if(line.trim()){
   if(!groups.length)groups.push({title:p.title,body:[]})
   groups.at(-1)!.body.push(line.replaceAll('**',''))
  }
 }
 if(!groups.length)groups.push({title:p.title,body:[]})
 const slides=[]
 for(const g of groups){
  const lines:string[]=[]
  for(const paragraph of g.body){
   const chars=Array.from(paragraph)
   for(let i=0;i<chars.length;i+=46)lines.push(chars.slice(i,i+46).join(''))
  }
  for(let i=0;i<Math.max(1,lines.length);i+=7){
   const items=[{kind:'rect',x:70,y:60,w:100,h:12,color:'#e9a427',size:32,text:'',bold:false},
    {kind:'text',x:70,y:100,w:1050,h:152,color:'#392918',size:g.title.length>32?34:52,text:g.title,bold:true}]
   if(lines.length)items.push({kind:'text',x:70,y:258,w:1050,h:360,color:'#4c4134',size:30,text:lines.slice(i,i+7).join('\n'),bold:false})
   slides.push({bg:'#fff9ed',transition:'fade',notes:'',items})
  }
 }
 guard(slides.length<=500)
 return new Blob([JSON.stringify({format:'present1',name:p.title,slides})])
}
export function checkCalc(data:CalcBook){
 guard(data.format==='calc1'&&Array.isArray(data.sheets)&&data.sheets.length>0&&data.sheets.length<=100)
 return data
}
/** Calculates the values away from the page and stops after five seconds. */
export async function sheetRows(data:CalcBook,tab:number,range:string):Promise<string[][]>{
 const worker=new CalcWorker()
 let timer=0
 try{return await new Promise<string[][]>((resolve,reject)=>{
  timer=window.setTimeout(reject,5000)
  worker.onmessage=(e:MessageEvent<{matrix?:string[][]}>)=>e.data.matrix?resolve(e.data.matrix):reject()
  worker.onerror=reject
  worker.postMessage({sheets:data.sheets.map(({name,cells})=>({name,cells})),tab,range})
 })}finally{clearTimeout(timer);worker.terminate()}
}
export function matrixPage(name:string,rows:string[][]):TablePage{
 const p=blankPage('table',name.slice(0,120),'Calc'),[headers,...data]=rows
 p.first=headers[0].slice(0,80)||'A'
 const fields=p.fields=headers.slice(1).map((s,i)=>{
  const values=data.map(r=>r[i+1]).filter(Boolean)
  const numeric=values.length&&values.every(x=>/^-?\d+(\.\d+)?$/.test(x)&&Number.isFinite(+x))
  return {id:uid(),title:s.slice(0,80)||String.fromCharCode(66+i),type:numeric?'number' as const:'text' as const}
 })
 p.items=data.map(r=>({id:uid(),text:r[0],tag:'',date:'',state:0,values:Object.fromEntries(fields.map((f,k)=>[f.id,r[k+1]]))}))
 return p
}
export function calcFile(p:TablePage):Blob{
 const fields=p.fields||[],cells:[string,string][]=[]
 const rows=[[p.first||t('Task','Tarea'),...fields.map(f=>f.title),t('Status','Estado'),t('Due date','Fecha límite'),t('Tag','Etiqueta')],
  ...p.items.map(i=>[i.text,...fields.map(f=>i.values?.[f.id]||''),states()[i.state],i.date,i.tag])]
 rows.forEach((row,j)=>row.forEach((value,k)=>{
  if(value)cells.push([String.fromCharCode(65+k)+(j+1),value.startsWith('=')?"'"+value:value])
 }))
 return new Blob([JSON.stringify({format:'calc1',sheets:[{name:'Thought',cells,styles:[]}]})])
}
