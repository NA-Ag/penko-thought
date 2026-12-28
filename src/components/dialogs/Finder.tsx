import {useEffect,useRef,useState,type KeyboardEvent} from 'react'
import type {Command} from '../../commands'
import {t} from '../../language'
import {close} from '../../store'
import {Button,Cancel,Field,Sheet} from '../ui'

const folded=(s:string)=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'')
export function Finder({commands}:{commands:Command[]}){
 const [query,setQuery]=useState(''),box=useRef<HTMLDivElement>(null),list=useRef<HTMLDivElement>(null)
 const found=commands.filter(c=>folded(c.label+' '+(c.detail||'')).includes(folded(query.trim())))
 const field=()=>box.current?.querySelector('input')
 useEffect(()=>{field()?.focus()},[])
 useEffect(()=>{if(list.current)list.current.scrollTop=0},[query])
 function type(e:KeyboardEvent){
  if(e.nativeEvent.isComposing)return
  const first=list.current?.querySelector('button')
  if(e.key==='Enter'){e.preventDefault();first?.click()}
  if(e.key==='ArrowDown'){e.preventDefault();first?.focus()}
 }
 function move(e:KeyboardEvent){
  if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return
  e.preventDefault()
  const item=e.target as HTMLElement,next=e.key==='ArrowDown'?item.nextElementSibling:item.previousElementSibling
  if(next instanceof HTMLElement)next.focus()
  else field()?.focus()
 }
 return <Sheet title={t('Tools','Herramientas')}>
  <div className="contents" ref={box}><Field type="search" label={t('Find a tool','Buscar herramienta')} value={query} onChange={setQuery} onKeyDown={type}/></div>
  <div className="toolList" ref={list} onKeyDown={move}>
   {found.map(({label,run,detail})=><Button key={label+detail} aria-label={label} onClick={()=>{close();run()}}>{label}{detail&&<small>{detail}</small>}</Button>)}
   {!found.length&&<p>{t('No results','Sin resultados')}</p>}
  </div>
  <Cancel/>
 </Sheet>
}
