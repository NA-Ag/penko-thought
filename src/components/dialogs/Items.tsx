import {useState} from 'react'
import {newCard,views} from '../../board'
import {t} from '../../language'
import {blankPage,taskState,uid,validDay,type DeckPage,type Field as Column,type FieldType,type Page,type Repeat,type StudyCard,type TablePage,type Task} from '../../model'
import {lookup,names,newTask,repeats,stateOptions} from '../../notebook'
import {change,changePage,fail,show,useStore} from '../../store'
import {Area,Cancel,Field,Option,Select,Sheet} from '../ui'

export function StudyCardEditor({page:p,item}:{page:DeckPage;item?:StudyCard}){
 const [text,setText]=useState(item?.text||''),[answer,setAnswer]=useState(item?.answer||'')
 function apply(){
  if(!text.trim()||!item&&p.items.length>=2000)return fail()
  changePage<'deck'>(p,page=>{
   const next={text,answer,due:0,days:0},found=page.items.find(i=>i.id===item?.id)
   if(found)Object.assign(found,next)
   else page.items.push({id:uid(),...next})
  })
 }
 return <Sheet title={t('Study card','Tarjeta de estudio')}>
  <Area label={t('Question','Pregunta')} value={text} onChange={setText}/>
  <Area label={t('Answer','Respuesta')} value={answer} onChange={setAnswer}/>
  <Option primary onClick={apply}>{t('Apply','Aplicar')}</Option>
  {item&&<Option onClick={()=>changePage<'deck'>(p,page=>{page.items=page.items.filter(i=>i.id!==item.id)})}>{t('Delete','Eliminar')}</Option>}
  <Cancel/>
 </Sheet>
}
export function TaskEditor({page:p,item}:{page:TablePage;item?:Task}){
 const {book}=useStore(),fields=p.fields||[]
 const [text,setText]=useState(item?.text||''),[target,setTarget]=useState(item?.target||'')
 const [start,setStart]=useState(item?.start||''),[date,setDate]=useState(item?.date||'')
 const [repeat,setRepeat]=useState<Repeat|''>(item?.repeat||''),[tag,setTag]=useState(item?.tag||'')
 const [values,setValues]=useState(()=>Object.fromEntries(fields.map(f=>[f.id,item?.values?.[f.id]||''])))
 const [state,setState]=useState(String(item?.state||0))
 const invalid=!!((start||repeat)&&!date||start>date||date&&!validDay(date)||start&&!validDay(start))
 function apply(){
  if(!text.trim()||!item&&p.items.length>=2000)return fail()
  changePage<'table'>(p,page=>{
   let i=page.items.find(q=>q.id===item?.id)
   if(!i)page.items.push(i=newTask(''))
   if(i.date!==date||i.repeat!==repeat)delete i.anchorDay
   Object.assign(i,{text,target,start,repeat,date,tag,values})
   taskState(i,+state)
  })
 }
 return <Sheet title={t('Task','Tarea')}>
  <Area label={t('Task','Tarea')} value={text} onChange={setText}/>
  <Select label={t('Related page','Página relacionada')} options={[['','—'],...book.pages.filter(q=>q.id!==p.id).map(q=>[q.id,q.title] as const)]} value={target} onChange={setTarget}/>
  <Field type="date" label={t('Start date','Fecha de inicio')} value={start} onChange={setStart}/>
  <Field type="date" label={t('Due date','Fecha límite')} value={date} onChange={setDate}/>
  <Select label={t('Repeat','Repetir')} options={repeats()} value={repeat} onChange={setRepeat}/>
  <small>{t('Completing a recurring task advances its dates. A due date is required.','Al completar una tarea recurrente se adelantan sus fechas. Se requiere una fecha límite.')}</small>
  <Field label={t('Tag','Etiqueta')} value={tag} onChange={setTag}/>
  {fields.map(f=><Field key={f.id} type={f.type} step={f.type==='number'?'any':undefined} maxLength={4000} label={f.title} value={values[f.id]} onChange={v=>setValues({...values,[f.id]:v})}/>)}
  <Select label={t('Status','Estado')} options={stateOptions()} value={state} onChange={setState}/>
  <Option primary disabled={invalid} onClick={apply}>{t('Apply','Aplicar')}</Option>
  {item&&<Option onClick={()=>changePage<'table'>(p,page=>{page.items=page.items.filter(i=>i.id!==item.id)})}>{t('Delete','Eliminar')}</Option>}
  <Cancel/>
 </Sheet>
}
export function ColumnEditor({page:p,field}:{page:TablePage;field?:Column}){
 const [title,setTitle]=useState(field?.title||''),[type,setType]=useState<FieldType>(field?.type||'text')
 function apply(){
  const name=title.trim()
  if(name)changePage<'table'>(p,page=>{
   const found=page.fields?.find(f=>f.id===field?.id)
   if(found)found.title=name
   else (page.fields??=[]).push({title:name,type,id:uid()})
  },{kanban:false})
 }
 return <Sheet title={t('Column settings','Configuración de columna')}>
  <Field label={t('Column title','Título de columna')} maxLength={80} value={title} onChange={setTitle}/>
  <Select<FieldType> label={t('Type','Tipo')} disabled={!!field} options={[['text',t('Text','Texto')],['number',t('Number','Número')],['date',t('Date','Fecha')]]} value={type} onChange={setType}/>
  <Option primary onClick={apply}>{t('Apply','Aplicar')}</Option>
  {field&&<Option onClick={()=>show(<DeleteColumn page={p} field={field}/>)}>{t('Delete column','Eliminar columna')}</Option>}
  <Cancel/>
 </Sheet>
}
function DeleteColumn({page:p,field}:{page:TablePage;field:Column}){
 const remove=()=>changePage<'table'>(p,page=>{
  page.fields=page.fields!.filter(f=>f.id!==field.id)
  for(const i of page.items)if(i.values)delete i.values[field.id]
 })
 return <Sheet title={t('Delete this column and its values?','¿Eliminar la columna y sus valores?')}>
  <Cancel/>
  <Option onClick={remove}>{t('Delete','Eliminar')}</Option>
 </Sheet>
}

