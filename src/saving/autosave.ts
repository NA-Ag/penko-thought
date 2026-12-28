import {completeSteps,packSteps,readSteps,stepParts,type StepKeys,type Steps} from './history'
import {appName} from './name'

/**
 * Saves the open document in this browser while it is edited.
 * Private and password-protected documents are never written here.
 */
/** A piece stored once under its own key, for instance a source file or an undo step. */
export interface Part{key:string;size:number;data:()=>unknown}
export interface Packed{body:string;parts?:Part[]}
export interface Row{id:string;name:string;created:number;updated:number;rev:number;bytes:number;scrap?:boolean;trashed?:number;parts?:string[];steps?:StepKeys}
/** Where a document came from. Templates are forgotten again unless they are edited. */
export type Origin='start'|'template'|'file'|'protected'
interface Options{
 t:(en:string,es:string)=>string
 name:()=>string
 pack:()=>Packed
 /** Puts a saved document on screen. It calls adopt() through the usual way of opening a file. */
 open:(body:string,parts:Map<string,unknown>)=>void|Promise<void>
 /** Shows an empty document. */
 blank:()=>void
 /** Undo steps, kept so they survive a refresh. */
 steps?:Steps
 /** True while a drag or another change is half done. */
 busy?:()=>boolean
}
interface Doc{id:string;created:number;rev:number;scrap:boolean;sealed:boolean;changes:number;saved:number;parts:Set<string>;texts:Map<string,string>}
interface Job{doc:Doc;n:number;name:string;packed:Packed;steps?:ReturnType<typeof packSteps>}

let options:Options,db:Promise<IDBDatabase>|null=null,doc:Doc=blankDoc(),chain:Promise<unknown>=Promise.resolve()
let timer:ReturnType<typeof setTimeout>|undefined,delay=400,failed=false,available=true,notice='',version=0,asked=false
const listeners=new Set<()=>void>()
export const subscribe=(fn:()=>void)=>{listeners.add(fn);return()=>{listeners.delete(fn)}}
export const stamp=()=>version
function changed(){version++;listeners.forEach(fn=>fn())}
export const words=(en:string,es:string)=>options.t(en,es)
export const message=()=>notice
export function dismiss(){notice='';changed()}
function tell(text:string){notice=text;changed()}

function blankDoc():Doc{return {id:crypto.randomUUID(),created:Date.now(),rev:0,scrap:false,sealed:false,changes:0,saved:0,parts:new Set(),texts:new Map()}}

// Small settings in this browser. Storage may be blocked, so every access can fail.
function read(area:'localStorage'|'sessionStorage',key:string){try{return window[area].getItem(key)}catch{return null}}
function write(area:'localStorage'|'sessionStorage',key:string,value:string|null){
 try{if(value===null)window[area].removeItem(key);else window[area].setItem(key,value);return true}catch{return false}
}
const lastKey=()=>'penko-'+appName+'-last',rescueKey=(id:string)=>'penko-'+appName+'-rescue:'+id
/** Remembers what to open next time, first for this tab and then for new ones. */
function remember(id:string){
 write('sessionStorage',lastKey(),id)
 if(id)write('localStorage',lastKey(),id)
}
function forget(id:string){
 write('localStorage',rescueKey(id),null)
 if(read('localStorage',lastKey())===id)write('localStorage',lastKey(),null)
 if(read('sessionStorage',lastKey())===id)write('sessionStorage',lastKey(),'')
}

// Database
function database(){
 return db??=new Promise<IDBDatabase>((resolve,reject)=>{
  const request=indexedDB.open('penko-'+appName+'-documents',1)
  request.onupgradeneeded=()=>{
   request.result.createObjectStore('rows',{keyPath:'id'})
   request.result.createObjectStore('bodies')
   request.result.createObjectStore('parts')
  }
  request.onsuccess=()=>{
   request.result.onversionchange=()=>{request.result.close();db=null}
   request.result.onclose=()=>{db=null}
   resolve(request.result)
  }
  request.onerror=()=>reject(request.error)
 }).catch(e=>{db=null;throw e})
}
const wait=<T,>(request:IDBRequest<T>)=>new Promise<T>((resolve,reject)=>{request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)})
async function transact<T>(mode:IDBTransactionMode,work:(rows:IDBObjectStore,bodies:IDBObjectStore,parts:IDBObjectStore)=>Promise<T>){
 const tx=(await database()).transaction(['rows','bodies','parts'],mode)
 const done=new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onabort=tx.onerror=()=>reject(tx.error||Error('storage'))})
 done.catch(()=>{})
 let result:T
 try{result=await work(tx.objectStore('rows'),tx.objectStore('bodies'),tx.objectStore('parts'))}
 catch(e){try{tx.abort()}catch{/* Already finished. */}throw e}
 await done
 return result
}
const range=(id:string)=>IDBKeyRange.bound([id,''],[id,'\uffff'])

