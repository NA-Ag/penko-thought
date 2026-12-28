import {useState,type ButtonHTMLAttributes,type InputHTMLAttributes,type ReactNode} from 'react'
import {paths,type IconName} from '../icons'
import {t} from '../language'
import {close} from '../store'

export function Button({className='',...props}:ButtonHTMLAttributes<HTMLButtonElement>){
 return <button type="button" className={className} {...props}/>
}
export const Icon=({path}:{path:string})=><svg viewBox="0 0 24 24" aria-hidden="true"><path d={path}/></svg>
export function RailButton({icon,label,children,...props}:{icon:IconName;label:string}&ButtonHTMLAttributes<HTMLButtonElement>){
 return <Button title={label} aria-label={label} {...props}><Icon path={paths[icon]}/>{children===undefined?label:children}</Button>
}
export const Row=({className='',children}:{className?:string;children:ReactNode})=><div className={('row '+className).trim()}>{children}</div>

type FieldProps={label:string;value:string;onChange:(value:string)=>void}&Omit<InputHTMLAttributes<HTMLInputElement>,'onChange'|'value'>
export function Field({label,onChange,type='text',...props}:FieldProps){
 return <label>{label}<input type={type} autoComplete="off" aria-label={label} maxLength={type==='text'?120:undefined} {...props} onChange={e=>onChange(e.target.value)}/></label>
}
export function Area({label,value,onChange,maxLength=20000}:{label:string;value:string;onChange:(value:string)=>void;maxLength?:number}){
 return <label>{label}<textarea autoComplete="off" aria-label={label} maxLength={maxLength} value={value} onChange={e=>onChange(e.target.value)}/></label>
}
export function Select<V extends string>({label,options,value,onChange,disabled,title}:{label:string;options:readonly (readonly [V,string])[];value:V;onChange:(value:V)=>void;disabled?:boolean;title?:string}){
 return <label>{label}<select aria-label={label} title={title} disabled={disabled} value={value} onChange={e=>onChange(e.target.value as V)}>
  {options.map(([key,text])=><option key={key} value={key}>{text}</option>)}
 </select></label>
}
export function Check({label,checked,onChange}:{label:string;checked:boolean;onChange:(checked:boolean)=>void}){
 return <label>{label}<input type="checkbox" aria-label={label} checked={checked} onChange={e=>onChange(e.target.checked)}/></label>
}
/** Two matching passwords. The value is empty until they are long enough and equal. */
export function NewPassword({label,repeat,length,onChange}:{label:string;repeat:string;length:number;onChange:(password:string)=>void}){
 const [first,setFirst]=useState(''),[second,setSecond]=useState('')
 function update(a:string,b:string){
  setFirst(a);setSecond(b)
  onChange(a.trim().length>=length&&a===b?a:'')
 }
 return <>
  <Field type="password" label={label} value={first} onChange={v=>update(v,second)}/>
  <Field type="password" label={repeat} value={second} onChange={v=>update(first,v)}/>
 </>
}

/** Title and body shared by every dialog. */
export function Sheet({title,children}:{title:string;children:ReactNode}){
 return <><h2>{title}</h2><div id="form">{children}</div></>
}
/** Closes the dialog and then runs its action, which may open another one. */
export function Option({primary,disabled,onClick,children}:{primary?:boolean;disabled?:boolean;onClick:()=>void;children:ReactNode}){
 return <Button className={primary?'primary':''} disabled={disabled} onClick={()=>{close();onClick()}}>{children}</Button>
}
export const Cancel=()=><Button onClick={close}>{t('Cancel','Cancelar')}</Button>
export const Close=()=><Button onClick={close}>{t('Close','Cerrar')}</Button>
export const iconImage=()=>document.querySelector<HTMLLinkElement>('link[rel=icon]')?.href
