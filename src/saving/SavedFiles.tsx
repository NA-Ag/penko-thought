import {useEffect,useState,useSyncExternalStore} from 'react'
import {canSave,currentId,deleteFiles,dismiss,files,message,openSaved,replaceSafely,setTrashed,stamp,status,subscribe,words as t,type Row} from './autosave'

const useSaving=()=>useSyncExternalStore(subscribe,stamp)
/** Tells whether the document is saved. */
export function SaveStatus({dirty}:{dirty:boolean}){useSaving();return <span className="saveStatus">{status(dirty)}</span>}
/** Explains a problem or a copy made to protect work from another tab. */
export function SaveNotice(){
 useSaving()
 const text=message()
 return text?<div className="saveNotice" role="alert"><span>{text}</span><button type="button" onClick={dismiss}>{t('Close','Cerrar')}</button></div>:null
}
/** Files kept in this browser, with a Trash. */
export function SavedFiles({locale,close,ask}:{locale:string;close:()=>void;ask:(action:()=>void)=>void}){
 const version=useSaving(),[rows,setRows]=useState<Row[]|null>(null),[trash,setTrash]=useState(false),[query,setQuery]=useState('')
 const [sure,setSure]=useState(''),[problem,setProblem]=useState('')
 useEffect(()=>{
  let live=true
  files().then(list=>{if(live)setRows(list)},()=>{if(live)setRows([])})
  return()=>{live=false}
 },[version])
 const attempt=(work:()=>Promise<void>)=>{
  setProblem('');setSure('')
  work().catch(()=>setProblem(t('That did not work. Download a copy of your work and try again.','No funcionó. Descarga una copia de tu trabajo e inténtalo de nuevo.')))
 }
 if(!canSave())return <div className="savedFiles"><h3>{t('My files','Mis archivos')}</h3><p>{t('This browser does not allow saving here. Download a copy to keep your work.','Este navegador no permite guardar aquí. Descarga una copia para conservar tu trabajo.')}</p></div>
 const name=(r:Row)=>r.name||t('Untitled','Sin título')
 const all=(rows||[]).filter(r=>!!r.trashed===trash),list=all.filter(r=>name(r).toLowerCase().includes(query.trim().toLowerCase()))
 const open=(r:Row)=>{
  if(r.id===currentId())return close()
  const go=()=>{openSaved(r.id).then(close,()=>setProblem(t('This file could not be opened.','No se pudo abrir este archivo.')))}
  replaceSafely(go,()=>ask(go))
 }
 const confirm=(id:string,label:string,run:()=>Promise<void>)=><button type="button" className="fileAction" onClick={()=>sure===id?attempt(run):setSure(id)}>{sure===id?t('Delete forever?','¿Eliminar para siempre?'):label}</button>
 return <div className="savedFiles">
  <h3>{t('My files','Mis archivos')}</h3>
  <div className="fileTabs">
   <button type="button" aria-pressed={!trash} onClick={()=>{setTrash(false);setSure('')}}>{t('All','Todos')}</button>
   <button type="button" aria-pressed={trash} onClick={()=>{setTrash(true);setSure('')}}>{t('Trash','Papelera')}</button>
  </div>
  {all.length>7&&<input type="search" value={query} aria-label={t('Search files','Buscar archivos')} placeholder={t('Search files','Buscar archivos')} onChange={e=>setQuery(e.target.value)}/>}
  {problem&&<p role="alert">{problem}</p>}
  {rows&&!list.length&&<p>{trash?t('Trash is empty.','La papelera está vacía.'):query?t('No matches.','Sin resultados.'):t('Your work appears here as soon as you edit it.','Tu trabajo aparece aquí en cuanto lo editas.')}</p>}
  {list.map(r=><div className="fileRow" key={r.id}>
   {trash?<span className="fileName">{name(r)}<small>{new Date(r.updated).toLocaleString(locale)}</small></span>
    :<button type="button" className="fileName" aria-current={r.id===currentId()||undefined} onClick={()=>open(r)}>{name(r)}<small>{new Date(r.updated).toLocaleString(locale)}</small></button>}
   {trash?<><button type="button" className="fileAction" onClick={()=>attempt(()=>setTrashed(r.id,false))}>{t('Restore','Restaurar')}</button>{confirm(r.id,t('Delete','Eliminar'),()=>deleteFiles([r.id]))}</>
    :<button type="button" className="fileAction" title={t('Move to Trash','Mover a la papelera')} aria-label={t('Move to Trash','Mover a la papelera')+' · '+name(r)} onClick={()=>attempt(()=>setTrashed(r.id,true))}>✕</button>}
  </div>)}
  {trash&&all.length>1&&confirm('all',t('Empty Trash','Vaciar papelera'),()=>deleteFiles(all.map(r=>r.id)))}
  <small className="fileHint">{t('Saved only in this browser, without a password. On a shared computer, move your files to Trash and delete them there when you finish.','Se guardan solo en este navegador, sin contraseña. En un equipo compartido, mueve tus archivos a la papelera y elimínalos allí al terminar.')}</small>
 </div>
}