/** Writes one captured state. Work saved meanwhile by another tab is kept, and this state becomes a copy. */
async function store(job:Job){
 try{await put(job)}catch(e){
  // The document matters more than its undo steps when space runs out.
  if(!job.steps?.parts.length)throw e
  await put({...job,steps:undefined})
 }
}
async function put({doc:d,n,name,packed,steps}:Job){
 if(d.sealed||n<=d.saved)return
 const {body,parts:own=[]}=packed,parts=[...own,...steps?.parts||[]],first=d.rev===0
 const result=await transact('readwrite',async(rows,bodies,files)=>{
  const row=await wait<Row|undefined>(rows.get(d.id))
  let {id,created}=d,rev=(row?.rev??d.rev)+1,known=new Set(row?.parts),title=name,copied=false
  if(row&&row.rev!==d.rev){
   if(await wait(bodies.get(id))===body)return {id,created,rev:row.rev,parts:known,copied}
   id=crypto.randomUUID();created=Date.now();rev=1;known=new Set();copied=true
   title=(name||options.t('Untitled','Sin título'))+options.t(' (copy)',' (copia)')
  }
  const keys=parts.map(p=>p.key)
  for(const p of parts)if(!known.has(p.key))files.put(p.data(),[id,p.key])
  for(const key of known)if(!keys.includes(key))files.delete([id,key])
  bodies.put(body,id)
  const next:Row={id,name:title,created,updated:Date.now(),rev,bytes:body.length+own.reduce((sum,p)=>sum+p.size,0)}
  if(keys.length)next.parts=keys
  if(steps?.keys.past.length||steps?.keys.future.length)next.steps=steps.keys
  if(d.scrap)next.scrap=true
  rows.put(next)
  return {id,created,rev,parts:new Set(keys),copied}
 })
 write('localStorage',rescueKey(d.id),null)
 Object.assign(d,{id:result.id,created:result.created,rev:result.rev,parts:result.parts,saved:Math.max(d.saved,n)})
 if(d===doc&&(first||result.copied))remember(d.id)
 if(result.copied)tell(options.t('This file was changed in another tab. Your edits here are now in a separate copy, and both are in Files.','Este archivo cambió en otra pestaña. Tus cambios de aquí están ahora en una copia aparte, y ambos están en Archivos.'))
 if(!asked&&!d.scrap&&!('mozInnerScreenX' in window)){asked=true;void navigator.storage?.persist?.().catch(()=>{})}
}
function capture():Job|null{
 if(doc.sealed||doc.changes===doc.saved)return null
 return {doc,n:doc.changes,name:options.name().trim(),packed:options.pack(),steps:options.steps&&packSteps(options.steps,doc.texts)}
}
/** Runs storage work one piece at a time, so an older state never lands after a newer one. */
function queue<T>(work:()=>Promise<T>){const next=chain.then(work,work);chain=next.catch(()=>{});return next}
function report(e:unknown){
 if(!failed)tell((e as Error)?.name==='QuotaExceededError'
  ?options.t('This browser has no space left, so your latest changes are not saved. Download a copy, or delete old files in Files.','No queda espacio en este navegador y tus últimos cambios no se guardaron. Descarga una copia o elimina archivos antiguos en Archivos.')
  :options.t('Your latest changes could not be saved in this browser. Download a copy.','No se pudieron guardar tus últimos cambios en este navegador. Descarga una copia.'))
 failed=true;changed()
}
async function save(){
 clearTimeout(timer);timer=undefined
 const started=performance.now()
 try{
  const job=capture()
  // Packing blocks the page, so large documents are saved less often.
  delay=Math.min(5000,Math.max(400,(performance.now()-started)*8))
  if(job)await queue(()=>store(job))
  if(failed&&notice)notice=''
  failed=false;changed()
  return true
 }catch(e){report(e);return false}
}
function schedule(){
 if(timer||doc.sealed||!available)return
 timer=setTimeout(()=>{
  timer=undefined
  if(options.busy?.())return schedule()
  void save().then(()=>{if(!failed&&doc.changes>doc.saved)schedule()})
 },delay)
}

