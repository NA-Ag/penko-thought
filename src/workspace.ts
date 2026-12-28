import {seal} from './saving/autosave'
import {useSyncExternalStore} from 'react'
import {saveBlob} from './files'
import {parseBook} from './model'
import {closeDrawers,replaceBook,serialize,set} from './store'

// Encrypted recovery for one open notebook. The index holds no names and no keys.
type Bytes=Uint8Array<ArrayBuffer>
interface Session{key:CryptoKey|null;salt:Bytes;id:string;version:number;iv:Bytes;proof:ArrayBuffer}
interface PrivateRecord{id:string;salt:Bytes;iv:Bytes;cipher:ArrayBuffer|Bytes;date:number}
export interface PrivateCopy{id:string;date:number;size:number;external?:PrivateRecord}
export type Screen={name:'menu'|'create'|'locked'}|{name:'unlock';copy:PrivateCopy;remove:boolean}
interface Workspace{active:string|null;failed:boolean;locked:boolean;screen:Screen|null}

const encoder=new TextEncoder(),idleTime=300000
const bytes=(n:number):Bytes=>crypto.getRandomValues(new Uint8Array(n))
const context=(id:string)=>encoder.encode('penko-private-1/thought/'+id)
let view:Workspace={active:null,failed:false,locked:false,screen:null}
let active:Session|null=null,busy=false,last=Date.now()
const listeners=new Set<()=>void>()
function update(patch:Partial<Workspace>){
 view={...view,...patch}
 listeners.forEach(fn=>fn())
}
export const useWorkspace=()=>useSyncExternalStore(fn=>{listeners.add(fn);return()=>listeners.delete(fn)},()=>view)
export const openScreen=(screen:Screen|null)=>update({screen})
export function openWorkspace(){
 if(view.locked)return
 closeDrawers();openScreen({name:'menu'})
}

async function keyFor(password:string,salt:Bytes){
 const raw=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveKey'])
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},raw,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
async function access<T>(mode:IDBTransactionMode,action:(records:IDBObjectStore,tx:IDBTransaction)=>IDBRequest<T>|void):Promise<T>{
 const db=await new Promise<IDBDatabase>((resolve,reject)=>{
  const r=indexedDB.open('private-thought',1)
  r.onupgradeneeded=()=>r.result.createObjectStore('records',{keyPath:'id'})
  r.onerror=()=>reject(r.error)
  r.onsuccess=()=>resolve(r.result)
 })
 try{return await new Promise<T>((resolve,reject)=>{
  const tx=db.transaction('records',mode)
  tx.onabort=()=>reject(tx.error)
  const result=action(tx.objectStore('records'),tx)
  tx.oncomplete=()=>resolve(result?.result as T)
 })}finally{db.close()}
}
const readRecord=(id:string)=>access<PrivateRecord>('readonly',s=>s.get(id))
async function write(session:Session,copy=false){
 if(busy||!session.key)throw Error()
 busy=true
 try{
  const id=copy?crypto.randomUUID():session.id,iv=bytes(12),date=Date.now()
  const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:context(id)},session.key,encoder.encode(serialize()))
  if(session!==active)throw Error()
  const record:PrivateRecord={id,salt:session.salt,iv,cipher,date}
  await access('readwrite',(s,tx)=>{
   if(copy||!session.version){s.add(record);return}
   const r:IDBRequest<PrivateRecord|undefined>=s.get(id)
   r.onsuccess=()=>{
    if(r.result?.date!==session.version||active!==session)return tx.abort()
    s.put(record)
   }
  })
  if(!copy)session.version=date
 }finally{busy=false}
}
async function newSession(key:CryptoKey,salt:Bytes):Promise<Session>{
 const iv=bytes(12)
 return {key,salt,id:crypto.randomUUID(),version:0,iv,proof:await crypto.subtle.encrypt({name:'AES-GCM',iv},key,bytes(16))}
}
function activate(session:Session){
 seal()
 active=session;last=Date.now()
 set({sealed:true});update({active:session.id,failed:false})
}
/** Stops recovery for the open notebook. A locked workspace cannot be replaced. */
export function endSession(){
 if(view.locked)throw Error()
 if(active)active.key=null
 active=null;update({active:null,failed:false})
}
/** True while the same screen is still open, so late results from a closed screen are dropped. */
const stillOpen=(screen:Screen|null)=>!!screen&&view.screen===screen&&!view.locked

