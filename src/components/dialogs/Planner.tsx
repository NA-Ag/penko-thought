import {useRef,useState} from 'react'
import {openJournal} from '../../actions'
import {t} from '../../language'
import {blankPage,dayNumber,isoDay,notebookTasks,updateTask,validDay,type NoteTask,type TablePage} from '../../model'
import {locale,localDate,lookup,newTask,repeatName,states} from '../../notebook'
import {change,close,fail,set,show,useStore,visit} from '../../store'
import {Button,Close,Field,Row,Select,Sheet} from '../ui'
import {TaskEditor} from './Items'

type View='open'|'day'|'late'|'none'|'done'
export function Planner(){
 const {book}=useStore(),today=localDate()
 const [selected,setSelected]=useState(today),[text,setText]=useState(''),[place,setPlace]=useState('')
 const [mode,setMode]=useState<View>('open'),[search,setSearch]=useState(''),[limit,setLimit]=useState(60),[notice,setNotice]=useState('')
 const field=useRef<HTMLDivElement>(null)
 const tasks=notebookTasks(book.pages),journals=new Set(book.pages.map(p=>p.day))
 const fits:Record<View,(q:NoteTask)=>boolean>={open:q=>!q.done,day:q=>q.date===selected,late:q=>!q.done&&!!q.date&&q.date<today,none:q=>!q.done&&!q.date,done:q=>q.done}
 const matching=tasks.filter(q=>fits[mode](q)&&(q.text+' '+q.p.title+' '+(q.i?.tag||'')).toLowerCase().includes(search.toLowerCase()))
  .sort((a,b)=>(a.date||'~').localeCompare(b.date||'~'))
 function look(view:View){setMode(view);setLimit(60);setNotice('')}
 function choose(day:string){setSelected(day);look('day')}
 function add(){
  const words=text.trim()
  if(!words)return field.current?.querySelector('input')?.focus()
  const target=lookup(book,place)||book.pages.find(p=>p.day===selected&&p.kind==='note')
  if(!target&&book.pages.length>=500||target&&(target.items.length>=2000||target.body.length+words.length+20>1000000)||JSON.stringify(book).length>19999000)return fail()
  change(draft=>{
   let p=lookup(draft,target?.id)
   if(!p)draft.pages.push(p={...blankPage('note',selected,t('Journal','Diario')),day:selected,body:t('## Priorities','## Prioridades')})
   if(p.kind==='table')p.items.push(newTask(words,selected))
   else p.body+=(p.body?'\n':'')+'- [ ] '+words+' @'+selected
  })
  setText('');setSearch('');look('day')
 }
 return <Sheet title={t('Planner','Agenda')}>
  <div className="planner">
   <section>
    <Month selected={selected} today={today} tasks={tasks} journals={journals} choose={choose}/>
    <Row>
     <Button onClick={()=>choose(today)}>{t('Today','Hoy')}</Button>
     <Button onClick={()=>{close();openJournal(selected)}}>{journals.has(selected)?t('Open journal','Abrir diario'):t('Create journal','Crear diario')}</Button>
    </Row>
    <div ref={field}><Field label={t('New task','Nueva tarea')} value={text} onChange={setText} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing)add()}}/></div>
    <Select label={t('Add to','Añadir a')} options={[['',t('Daily journal','Diario del día')],...book.pages.filter(p=>!p.template&&(p.kind==='note'||p.kind==='table')).map(p=>[p.id,p.title] as const)]} value={place} onChange={setPlace}/>
    <Button className="primary full" onClick={add}>{t('Schedule task','Programar tarea')}</Button>
   </section>
   <section>
    <Row>
     <Select<View> label={t('View tasks','Ver tareas')} options={[['open',t('All open','Todas las pendientes')],['day',t('Selected day','Día seleccionado')],['late',t('Overdue','Atrasadas')],['none',t('Unscheduled','Sin fecha')],['done',t('Completed','Terminadas')]]} value={mode} onChange={look}/>
     <Field type="search" label={t('Find task','Buscar tarea')} value={search} onChange={v=>{setSearch(v);look(mode)}}/>
    </Row>
    <div role="status">{notice}</div>
    <p>{(mode==='day'?selected+' · ':'')+matching.length+' '+(matching.length===1?t('task','tarea'):t('tasks','tareas'))}</p>
    <div className="agendaList">
     {!matching.length&&<p>{t('No tasks in this view.','No hay tareas en esta vista.')}</p>}
     {matching.slice(0,limit).map(q=><AgendaTask key={q.p.id+' '+(q.i?.id??q.index)} task={q} today={today} notify={setNotice}/>)}
     {matching.length>limit&&<Button onClick={()=>setLimit(limit+60)}>{t('More tasks','Más tareas')}</Button>}
    </div>
   </section>
  </div>
  <Close/>
 </Sheet>
}
function Month({selected,today,tasks,journals,choose}:{selected:string;today:string;tasks:NoteTask[];journals:Set<string|undefined>;choose:(day:string)=>void}){
 const date=new Date(selected+'T12:00:00'),year=date.getFullYear(),month=date.getMonth(),counts=new Map<string,number>()
 for(const task of tasks)if(!task.done&&task.date)counts.set(task.date,(counts.get(task.date)||0)+1)
 const first=(new Date(year,month,1,12).getDay()+6)%7,length=new Date(year,month+1,0,12).getDate()
 const move=(delta:number)=>choose(localDate(new Date(year,month+delta,1,12)))
 return <div>
  <Row>
   <Button aria-label={t('Previous month','Mes anterior')} onClick={()=>move(-1)}>‹</Button>
   <strong>{date.toLocaleDateString(locale(),{month:'long',year:'numeric'})}</strong>
   <Button aria-label={t('Next month','Mes siguiente')} onClick={()=>move(1)}>›</Button>
  </Row>
  <div className="days">
   {Array.from({length:7},(_,i)=><small key={i}>{new Date(2025,0,6+i).toLocaleDateString(locale(),{weekday:'narrow'})}</small>)}
   {Array.from({length:first},(_,i)=><span key={i}/>)}
   {Array.from({length},(_,i)=>{
    const key=localDate(new Date(year,month,i+1,12)),n=counts.get(key)||0,label=key+' · '+n+' '+t('open','pendientes')
    const marks=[key===selected&&'active',key===today&&'today',n&&'due',journals.has(key)&&'journalDay'].filter(Boolean).join(' ')
    return <Button key={key} className={marks} aria-label={label} title={label} onClick={()=>choose(key)}>{i+1}</Button>
   })}
  </div>
 </div>
}
function AgendaTask({task:q,today,notify}:{task:NoteTask;today:string;notify:(text:string)=>void}){
 function apply(date:string,done:boolean,field?:HTMLInputElement){
  notify('')
  if(date&&!validDay(date)||q.i&&(q.i.repeat&&!date||q.i.start&&date<q.i.start)){
   field?.setCustomValidity(t('Edit the start date or repeat setting in the table first.','Edita primero la fecha de inicio o la repetición en la tabla.'))
   field?.reportValidity()
   return
  }
  if(q.p.body.length>=999988&&!q.date&&date)return fail()
  let next=''
  change(draft=>{
   const p=lookup(draft,q.p.id)!,i=q.i&&(p as TablePage).items.find(x=>x.id===q.i!.id)
   updateTask({...q,p,i},date,done)
   if(i?.repeat&&done)next=i.date
  })
  if(next)notify('✓ '+q.text+' · '+t('Next due','Próximo vencimiento')+' '+next)
 }
 function open(){
  close();visit(q.p.id)
  if(q.index!==undefined)set({spotlight:String(q.index)})
 }
 return <div className={'agendaTask'+(q.date&&q.date<today&&!q.done?' late':'')}>
  <input type="checkbox" aria-label={q.text} checked={q.done} onChange={e=>apply(q.date,e.target.checked)}/>
  <Button onClick={open}>{q.text}<small>{q.p.title+(q.i?.repeat?' · ↻ '+repeatName(q.i.repeat):'')}</small></Button>
  <input type="date" aria-label={t('Date for ','Fecha de ')+q.text} value={q.date} onChange={e=>{e.target.setCustomValidity('');apply(e.target.value,q.done,e.target)}}/>
 </div>
}

