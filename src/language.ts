import {useSyncExternalStore} from 'react'

let es=typeof navigator!=='undefined'&&navigator.language.startsWith('es')
const listeners=new Set<()=>void>()

export const spanish=()=>es
export const t=(en:string,sp:string)=>es?sp:en
/** Changes the language without redrawing. Templates use it to build both versions. */
export function setSpanish(value:boolean){es=value}
export function toggleLanguage(){
 es=!es
 document.documentElement.lang=es?'es':'en'
 listeners.forEach(fn=>fn())
}
/** Redraws the component when the reader switches language. */
export function useLanguage(){
 return useSyncExternalStore(fn=>{listeners.add(fn);return()=>listeners.delete(fn)},spanish)
}
