import {guard} from './archive'
import {mindMap,newCard,views} from './board'
import {ImportRange,Artwork} from './components/dialogs/Files'
import {PlainWarning,ShortOutline} from './components/dialogs/Messages'
import {Unlock} from './components/dialogs/Notebooks'
import {DownloadCheck} from './components/dialogs/SaveCopy'
import {checkCalc,fromWriter,readPicture,showOutline} from './exchange'
import {chooseFile,saveBlob} from './files'
import {t} from './language'
import {notesFrom,type Found} from './markdownFiles'
import {blankPage,parseBook,uid,type NotePage,type Page} from './model'
import {copyPage,localDate} from './notebook'
import {dec,decrypt,protect} from './protection'
import {seal} from './saving/autosave'
import {addPage,change,changeIfFits,changePage,currentPage,fail,getState,openDrawer,replaceBook,serialize,set,show,visit} from './store'
import {addVersion,readVersion,type Version} from './storage'

/** Asks first when a readable copy would leave an encrypted notebook. */
function unprotected(action:()=>void){
 if(getState().sealed)show(<PlainWarning action={action}/>)
 else action()
}
export const download=(blob:Blob,name:string)=>unprotected(()=>saveBlob(blob,name))
/** With `only`, the protected copy replaces the readable one kept in My files. */
export function writeBook(password:string,only=false){
 async function write(){
  try{
   const raw=serialize(),{book}=getState()
   if(only){set({sealed:true});seal(false)}
   saveBlob(password?await protect(raw,password):new Blob([raw]),(password?'Penko Thought':book.title)+'.pthought')
   if(!getState().dialog&&getState().book===book)show(<DownloadCheck action={()=>{
    if(getState().book!==book)return
    if(only)seal()
    set({dirty:false})
   }}/>)
  }catch{fail()}
 }
 if(password)void write()
 else unprotected(write)
}
export async function openFile(f:File){
 try{
  if(f.size>80000100)throw Error()
  const name=f.name.replace(/\.[^.]+$/,'').slice(0,120)
  if(/\.(png|jpe?g|webp|ppaint)$/i.test(f.name))return await addPicture(f,name)
  if(/\.penko$/i.test(f.name))return addPage(await fromWriter(f))
  if(/\.pcalc$/i.test(f.name))return show(<ImportRange data={checkCalc(JSON.parse(await f.text()))}/>)
  if(/\.pshow$/i.test(f.name))return addPage(showOutline(JSON.parse(await f.text())))
  if(/\.(md|markdown|txt)$/i.test(f.name))return addPage((await notesFrom([{file:f,folder:''}]))[0])
  const bytes=new Uint8Array(await f.arrayBuffer())
  if(dec.decode(bytes.slice(0,8))!=='THOUGHT1')return replaceBook(parseBook(dec.decode(bytes)))
  show(<Unlock title={t('Unlock file','Desbloquear archivo')} action={async password=>{
   try{replaceBook(parseBook(await decrypt(bytes,password)),true)}catch{fail()}
  }}/>)
 }catch{fail()}
}
/** Opens one file, or turns several Markdown files into notes. */
export async function openFiles(files:Found[]){
 if(files.length===1&&!files[0].folder)return openFile(files[0].file)
 try{
  const {book}=getState(),notes=await notesFrom(files)
  guard(notes.length&&getState().book.id===book.id)
  const taken=new Set(getState().book.pages.map(p=>p.title))
  // Two pages with one title would share their links, so a repeated name gets a number.
  for(const p of notes){
   const name=p.title
   for(let n=2;taken.has(p.title);n++)p.title=name.slice(0,114)+' '+n
   taken.add(p.title)
  }
  changeIfFits(draft=>{draft.pages.push(...notes);return {current:notes[0].id,side:'pages',noteMode:'read'}})
 }catch{fail()}
}
/** Keeps a picture with the note and returns the words that show it in the text. */
export async function keepPicture(target:NotePage,f:File){
 const data=await readPicture(f)
 const p=getState().book.pages.find(q=>q.id===target.id)
 guard(p&&currentPage().id===target.id)
 const names=new Set((p.art||[]).map(a=>a.caption)),word=t('Picture','Imagen')
 let n=1
 while(names.has(word+' '+n))n++
 guard((p.art?.length||0)<100&&serialize().length+data.length<19900000)
 changePage(p,page=>{(page.art??=[]).push({caption:word+' '+n,data})})
 return '![['+word+' '+n+']]'
}
/** Text pasted on a board becomes a card. */
export function pasteCard(text:string){
 const p=currentPage()
 if(p.kind!=='board')return
 changeIfFits(book=>{const q=book.pages.find(x=>x.id===p.id)!;if(q.kind==='board')q.items.push(newCard(q,text.slice(0,20000)));views.delete(p.id)})
}
export const attachPicture=()=>chooseFile('.ppaint,image/png,image/jpeg,image/webp',openFile)
/** Puts a picture on the open board or note. Other pages get a new note for it. */
export async function addPicture(f:File,title:string){
 const target=currentPage(),data=await readPicture(f)
 guard(currentPage().id===target.id&&getState().book.pages.includes(currentPage()))
 changeIfFits(book=>{
  const p=book.pages.find(q=>q.id===target.id)!
  if(p.kind==='board'){
   p.items.push({...newCard(p,title),image:data});views.delete(p.id)
   return
  }
  const note=p.kind==='note'?p:blankPage('note',title)
  if(note!==p)book.pages.push(note)
  ;(note.art??=[]).push({caption:title,data})
  return {current:note.id,noteMode:'read'}
 })
}
export const openArtwork=(page:Page,index:number)=>show(<Artwork page={page} index={index}/>,'graph')