export function Habits(){
 const {book}=useStore(),habits=book.habits||[],today=dayNumber(localDate())
 const [end,setEnd]=useState(today),[name,setName]=useState('')
 const days=Array.from({length:7},(_,i)=>isoDay(end-6+i)),full=habits.length>=100
 function add(){
  if(!name.trim()||full)return
  change(draft=>{(draft.habits??=[]).push({name:name.trim(),days:[]})})
  setName('')
 }
 function mark(index:number,date:string){
  const done=new Set(habits[index].days)
  if(!done.has(date)&&done.size>=20000)return fail()
  if(!done.delete(date))done.add(date)
  change(draft=>{draft.habits![index].days=[...done].sort()})
 }
 return <Sheet title={t('Habits','Hábitos')}>
  <Row>
   <Button aria-label={t('Previous week','Semana anterior')} onClick={()=>setEnd(end-7)}>‹</Button>
   <Button disabled={end===today} onClick={()=>setEnd(today)}>{t('Today','Hoy')}</Button>
   <Button aria-label={t('Next week','Semana siguiente')} disabled={end===today} onClick={()=>setEnd(Math.min(today,end+7))}>›</Button>
  </Row>
  <div className="habitList">
   <div>
    <strong>{t('Daily streak','Racha diaria')}</strong>
    {days.map(date=><small key={date}>{new Date(date+'T12:00:00').toLocaleDateString(locale(),{day:'numeric',month:'short'})}</small>)}
   </div>
   {habits.map((h,index)=>{
    const done=new Set(h.days)
    let streak=0
    for(let d=today-(done.has(isoDay(today))?0:1);done.has(isoDay(d));d--)streak++
    return <div key={index}>
     <Button onClick={()=>show(<EditHabit index={index}/>)}>{h.name}<small>{' · '+streak+' '+t('days','días')}</small></Button>
     {days.map(date=><Button key={date} aria-label={h.name+' · '+date} aria-pressed={done.has(date)} onClick={()=>mark(index,date)}>{done.has(date)?'✓':'·'}</Button>)}
    </div>
   })}
  </div>
  <Field label={t('New daily habit','Nuevo hábito diario')} value={name} onChange={setName} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing)add()}}/>
  <Button disabled={full} onClick={add}>{t('Add habit','Añadir hábito')}</Button>
  <Close/>
 </Sheet>
}
export const openHabits=()=>show(<Habits/>,'graph')
function EditHabit({index}:{index:number}){
 const {book}=useStore(),[name,setName]=useState(book.habits![index].name)
 function apply(){
  if(name.trim())change(draft=>{draft.habits![index].name=name.trim()})
  openHabits()
 }
 return <Sheet title={t('Edit habit','Editar hábito')}>
  <Field label={t('Habit','Hábito')} value={name} onChange={setName}/>
  <Button onClick={apply}>{t('Apply','Aplicar')}</Button>
  <Button onClick={()=>show(<DeleteHabit index={index}/>)}>{t('Delete habit and history','Eliminar hábito e historial')}</Button>
  <Button onClick={openHabits}>{t('Back','Volver')}</Button>
 </Sheet>
}
function DeleteHabit({index}:{index:number}){
 function remove(){openHabits();change(draft=>{draft.habits!.splice(index,1)})}
 return <Sheet title={t('Delete this habit and its history?','¿Eliminar este hábito y su historial?')}>
  <Button onClick={remove}>{t('Delete','Eliminar')}</Button>
  <Button onClick={close}>{t('Cancel','Cancelar')}</Button>
 </Sheet>
}