/** Records that the document was edited. */
export function touch(){
 if(!options)return
 const quiet=doc.changes>doc.saved
 doc.changes++;doc.scrap=false
 schedule()
 if(!quiet)changed()
}
/** Call before the open document is replaced. Nothing that was just typed is lost. */
export function leave(){
 if(!options)return
 clearTimeout(timer);timer=undefined
 const old=doc
 if(available)try{
  const job=capture()
  if(job)queue(()=>store(job)).catch(report)
 }catch(e){report(e)}
 if(old.scrap)void queue(()=>transact('readwrite',async(rows,bodies,parts)=>{
  const row=await wait<Row|undefined>(rows.get(old.id))
  if(!row?.scrap||row.rev!==old.rev)return
  rows.delete(old.id);bodies.delete(old.id);parts.delete(range(old.id))
 })).catch(()=>{})
}
/** Call after another document is on screen. */
export function adopt(origin:Origin){
 if(!options||opening)return
 doc=blankDoc();failed=false
 if(origin==='protected')doc.sealed=true
 write('sessionStorage',lastKey(),'')
 if(origin==='file'||origin==='template'){doc.scrap=origin==='template';doc.changes=1;schedule()}
 changed()
}
/** Stops saving the open document here, because it is now protected by a password. */
export function seal(remove=true){
 if(!options)return
 const d=doc
 d.sealed=true;clearTimeout(timer);timer=undefined
 if(remove)void queue(async()=>{forget(d.id);if(d.rev)await erase([d.id])}).then(changed,()=>tell(options.t('The readable copy could not be deleted. Delete it in Files.','No se pudo eliminar la copia sin cifrar. Elimínala en Archivos.')))
 else{write('localStorage',rescueKey(d.id),null);write('sessionStorage',lastKey(),'')}
 changed()
}
export const isSealed=()=>doc.sealed
export const currentId=()=>doc.id
/** True when the open document can be replaced without losing anything. */
export async function settle(){
 if(!options||!available||doc.sealed)return false
 return save()
}
/** Leaves the open file, already saved, for an empty one. */
export const startBlank=()=>options.blank()
/** Runs the action at once when everything is saved. Otherwise it saves first, and asks only if that fails. */
export function replaceSafely(action:()=>void,ask:()=>void){
 if(!options||!available||doc.sealed||failed)return ask()
 if(doc.changes===doc.saved)return action()
 void settle().then(ok=>ok?action():ask())
}
interface Rescued{id:string;created:number;rev:number;scrap:boolean;name:string;body:string;parts:string[];steps?:StepKeys;fresh?:[key:string,text:string][]}
/** Adds the undo steps that are not stored yet, as long as they are small. */
function writeWithSteps(copy:Rescued){
 try{
  const {keys,parts}=packSteps(options.steps!,doc.texts),fresh=parts.filter(p=>!doc.parts.has(p.key))
  if(fresh.reduce((sum,p)=>sum+p.size,0)>1000000)return false
  return write('localStorage',rescueKey(doc.id),JSON.stringify({...copy,steps:keys,fresh:fresh.map(p=>[p.key,p.data()])}))
 }catch{return false}
}
/** True when the page can close. A small unsaved change is put in a copy that is read next time. */
export function safeToClose(){
 if(!options||!available||doc.sealed)return false
 if(doc.changes===doc.saved)return !failed
 try{
  const {name,packed:{body,parts=[]}}={name:options.name().trim(),packed:options.pack()}
  if(parts.some(p=>!doc.parts.has(p.key)))return false
  const copy:Rescued={id:doc.id,created:doc.created,rev:doc.rev,scrap:doc.scrap,name,body,parts:parts.map(p=>p.key)}
  return !!options.steps&&writeWithSteps(copy)||write('localStorage',rescueKey(doc.id),JSON.stringify(copy))
 }catch{return false}
}
function flush(){if(available&&!doc.sealed&&doc.changes>doc.saved){safeToClose();void save()}}

/** Stores the copies left by pages that closed before their last save finished. */
async function rescue(){
 let keys:string[]=[]
 try{keys=Object.keys(localStorage).filter(k=>k.startsWith(rescueKey('')))}catch{return}
 for(const key of keys){
  try{
   const r=JSON.parse(localStorage.getItem(key)!) as Rescued
   const d:Doc={...blankDoc(),id:r.id,created:r.created,rev:r.rev,scrap:r.scrap,changes:1}
   const data=new Map<string,unknown>(r.fresh)
   await transact('readonly',async(_,__,files)=>{
    const [keys,values]=await Promise.all([wait(files.getAllKeys(range(r.id))),wait(files.getAll(range(r.id)))])
    keys.forEach((k,i)=>data.set((k as string[])[1],values[i]))
   })
   const list=(keys:Iterable<string>)=>[...keys].map((key):Part=>{
    const value=data.get(key) as ArrayLike<unknown>|undefined
    if(!value)throw Error('parts')
    return {key,size:value.length,data:()=>value}
   })
   const keys=r.steps&&completeSteps(r.steps,data)
   await store({doc:d,n:1,name:r.name,packed:{body:r.body,parts:list(r.parts)},steps:keys&&{keys,parts:list(stepParts(keys,data))}})
   if(d.id!==r.id&&read('sessionStorage',lastKey())===r.id)remember(d.id)
  }catch(e){
   if((e as Error)?.name==='QuotaExceededError')continue
  }
  write('localStorage',key,null)
 }
}