export async function startSession(password:string){
 const {screen}=view,salt=bytes(16),key=await keyFor(password,salt)
 if(!stillOpen(screen)||active)return
 const session=await newSession(key,salt)
 active=session
 try{await write(session)}catch{if(active===session)endSession();throw Error()}
 if(active===session&&!view.locked){activate(session);openScreen(null)}
}
async function open(copy:PrivateCopy,password:string){
 const row=copy.external||await readRecord(copy.id),key=await keyFor(password,row.salt)
 const data=await crypto.subtle.decrypt({name:'AES-GCM',iv:row.iv,additionalData:context(copy.id)},key,row.cipher)
 return {row,key,text:new TextDecoder().decode(data)}
}
export async function openCopy(copy:PrivateCopy,password:string){
 const {screen}=view,{row,key,text}=await open(copy,password)
 if(!stillOpen(screen))return
 if(row.date!==copy.date||busy)throw Error()
 const next=parseBook(text)
 set({dirty:false});replaceBook(next,true)
 const session=await newSession(key,row.salt)
 activate(session);openScreen(null)
 try{await write(session)}catch{if(active===session)update({failed:true})}
}
export async function deleteCopy(copy:PrivateCopy,password:string){
 const {screen}=view,{row}=await open(copy,password)
 if(!stillOpen(screen))return
 if(row.date!==copy.date||busy)throw Error()
 await access('readwrite',(s,tx)=>{
  const r:IDBRequest<PrivateRecord|undefined>=s.get(copy.id)
  r.onsuccess=()=>{if(r.result?.date!==row.date)tx.abort();else s.delete(copy.id)}
 })
 openWorkspace()
}
export async function backup(){
 const session=active
 if(!session)return
 await write(session)
 const r=await readRecord(session.id)
 if(session!==active||view.locked)return
 saveBlob(new Blob([encoder.encode(r.id),r.salt,r.iv,r.cipher]),'Penko-thought.pprivate')
}
export async function saveSnapshot(){
 if(active)await write(active,true)
 openWorkspace()
}
export async function readBackup(file:File){
 if(file.size<80||file.size>200000000)throw Error()
 const {screen}=view,data=new Uint8Array(await file.arrayBuffer())
 if(!stillOpen(screen))return
 const id=new TextDecoder().decode(data.subarray(0,36)),date=file.lastModified
 if(!/^[0-9a-f-]{36}$/.test(id))throw Error()
 openScreen({name:'unlock',remove:false,copy:{id,date,size:data.length,external:{id,date,salt:data.slice(36,52),iv:data.slice(52,64),cipher:data.subarray(64)}}})
}
export async function listCopies(){
 const rows:PrivateCopy[]=[]
 await access('readonly',s=>{
  const req=s.openCursor()
  req.onsuccess=()=>{
   if(!req.result)return
   const {id,date,cipher}=req.result.value as PrivateRecord
   rows.push({id,date,size:cipher?.byteLength||0})
   req.result.continue()
  }
 })
 return rows.sort((a,b)=>b.date-a.date)
}

let recovery:Promise<boolean>=Promise.resolve(true)
/** Result of the save made while locking. */
export const lockSaved=()=>recovery
export function lock(){
 const session=active
 if(!session||view.locked)return
 update({locked:true,screen:{name:'locked'}})
 document.dispatchEvent(new Event('penko-private-lock'))
 recovery=(async()=>{
  try{
   while(busy)await new Promise(r=>setTimeout(r,50))
   await write(session)
   return true
  }catch{return false}finally{session.key=null}
 })()
}
export async function unlock(password:string){
 const session=active
 if(!session)return
 await recovery
 const key=await keyFor(password,session.salt)
 await crypto.subtle.decrypt({name:'AES-GCM',iv:session.iv},key,session.proof)
 if(active!==session)throw Error()
 session.key=key;last=Date.now()
 update({locked:false,screen:null})
 document.dispatchEvent(new Event('penko-private-unlock'))
}

/** Locks after five idle minutes, blocks input while locked and saves recovery every minute. */
export function watchWorkspace(){
 const inPanel=(target:EventTarget|null)=>target instanceof Node&&!!document.querySelector('.privatePanel')?.contains(target)
 const idle=()=>Date.now()-last>=idleTime
 function guard(e:Event){
  if(!active)return
  const locking=!view.locked&&idle()
  if(locking)lock()
  if(locking||view.locked&&(e.type==='drop'||!inPanel(e.target))){e.preventDefault();e.stopImmediatePropagation();return}
  if(e.isTrusted&&!view.locked)last=Date.now()
 }
 const events=['keydown','pointerdown','input','wheel','drop','paste']
 for(const event of events)window.addEventListener(event,guard,{capture:true,passive:false})
 const idleTimer=setInterval(()=>{if(active&&!view.locked&&idle())lock()},5000)
 let saved=0
 const saveTimer=setInterval(async()=>{
  const session=active
  if(!session||view.locked||busy||saved>=last||view.screen)return
  const time=last
  try{await write(session);saved=time;if(active===session)update({failed:false})}catch{if(active===session)update({failed:true})}
 },60000)
 return()=>{
  for(const event of events)window.removeEventListener(event,guard,true)
  clearInterval(idleTimer);clearInterval(saveTimer)
 }
}