export async function savePlainVersion(){
 try{
  const raw=serialize(),{book}=getState()
  await addVersion({id:uid(),book:book.id,title:book.title,date:Date.now()},raw)
  if(getState().book===book)set({dirty:false})
  if(getState().drawer)openDrawer('library')
 }catch{fail()}
}
export async function protectedVersion(password:string,only:boolean){
 try{
  const raw=serialize(),{book}=getState()
  if(only)set({sealed:true})
  await addVersion({id:uid(),book:'protected',title:'',date:Date.now(),sealed:true},await protect(raw,password))
  if(getState().book.id!==book.id)return
  if(only)seal()
  if(getState().book===book)set({dirty:false})
  openDrawer('library')
 }catch{fail()}
}
export async function openVersion(version:Version){
 try{replaceBook(parseBook(await readVersion<string>(version.id)))}catch{fail()}
}
export async function unlockVersion(version:Version,password:string){
 try{
  const data=await readVersion<Blob>(version.id)
  replaceBook(parseBook(await decrypt(new Uint8Array(await data.arrayBuffer()),password)),true)
 }catch{fail()}
}
export {unprotected}

export function openJournal(date:string){
 const existing=getState().book.pages.find(p=>p.day===date)
 if(existing)return visit(existing.id)
 const body=t('## Priorities\n- [ ] \n\n## Notes\n\n## Reflection\n','## Prioridades\n- [ ] \n\n## Notas\n\n## Reflexión\n')
 addPage({...blankPage('note',date,t('Journal','Diario')),day:date,body})
}
export function newPageFrom(p:Page,fillDate=false){
 const {day:_,template:__,...copy}=copyPage(p)
 const next={...copy,id:uid(),title:p.title.slice(0,115)+' +'} as Page
 if(fillDate)next.body=next.body.replaceAll('{{date}}',localDate())
 if(next.body.length>1000000||JSON.stringify(getState().book).length+JSON.stringify(next).length+1>20000000)return fail()
 addPage(next)
}
export function createMap(p:Page){
 const board=mindMap(p)
 if(board)addPage(board)
 else show(<ShortOutline/>)
}
export function createSketch(p:Page){
 if(getState().book.pages.length>=500)return fail()
 const board={...blankPage('board',p.title.slice(0,98)+t(' · Sketch',' · Boceto'),p.section),paper:'lined' as const,links:[p.id]}
 change(book=>{
  book.pages.find(q=>q.id===p.id)!.links.push(board.id)
  book.pages.push(board)
 },{current:board.id,boardMode:'pen',pending:null,expanded:false})
}