// Files
export async function files(){
 const list=await transact('readonly',rows=>wait<Row[]>(rows.getAll()))
 return list.filter(r=>!r.scrap||r.id===doc.id).sort((a,b)=>b.updated-a.updated)
}
let opening=false
async function show(id:string){
 const found=await transact('readonly',async(rows,bodies,parts)=>{
  const row=await wait<Row|undefined>(rows.get(id))
  if(!row||row.trashed)return null
  const data=new Map<string,unknown>()
  const [keys,values]=await Promise.all([wait(parts.getAllKeys(range(id))),wait(parts.getAll(range(id)))])
  keys.forEach((k,i)=>data.set((k as string[])[1],values[i]))
  return {row,data,body:await wait<string>(bodies.get(id))}
 })
 if(!found)return false
 const {row,data}=found,texts=new Map<string,string>()
 let steps:Awaited<ReturnType<typeof readSteps>>|null=null
 if(row.steps&&options.steps)try{steps=await readSteps(options.steps,row.steps,data,texts)}catch{/* The document still opens, without its undo steps. */}
 opening=true
 try{
  await options.open(found.body,data)
  if(steps)try{await options.steps!.write(steps.past as never[],steps.future as never[])}catch{/* As above. */}
 }finally{opening=false}
 doc={...blankDoc(),texts,id,created:row.created,rev:row.rev,scrap:!!row.scrap,parts:new Set(row.parts)}
 clearTimeout(timer);timer=undefined;failed=false
 remember(id);changed()
 return true
}
export async function openSaved(id:string){
 if(id===doc.id&&doc.rev)return
 if(!await show(id))throw Error('missing')
}
async function erase(ids:string[]){
 await transact('readwrite',async(rows,bodies,parts)=>{
  for(const id of ids){rows.delete(id);bodies.delete(id);parts.delete(range(id))}
 })
 ids.forEach(forget)
}
/** Deletes files for good. */
export async function deleteFiles(ids:string[]){await queue(()=>erase(ids));changed()}
export async function setTrashed(id:string,trashed:boolean){
 if(trashed&&id===doc.id){
  if(!await settle())throw Error('unsaved')
  id=doc.id
 }
 await queue(()=>transact('readwrite',async rows=>{
  const row=await wait<Row|undefined>(rows.get(id))
  if(!row)return
  if(trashed){row.trashed=Date.now();delete row.scrap}else delete row.trashed
  rows.put(row)
 }))
 if(trashed){
  forget(id)
  if(id===doc.id){doc.saved=doc.changes;doc.scrap=false;options.blank()}
 }
 changed()
}

/** Shows the newer version when another tab has saved this file and nothing is waiting here. */
async function follow(){
 const d=doc
 if(!d.rev||d.sealed||d.changes!==d.saved||options.busy?.()||document.querySelector('dialog[open]'))return
 try{
  const row=await transact('readonly',rows=>wait<Row|undefined>(rows.get(d.id)))
  if(d!==doc||d.changes!==d.saved||!row||row.trashed||row.rev<=d.rev)return
  await show(d.id)
 }catch{/* The next save reports storage problems. */}
}
/** Prepares saving and returns a function that opens the last document. It returns false when there is none. */
export async function start(value:Options):Promise<()=>Promise<boolean>>{
 options=value
 let id=''
 const prepare=(async()=>{
  await database();await rescue()
  id=read('sessionStorage',lastKey())??read('localStorage',lastKey())??''
 })()
 let late:ReturnType<typeof setTimeout>|undefined
 try{await Promise.race([prepare,new Promise((_,reject)=>{late=setTimeout(()=>reject(Error('slow')),3000)})])}
 catch{available=false}finally{clearTimeout(late)}
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flush();else void follow()})
 addEventListener('pagehide',flush)
 addEventListener('focus',()=>void follow())
 return async()=>{
  if(!available||!id)return false
  try{return await show(id)}catch{
   forget(id)
   tell(options.t('The last file could not be opened. It is still in Files.','No se pudo abrir el último archivo. Sigue en Archivos.'))
   return false
  }
 }
}
/** Text for the status line. */
export function status(dirty:boolean){
 if(!options)return ''
 const {t}=options
 if(doc.sealed||!available)return dirty?t('● Unsaved','● Sin guardar'):''
 if(failed)return t('● Not saved. Download a copy.','● Sin guardar. Descarga una copia.')
 if(doc.changes>doc.saved)return t('Saving…','Guardando…')
 return doc.rev?t('Saved in this browser','Guardado en este navegador'):''
}
export const canSave=()=>available
