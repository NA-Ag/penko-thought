import {useEffect,useState} from 'react'
import {openVersion,savePlainVersion,unprotected} from '../actions'
import {saveCopy} from '../commands'
import {t} from '../language'
import {blankPage,newBook} from '../model'
import {firstPageTitle,locale} from '../notebook'
import {SavedFiles} from '../saving/SavedFiles'
import {askDiscard,change,closeDrawers,replaceBook,show,useStore,type Drawer} from '../store'
import {listVersions,type Version} from '../storage'
import {openWorkspace} from '../workspace'
import {DeleteVersions,EncryptVersion,NewNotebook,UnlockVersion} from './dialogs/Notebooks'
import {Button,Field,Row} from './ui'

function NotebookTitle(){
 const {book}=useStore(),[title,setTitle]=useState(book.title)
 useEffect(()=>setTitle(book.title),[book.title])
 function apply(){if(title.trim()&&title.trim()!==book.title)change(draft=>{draft.title=title.trim()})}
 return <Field label={t('Notebook title','Título del cuaderno')} value={title} onChange={setTitle} onBlur={apply} onKeyDown={e=>{if(e.key==='Enter')apply()}}/>
}
function VersionGroup({rows}:{rows:Version[]}){
 const {book}=useStore(),{sealed}=rows[0],title=sealed?t('Encrypted versions','Versiones cifradas'):rows[0].title
 const remove=(some:Version[])=>show(<DeleteVersions rows={some} title={title}/>)
 return <details open={sealed||book.id===rows[0].book}>
  <summary>{title+' · '+rows.length}</summary>
  {rows.map(v=><Row key={v.id}>
   <Button onClick={()=>v.sealed?show(<UnlockVersion version={v}/>):openVersion(v)}>{new Date(v.date).toLocaleString(locale())}</Button>
   <Button aria-label={t('Delete version','Eliminar versión')} onClick={()=>remove([v])}>×</Button>
  </Row>)}
  {rows.length>1&&!sealed&&<Button onClick={()=>remove(rows)}>{t('Delete all versions','Eliminar todas las versiones')}</Button>}
 </details>
}
function Library(){
 const {libraryVersion}=useStore(),[versions,setVersions]=useState<Version[]|'unavailable'|null>(null),[saving,setSaving]=useState(false)
 useEffect(()=>{
  let current=true
  setSaving(false)
  listVersions().then(rows=>{if(current)setVersions(rows.sort((a,b)=>b.date-a.date))},()=>{if(current)setVersions('unavailable')})
  return()=>{current=false}
 },[libraryVersion])
 const groups=new Map<string,Version[]>()
 if(Array.isArray(versions))for(const v of versions)groups.set(v.book,[...groups.get(v.book)||[],v])
 async function save(){setSaving(true);await savePlainVersion();setSaving(false)}
 return <div>
  <h3>{t('Browser library','Biblioteca del navegador')}</h3>
  <Button onClick={openWorkspace}>{t('Private workspace','Espacio privado')}</Button>
  <p>{t('Encrypted versions hide names and contents. Save times and sizes may be visible. Plain versions are readable by anyone using this browser. Clearing browser data can erase both. Deletion leaves downloads intact.','Las versiones cifradas ocultan nombres y contenido. La hora y el tamaño pueden ser visibles. Cualquier usuario del navegador puede leer las versiones sin cifrar. Borrar los datos puede eliminar ambas. Las descargas se conservan.')}</p>
  <Button className="primary" onClick={()=>show(<EncryptVersion/>)}>{t('Save encrypted version','Guardar versión cifrada')}</Button>
  <Button onClick={()=>replaceBook(newBook(t('Untitled','Sin título'),blankPage('note',firstPageTitle())),false,'template')}>{t('Close notebook','Cerrar cuaderno')}</Button>
  <Button disabled={saving} onClick={()=>unprotected(save)}>{t('Save version here','Guardar versión aquí')}</Button>
  <small>{t('This option saves without encryption.','Esta opción guarda sin cifrar.')}</small>
  {[...groups].map(([id,rows])=><VersionGroup key={id} rows={rows}/>)}
  {versions?.length===0&&<p>{t('No saved versions yet.','Todavía no hay versiones.')}</p>}
  {versions==='unavailable'&&<p>{t('Storage unavailable. Download a file instead.','Almacenamiento no disponible. Descarga un archivo.')}</p>}
 </div>
}
export function DrawerContents({drawer,openFile}:{drawer:Drawer;openFile:()=>void}){
 const files=drawer==='documents'
 const actions:[string,()=>void][]=[[t('New notebook','Nuevo cuaderno'),()=>show(<NewNotebook/>)],[t('Open file','Abrir archivo'),openFile],[t('Save a copy','Guardar una copia'),saveCopy]]
 return <>
  <Row><h2>{files?t('Files','Archivos'):t('Library','Biblioteca')}</h2><Button onClick={closeDrawers}>×</Button></Row>
  {files&&<>
   <small>{t('Open a notebook or import Markdown, Writer text, Calc values, Show slide text, Paint artwork and pictures.','Abre un cuaderno o importa Markdown, texto de Writer, valores de Calc, texto de Show, dibujos de Paint e imágenes.')}</small>
   <NotebookTitle/>
   {actions.map(([label,run])=><Button key={label} className="pageBtn" onClick={()=>{closeDrawers();run()}}>{label}</Button>)}
   <SavedFiles locale={locale()} close={closeDrawers} ask={askDiscard}/>
  </>}
  <Library/>
 </>
}