/** Four weeks of dated tasks as bars. */
export function Timeline({page:p}:{page:TablePage}){
 const [start,setStart]=useState(localDate()),[shown,setShown]=useState(start),[picked,setPicked]=useState('')
 const first=dayNumber(shown),last=first+27
 function go(day:string){setStart(day);if(validDay(day))setShown(day)}
 const edit=(id:string)=>show(<TaskEditor page={p} item={p.items.find(i=>i.id===id)}/>)
 function pick(id:string){
  setPicked(id)
  const i=p.items.find(q=>q.id===id)
  if(!i)return
  if(validDay(i.date))go(i.start||i.date)
  else edit(id)
 }
 const rows=p.items.filter(i=>validDay(i.date)).map(i=>({i,from:dayNumber(i.start||i.date),to:dayNumber(i.date)}))
  .filter(({from,to})=>to>=first&&from<=last).sort((a,b)=>a.i.date.localeCompare(b.i.date))
 return <Sheet title={t('Timeline','Cronograma')+' · '+p.title}>
  <Row>
   <Field type="date" label={t('From','Desde')} value={start} onChange={go}/>
   <Button aria-label={t('Previous four weeks','Cuatro semanas anteriores')} onClick={()=>go(isoDay(first-28))}>‹</Button>
   <Button onClick={()=>go(localDate())}>{t('Today','Hoy')}</Button>
   <Button aria-label={t('Next four weeks','Cuatro semanas siguientes')} onClick={()=>go(isoDay(first+28))}>›</Button>
  </Row>
  <small>{isoDay(first)+' → '+isoDay(last)+' · '+rows.length+' / '+p.items.length}</small>
  <div className="projectChart">
   <div>
    <strong>{t('Task','Tarea')}</strong>
    {[0,7,14,21].map(n=><small key={n}>{isoDay(first+n)}</small>)}
   </div>
   {rows.map(({i,from,to})=>{
    const a=Math.max(from,first),title=(i.start||i.date)+' → '+i.date+' · '+states()[i.state]
    return <div key={i.id}>
     <Button className="pageBtn" onClick={()=>edit(i.id)}>{i.text}</Button>
     <div><Button data-state={i.state} title={title} aria-label={i.text+' · '+title} style={{left:(a-first)*100/28+'%',width:(Math.min(to,last)-a+1)*100/28+'%'}} onClick={()=>edit(i.id)}>{states()[i.state]}</Button></div>
    </div>
   })}
   {!rows.length&&<p>{t('No tasks in these four weeks. Choose a task below to find or schedule it.','No hay tareas en estas cuatro semanas. Elige una tarea para buscarla o asignarle fecha.')}</p>}
  </div>
  <Select label={t('Jump to task','Ir a la tarea')} options={[['','—'],...p.items.map(i=>[i.id,i.text.slice(0,90)] as const)]} value={picked} onChange={pick}/>
  <Close/>
 </Sheet>
}
