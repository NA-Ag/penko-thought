import type {Part} from './autosave'

/** Undo steps as an app keeps them, oldest first. A step never changes after it is recorded. */
export interface Steps{
 read:()=>[past:readonly object[],future:readonly object[]]
 write:(past:never[],future:never[])=>void|Promise<void>
 /** Turns values that are not plain data, such as canvases, into text and back. */
 toText?:(value:object)=>string|null
 fromText?:(text:string)=>Promise<unknown>
}
export interface StepKeys{past:string[];future:string[]}
/** Pictures and other long text, stored once however many steps repeat them. */
type Assets=Map<string,string>
interface Known{key:string;size:number;assets:Assets}

const limit=30000000,long=2000,known=new WeakMap<object,Known>()
type Marked={$part?:string;$made?:string;$map?:[unknown,unknown][];$none?:true}

/** Writes a step as text. Long strings are replaced by the key they are stored under. */
function encode(step:object,steps:Steps,keyFor:(text:string)=>string){
 const assets:Assets=new Map()
 const aside=(text:string)=>{const key=keyFor(text);assets.set(key,text);return key}
 function walk(v:unknown):unknown{
  if(v===undefined)return {$none:true}
  if(typeof v==='string')return v.length>long?{$part:aside(v)}:v
  if(typeof v==='number'&&!Number.isFinite(v)||typeof v==='function'||typeof v==='symbol'||typeof v==='bigint')throw Error('step')
  if(!v||typeof v!=='object')return v
  if(Array.isArray(v))return v.map(walk)
  const text=steps.toText?.(v)
  if(text)return {$made:aside(text)}
  if(v instanceof Map)return {$map:[...v].map(([k,x])=>[walk(k),walk(x)])}
  const prototype:unknown=Object.getPrototypeOf(v)
  if(prototype!==Object.prototype&&prototype!==null)throw Error('step')
  return Object.fromEntries(Object.entries(v).map(([k,x])=>{
   if(k.startsWith('$'))throw Error('step')
   return [k,walk(x)]
  }))
 }
 return {text:JSON.stringify(walk(step)),assets}
}
/** Lists the newest undo steps that fit, and what has to be stored for them. */
export function packSteps(steps:Steps,texts:Map<string,string>){
 const parts=new Map<string,Part>(),[past,future]=steps.read()
 let room=limit
 const keyFor=(text:string)=>{
  let key=texts.get(text)
  if(!key)texts.set(text,key=crypto.randomUUID())
  return key
 }
 function take(list:readonly object[]){
  const keys:string[]=[]
  // Steps only make sense in order, so the list ends at the first one that does not fit.
  for(let i=list.length-1;i>=0;i--){
   const step=list[i]
   let found=known.get(step)
   if(!found){
    try{
     const {text,assets}=encode(step,steps,keyFor)
     known.set(step,found={key:crypto.randomUUID(),size:text.length,assets})
    }catch{break}
   }
   const {key,size,assets}=found,fresh=[...assets].filter(([id])=>!parts.has(id))
   const cost=fresh.reduce((sum,[,text])=>sum+text.length,size)
   if(cost>room)break
   room-=cost
   for(const [id,text] of fresh)parts.set(id,{key:id,size:text.length,data:()=>text})
   const own=new Map([...assets].map(([id,text])=>[text,id]))
   parts.set(key,{key,size,data:()=>encode(step,steps,text=>own.get(text)!).text})
   keys.unshift(key)
  }
  return keys
 }
 const keys:StepKeys={past:take(past),future:take(future)}
 for(const [text,key] of texts)if(!parts.has(key))texts.delete(text)
 return {keys,parts:[...parts.values()]}
}
/** The keys of long text that a stored step needs. */
function needs(text:string){
 const list:string[]=[]
 JSON.parse(text,(_,v:unknown)=>{
  const {$part,$made}=(v&&typeof v==='object'?v:{}) as Marked
  if($part||$made)list.push(($part||$made)!)
  return v
 })
 return list
}
/** Keeps only the steps that are complete, up to the first gap. */
export function completeSteps(keys:StepKeys,data:Map<string,unknown>):StepKeys{
 const whole=(key:string)=>{
  const text=data.get(key)
  try{return typeof text==='string'&&needs(text).every(k=>typeof data.get(k)==='string')}catch{return false}
 }
 const keep=(list:string[])=>list.slice(list.findLastIndex(k=>!whole(k))+1)
 return {past:keep(keys.past),future:keep(keys.future)}
}
/** Everything the listed steps need. */
export const stepParts=(keys:StepKeys,data:Map<string,unknown>)=>new Set([...keys.past,...keys.future].flatMap(k=>[k,...needs(data.get(k) as string)]))

/** Reads stored undo steps back. */
export async function readSteps(steps:Steps,stored:StepKeys,data:Map<string,unknown>,texts:Map<string,string>){
 const keys=completeSteps(stored,data),made=new Map<string,unknown>()
 for(const key of [...keys.past,...keys.future])JSON.parse(data.get(key) as string,(k,v:unknown)=>{
  if(k==='$made')made.set(v as string,null)
  return v
 })
 await Promise.all([...made.keys()].map(async id=>{made.set(id,await steps.fromText!(data.get(id) as string))}))
 function decode(key:string){
  const text=data.get(key) as string,assets:Assets=new Map()
  function walk(v:unknown):unknown{
   if(!v||typeof v!=='object')return v
   if(Array.isArray(v))return v.map(walk)
   const {$part,$made,$map,$none}=v as Marked,id=$part||$made
   if($none)return undefined
   if($map)return new Map($map.map(([k,x])=>[walk(k),walk(x)]))
   if(id){
    const full=data.get(id) as string
    assets.set(id,full);texts.set(full,id)
    return $made?made.get(id):full
   }
   return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,walk(x)]))
  }
  const step=walk(JSON.parse(text)) as object
  known.set(step,{key,size:text.length,assets})
  return step
 }
 return {past:keys.past.map(decode),future:keys.future.map(decode)}
}
