import {useState} from 'react'
import {protectedVersion,unlockVersion} from '../../actions'
import {t} from '../../language'
import {blankPage,demo,newBook} from '../../model'
import {firstPageTitle} from '../../notebook'
import {fail,openDrawer,replaceBook,set,getState} from '../../store'
import {deleteVersions,type Version} from '../../storage'
import {Cancel,Check,Field,NewPassword,Option,Sheet} from '../ui'

export const Discard=({action}:{action:()=>void})=><Sheet title={t('Discard unsaved changes?','¿Descartar cambios sin guardar?')}>
 <Cancel/>
 <Option onClick={action}>{t('Replace notebook','Reemplazar cuaderno')}</Option>
</Sheet>

export function NewNotebook(){
 const [title,setTitle]=useState('')
 return <Sheet title={t('New notebook','Nuevo cuaderno')}>
  <Field label={t('Notebook title','Título del cuaderno')} value={title} onChange={setTitle}/>
  <Option primary onClick={()=>replaceBook(newBook(title.trim()||t('Untitled','Sin título'),blankPage('note',firstPageTitle())),false,'template')}>{t('Create notebook','Crear cuaderno')}</Option>
  <Option onClick={()=>replaceBook(demo(),false,'template')}>{t('Open example','Abrir ejemplo')}</Option>
  <Cancel/>
 </Sheet>
}

const newPasswordLabels=()=>({label:t('Password · 10+ characters','Contraseña · mínimo 10 caracteres'),repeat:t('Repeat password','Repite la contraseña'),length:10})
/** A new password, and whether the readable copy in My files stays. */
function Protect({title,text,button,action}:{title:string;text:string;button:string;action:(password:string,only:boolean)=>void}){
 const [password,setPassword]=useState(''),[only,setOnly]=useState(false),{sealed}=getState()
 return <Sheet title={title}>
  <p>{text}</p>
  <NewPassword {...newPasswordLabels()} onChange={setPassword}/>
  {!sealed&&<>
   <Check label={t('Also delete the copy without a password','Eliminar también la copia sin contraseña')} checked={only} onChange={setOnly}/>
   <small>{only
    ?t('The notebook leaves My files and is no longer saved as you edit. Save an encrypted copy again after later changes.','El cuaderno sale de Mis archivos y deja de guardarse mientras editas. Guarda otra copia cifrada después de nuevos cambios.')
    :t('The notebook stays in My files, readable by anyone who uses this browser.','El cuaderno sigue en Mis archivos, legible para quien use este navegador.')}</small>
  </>}
  <Option primary disabled={!password} onClick={()=>action(password,only||sealed)}>{button}</Option>
  <Cancel/>
 </Sheet>
}
export const EncryptVersion=()=><Protect title={t('Save encrypted version','Guardar versión cifrada')} button={t('Encrypt and save','Cifrar y guardar')} action={protectedVersion}
 text={t('Use a unique password. It cannot be recovered. Earlier plain versions remain readable.','Usa una contraseña única. No se puede recuperar. Las versiones anteriores sin cifrar siguen siendo legibles.')}/>
export const ProtectCopy=({action}:{action:(password:string,only:boolean)=>void})=><Protect title={t('Protect a copy','Proteger una copia')} button={t('Download','Descargar')} action={action}
 text={t('Use a unique password. It cannot be recovered.','Usa una contraseña única. No se puede recuperar.')}/>
export function Unlock({title,action}:{title:string;action:(password:string)=>void}){
 const [password,setPassword]=useState('')
 return <Sheet title={title}>
  <Field type="password" label={t('Password','Contraseña')} value={password} onChange={setPassword}/>
  <Option primary onClick={()=>action(password)}>{t('Unlock','Desbloquear')}</Option>
  <Cancel/>
 </Sheet>
}
export const UnlockVersion=({version}:{version:Version})=><Unlock title={t('Unlock version','Desbloquear versión')} action={password=>unlockVersion(version,password)}/>

export function DeleteVersions({rows,title}:{rows:Version[];title:string}){
 async function remove(){
  try{
   await deleteVersions(rows)
   if(rows[0].sealed||rows[0].book===getState().book.id)set({dirty:true})
   openDrawer('library')
  }catch{fail()}
 }
 return <Sheet title={t('Permanently delete saved versions?','¿Eliminar definitivamente las versiones?')}>
  <p>{title+' · '+rows.length}</p>
  <Cancel/>
  <Option onClick={remove}>{t('Delete','Eliminar')}</Option>
 </Sheet>
}
