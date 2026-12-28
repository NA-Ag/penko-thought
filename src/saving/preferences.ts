import {appName} from './name'

/** Remembers display choices in this browser. Nothing from a document is kept here. */
const key='penko-'+appName+'-view',usualValues:Record<string,unknown>={}
let values=load()
function load(){
 try{
  const saved:unknown=JSON.parse(localStorage.getItem(key)||'{}')
  if(saved&&typeof saved==='object'&&!Array.isArray(saved))return saved as Record<string,unknown>
 }catch{/* Storage is blocked or damaged. The usual look is used. */}
 return {}
}
/** Returns the saved choice, or the usual one when nothing suitable was saved. */
export function preference(name:string,usual:boolean):boolean
export function preference(name:string,usual:number):number
export function preference(name:string,usual:boolean|number):unknown{
 const value=values[name]
 usualValues[name]=usual
 return typeof value===typeof usual?value:usual
}
/** Saves the choices that changed. */
export function keepPreferences(next:Record<string,boolean|number>){
 const changes=Object.entries(next).filter(([name,value])=>(name in values?values[name]:usualValues[name])!==value)
 if(!changes.length)return
 values={...values,...Object.fromEntries(changes)}
 try{localStorage.setItem(key,JSON.stringify(values))}catch{/* The choice still applies until the page closes. */}
}
