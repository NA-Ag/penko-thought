import {useEffect,useLayoutEffect,useRef,useState,type ReactNode} from 'react'
import {t} from '../language'
import {backup,deleteCopy,listCopies,lock,lockSaved,openCopy,openScreen,readBackup,saveSnapshot,startSession,unlock,useWorkspace,type PrivateCopy,type Screen} from '../workspace'
import {NewPassword} from './ui'

type Run=(action:()=>Promise<void>|void)=>void
const passwordLabel=()=>t('Workspace password','Contraseña del espacio')
const dismiss=()=>openScreen(null)

function Create({run,busy}:{run:Run;busy:boolean}){
 const [password,setPassword]=useState('')
 return <>
  <h2>{t('Start private workspace','Iniciar espacio privado')}</h2>
  <p>{t('Use at least 12 characters. A lost password cannot be recovered. Existing copies are unchanged.','Usa al menos 12 caracteres. No se puede recuperar la contraseña. Las copias existentes no cambian.')}</p>
  <NewPassword label={passwordLabel()} repeat={t('Repeat password','Repite la contraseña')} length={12} onChange={setPassword}/>
  <button type="button" disabled={busy||!password} onClick={()=>run(()=>startSession(password))}>{t('Encrypt this document','Cifrar este documento')}</button>
  <button type="button" onClick={dismiss}>{t('Cancel','Cancelar')}</button>
 </>
}
function Password({value,onChange,onEnter,focus}:{value:string;onChange:(value:string)=>void;onEnter?:()=>void;focus?:boolean}){
 const field=useRef<HTMLInputElement>(null)
 useEffect(()=>{if(focus)field.current?.focus()},[focus])
 return <label>{passwordLabel()}<input ref={field} type="password" autoComplete="off" aria-label={passwordLabel()} value={value} onChange={e=>onChange(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')onEnter?.()}}/></label>
}
function OpenCopy({copy,remove,run,busy}:{copy:PrivateCopy;remove:boolean;run:Run;busy:boolean}){
 const [password,setPassword]=useState('')
 return <>
  <h2>{remove?t('Delete encrypted copy?','¿Eliminar la copia cifrada?'):t('Open private copy','Abrir copia privada')}</h2>
  <p>{new Date(copy.date).toLocaleString()}</p>
  <p>{remove?t('Only this browser copy is removed. Downloads, other versions and device backups remain.','Solo se elimina esta copia del navegador. Se conservan descargas, otras versiones y respaldos del dispositivo.'):t('This replaces the open document, including unsaved edits. Recovery starts in a new copy.','Esto reemplaza el documento abierto y los cambios sin guardar. La recuperación comienza en una copia nueva.')}</p>
  <Password value={password} onChange={setPassword}/>
  <button type="button" disabled={busy} onClick={()=>run(()=>remove?deleteCopy(copy,password):openCopy(copy,password))}>{remove?t('Confirm deletion','Confirmar eliminación'):t('Unlock and replace','Desbloquear y reemplazar')}</button>
  <button type="button" onClick={dismiss}>{t('Cancel','Cancelar')}</button>
 </>
}
function Menu({run,busy}:{run:Run;busy:boolean}){
 const {active,screen}=useWorkspace(),[copies,setCopies]=useState<PrivateCopy[]>([]),label=t('Open encrypted backup','Abrir respaldo cifrado')
 useEffect(()=>{run(async()=>setCopies(await listCopies()))},[run,screen])
 const action=(text:string,fn:()=>Promise<void>|void)=><button type="button" disabled={busy} onClick={()=>run(fn)}>{text}</button>
 return <>
  <h2>{t('Private workspace','Espacio privado')}</h2>
  <p>{t('Encrypted browser recovery every 60 seconds while editing. Screen locks after 5 idle minutes. Locking hides the editor but open content can remain in memory. Close the tab when finished.','Recuperación cifrada en el navegador cada 60 segundos al editar. La pantalla se bloquea tras 5 minutos de inactividad. El contenido abierto puede quedar en memoria. Cierra la pestaña al terminar.')}</p>
  <p>{t('Dates and sizes remain visible. Exports and ordinary saves may be readable. Clearing site data can erase all recovery copies. Keep a separate backup.','Las fechas y tamaños siguen visibles. Las exportaciones y copias normales pueden ser legibles. Borrar los datos del sitio puede eliminar la recuperación. Conserva un respaldo aparte.')}</p>
  {active?<>
   {action(t('Encrypted backup','Respaldo cifrado'),backup)}
   {action(t('Lock now','Bloquear ahora'),lock)}
   {action(t('Save encrypted snapshot','Guardar instantánea cifrada'),saveSnapshot)}
  </>:action(t('Start private workspace','Iniciar espacio privado'),()=>openScreen({name:'create'}))}
  <button type="button" onClick={dismiss}>{t('Cancel','Cancelar')}</button>
  <label>{label}<input type="file" aria-label={label} accept=".pprivate" onChange={e=>{const f=e.target.files?.[0];if(f)run(()=>readBackup(f))}}/></label>
  <section>{copies.map(copy=><div key={copy.id}>
   <strong>{new Date(copy.date).toLocaleString()+' · '+Math.ceil(copy.size/1024)+' KiB'}</strong>
   {copy.id===active?<span>{t('Current recovery','Recuperación actual')}</span>:<>
    {action(t('Open private copy','Abrir copia privada'),()=>openScreen({name:'unlock',copy,remove:false}))}
    {action(t('Delete copy','Eliminar copia'),()=>openScreen({name:'unlock',copy,remove:true}))}
   </>}
  </div>)}</section>
 </>
}
function Locked({run,busy}:{run:Run;busy:boolean}){
 const [saved,setSaved]=useState<boolean|null>(null),[password,setPassword]=useState('')
 useEffect(()=>{let current=true;void lockSaved().then(ok=>{if(current)setSaved(ok)});return()=>{current=false}},[])
 const open=()=>{if(!busy)run(()=>unlock(password))}
 return <>
  <h2>{t('Workspace locked','Espacio bloqueado')}</h2>
  <p>{saved===null?t('Saving…','Guardando…'):saved?t('Recovery saved','Recuperación guardada'):t('Recovery failed. Unlock before closing.','Falló la recuperación. Desbloquea antes de cerrar.')}</p>
  {saved!==null&&<>
   <Password focus value={password} onChange={setPassword} onEnter={open}/>
   <button type="button" disabled={busy} onClick={open}>{t('Unlock workspace','Desbloquear espacio')}</button>
  </>}
 </>
}
function Panel({screen,locked,children}:{screen:Screen;locked:boolean;children:ReactNode}){
 const ref=useRef<HTMLDialogElement>(null)
 useLayoutEffect(()=>{ref.current!.showModal()},[])
 useLayoutEffect(()=>{ref.current!.scrollTop=0;ref.current!.focus()},[screen])
 return <dialog ref={ref} tabIndex={-1} className={'privatePanel'+(locked?' curtain':'')} onKeyDown={e=>{if(locked&&e.key==='Escape')e.preventDefault();e.stopPropagation()}}
  onCancel={e=>{if(e.target===ref.current){e.preventDefault();if(!locked)dismiss()}}}
  onClose={()=>{if(locked)ref.current?.showModal()}}>{children}</dialog>
}
export function PrivatePanel(){
 const {screen,locked}=useWorkspace(),[busy,setBusy]=useState(false),[failed,setFailed]=useState(false)
 const [run]=useState(():Run=>async action=>{
  setBusy(true);setFailed(false)
  try{await action()}catch{setFailed(true)}finally{setBusy(false)}
 })
 useEffect(()=>setFailed(false),[screen])
 if(!screen)return null
 return <Panel screen={screen} locked={locked}>
  {screen.name==='menu'&&<Menu run={run} busy={busy}/>}
  {screen.name==='create'&&<Create run={run} busy={busy}/>}
  {screen.name==='unlock'&&<OpenCopy copy={screen.copy} remove={screen.remove} run={run} busy={busy}/>}
  {screen.name==='locked'&&<Locked run={run} busy={busy}/>}
  {failed&&<p role="alert">{t('Could not complete. Check the password, file and browser storage.','No se pudo completar. Revisa la contraseña, el archivo y el espacio del navegador.')}</p>}
 </Panel>
}
export function PrivateBadge(){
 const {active,failed}=useWorkspace()
 return <button type="button" className="privateBadge" hidden={!active} onClick={lock}>{failed?t('Recovery failed · Retry','Falló la recuperación · Reintentar'):t('Private · Lock','Privado · Bloquear')}</button>
}
