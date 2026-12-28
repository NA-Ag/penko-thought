import {guard,zip} from './archive'
import {readPicture} from './exchange'
import {fromBase64} from './files'
import {t} from './language'
import {blankPage,type NotePage,type Notebook} from './model'
import {markdown} from './notebook'

export interface Found{file:File;folder:string}
const picture=/\.(png|jpe?g|webp)$/i
const base=(path:string)=>path.split('/').at(-1)!

/** Every file that was dropped, looking inside folders. */
export async function droppedFiles(data:DataTransfer):Promise<Found[]>{
 const entries=[...data.items].map(i=>i.webkitGetAsEntry?.()).filter(e=>!!e),plain=[...data.files],out:Found[]=[]
 if(!entries.some(e=>e.isDirectory))return plain.map(file=>({file,folder:''}))
 async function walk(entry:FileSystemEntry,folder:string){
  if(entry.name.startsWith('.')||out.length>=5000)return
  if(entry.isFile)return void out.push({file:await new Promise<File>((done,no)=>(entry as FileSystemFileEntry).file(done,no)),folder})
  const reader=(entry as FileSystemDirectoryEntry).createReader()
  while(true){
   const some=await new Promise<FileSystemEntry[]>((done,no)=>reader.readEntries(done,no))
   if(!some.length)break
   for(const e of some)await walk(e,folder?folder+' / '+entry.name:entry.name)
  }
 }
 for(const e of entries)await walk(e,'')
 return out
}
/** Tags at the top of a file become page tags. Other properties stay visible as text. */
function properties(text:string){
 const m=/^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(text)
 if(!m||!/^[\w -]+:/m.test(m[1]))return {body:text,tags:[] as string[]}
 const lines=m[1].split(/\r?\n/),tags:string[]=[],rest:string[]=[]
 for(let i=0;i<lines.length;i++){
  const found=/^tags?:\s*(.*)$/i.exec(lines[i])
  if(!found){rest.push(lines[i]);continue}
  tags.push(...found[1].replace(/^\[|\]$/g,'').split(','))
  while(/^\s*-\s+/.test(lines[i+1]??''))tags.push(lines[++i].replace(/^\s*-\s+/,''))
 }
 const kept=rest.filter(s=>s.trim())
 return {body:(kept.length?'```\n'+kept.join('\n')+'\n```\n\n':'')+text.slice(m[0].length),tags:[...new Set(tags.map(s=>s.trim().replace(/^["'#]+|["']+$/g,'')).filter(Boolean))].slice(0,100)}
}
/** Turns Markdown files into notes. Pictures they show are kept when they came along. */
export async function notesFrom(files:Found[]):Promise<NotePage[]>{
 const art=new Map(files.filter(f=>picture.test(f.file.name)).map(f=>[f.file.name.toLowerCase(),f.file])),notes:NotePage[]=[]
 for(const {file,folder} of files){
  if(!/\.(md|markdown|txt)$/i.test(file.name))continue
  guard(file.size<=4000000)
  const p=blankPage('note',file.name.replace(/\.[^.]+$/,'').slice(0,120),folder.slice(-80)),{body,tags}=properties((await file.text()).replace(/^\ufeff/,'').replaceAll('\r\n','\n'))
  const wanted=new Map<string,File>()
  const use=(path:string)=>{
   let name=base(path)
   try{name=decodeURIComponent(name)}catch{/* A plain name with a percent sign. */}
   const f=art.get(name.toLowerCase())
   if(!f||name.length>120)return ''
   wanted.set(name,f);return '![['+name+']]'
  }
  p.body=body.replace(/!\[\[([^\]|\n]+)(?:\|[^\]\n]*)?\]\]/g,(all,path:string)=>use(path)||all).replace(/!\[[^\]\n]*\]\(<?([^)\n>]+?)>?(?:\s+"[^"\n]*")?\)/g,(all,path:string)=>use(path)||all)
  if(tags.length)p.tags=tags
  for(const [caption,f] of wanted)if((p.art?.length||0)<100)try{(p.art??=[]).push({caption,data:await readPicture(f)})}catch{/* The text still names a picture that could not be read. */}
  guard(p.body.length<=1000000)
  notes.push(p)
 }
 return notes
}
/** Every page as a Markdown file, in a folder per section, with its pictures. */
export function markdownFolder(book:Notebook):Blob{
 const parts:Record<string,Uint8Array<ArrayBuffer>>={},used=new Set<string>(),coder=new TextEncoder()
 const safe=(s:string,other:string)=>s.replace(/[<>:"/\\|?*\x00-\x1f]/g,'-').replace(/^[. ]+|[. ]+$/g,'')||other
 function free(folder:string,name:string,extension:string){
  let path=folder+name+extension
  for(let n=2;used.has(path.toLowerCase());n++)path=folder+name+' '+n+extension
  used.add(path.toLowerCase());return path
 }
 for(const p of book.pages){
  const folder=p.section?p.section.split(' / ').map(s=>safe(s,'-')).join('/')+'/':''
  let text=markdown(book,p)
  for(const a of p.art||[]){
   const path=free('',safe(a.caption.replace(/\.(png|jpe?g|webp)$/i,''),t('Picture','Imagen')),'.png'),mark='![['+a.caption+']]'
   parts[t('Pictures','Imágenes')+'/'+path]=fromBase64(a.data.split(',')[1])
   text=text.includes(mark)?text.replaceAll(mark,()=>'![['+path+']]'):text+'\n\n![['+path+']]'
  }
  parts[free(folder,safe(p.title,t('Page','Página')),'.md')]=coder.encode(text)
 }
 return zip(parts)
}
