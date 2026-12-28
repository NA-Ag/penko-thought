import {useState} from 'react'
import {t} from '../../language'
import {lineChanges,type LineChange,type NotePage} from '../../model'
import {lookup} from '../../notebook'
import {fail,useStore} from '../../store'
import {Area,Button,Close,Select,Sheet} from '../ui'

const previousEdit='@previous'
export function Compare({page:p}:{page:NotePage}){
 const {book,past}=useStore()
 const previous=past.map(s=>lookup(s.book,p.id)?.body).findLast(body=>body!==undefined&&body!==p.body)
 const [choice,setChoice]=useState(''),[source,setSource]=useState(''),[changes,setChanges]=useState<LineChange[]|null>(null),[limit,setLimit]=useState(100)
 const removed=changes?.filter(r=>r[0]==='-').length||0,fileLabel=t('Load text or Markdown','Cargar texto o Markdown')
 function compare(text:string){setChanges(lineChanges(text,p.body));setLimit(100)}
 function choose(id:string){
  const text=id===previousEdit?previous!:lookup(book,id)?.body||''
  setChoice(id);setSource(text);compare(text)
 }
 async function load(input:HTMLInputElement){
  const f=input.files?.[0]
  if(!f)return
  try{
   if(f.size>4000000)throw Error()
   const text=await f.text()
   if(text.length>1000000)throw Error()
   if(!input.isConnected)return
   setSource(text);setChoice('');compare(text)
  }catch{fail()}
 }
 return <Sheet title={t('Compare text','Comparar texto')}>
  <Select label={t('Earlier text','Texto anterior')} options={[['',t('Paste text','Pegar texto')],...(previous===undefined?[]:[[previousEdit,t('Previous edit','Edición anterior')] as const]),...book.pages.filter(q=>q.id!==p.id&&q.kind==='note').map(q=>[q.id,q.title] as const)]} value={choice} onChange={choose}/>
  <Area label={t('Original text','Texto original')} maxLength={1000000} value={source} onChange={v=>{setSource(v);setChoice('');setChanges(null)}}/>
  <label>{fileLabel}<input type="file" aria-label={fileLabel} accept=".md,.txt" onChange={e=>void load(e.target)}/></label>
  <strong>{changes&&p.title+' · '+(changes.length?'− '+removed+'   + '+(changes.length-removed):t('Identical text','Textos idénticos'))}</strong>
  <div className="textDiff">
   {changes?.slice(0,limit).map(([op,n,text])=>{
    const Tag=op==='-'?'del':'ins'
    return <Tag key={op+n}>{op+' '+n+'   '+text}</Tag>
   })}
   {changes&&changes.length>limit&&<Button onClick={()=>setLimit(limit+100)}>{t('More changes','Más cambios')}</Button>}
  </div>
  <Button className="primary" onClick={()=>compare(source)}>{t('Compare','Comparar')}</Button>
  <Close/>
 </Sheet>
}