const targets=['board','deck','table'] as const
type Target=typeof targets[number]
const isTarget=(p:Page)=>p.kind!=='note'
/** Sends part of a note to a board, study deck or task table and links both pages. */
export function Excerpt({page:p,selected}:{page:Page;selected:string}){
 const {book}=useStore(),options=[...book.pages.filter(isTarget).map((q):[string,string]=>[q.id,q.title]),...targets.map((kind):[string,string]=>[kind,'+ '+names()[kind]])]
 const [text,setText]=useState(selected||p.body.slice(0,500)),[destination,setDestination]=useState(options[0][0]),[answer,setAnswer]=useState('')
 function send(){
  const existing=lookup(book,destination)
  if(!text.trim()||(existing?existing.items.length>=2000:book.pages.length>=500))return fail()
  change(draft=>{
   let q=lookup(draft,destination)
   if(!q)draft.pages.push(q=blankPage(destination as Target,names()[destination as Target],p.section))
   const source=lookup(draft,p.id)!
   if(!source.links.includes(q.id))source.links.push(q.id)
   if(q.kind==='board'){q.items.push(newCard(q,text,p.id));views.delete(q.id)}
   if(q.kind==='deck')q.items.push({id:uid(),text,answer,due:0,days:0})
   if(q.kind==='table')q.items.push(newTask(text))
   return {current:q.id,side:'pages'}
  })
 }
 return <Sheet title={t('Send an excerpt','Enviar un extracto')}>
  <Area label={t('Excerpt','Extracto')} value={text} onChange={setText}/>
  <Select label={t('Destination','Destino')} options={options} value={destination} onChange={setDestination}/>
  <Area label={t('Answer for a study card','Respuesta para una tarjeta')} value={answer} onChange={setAnswer}/>
  <Option primary onClick={send}>{t('Send and open','Enviar y abrir')}</Option>
  <Cancel/>
 </Sheet>
}
