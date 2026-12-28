import {useState} from 'react'
import {t} from '../language'
import type {Task,TablePage} from '../model'
import {locale,lookup,repeatName,setTaskState,stateOptions,states} from '../notebook'
import {changePage,show,useStore,visit} from '../store'
import {ColumnEditor,TaskEditor} from './dialogs/Items'
import {Button,Field,Row,Select} from './ui'

export function Table({page:p}:{page:TablePage}){
 const {book,kanban}=useStore(),fields=p.fields||[],first=p.first||t('Task','Tarea')
 const [search,setSearch]=useState(''),[filter,setFilter]=useState(''),[order,setOrder]=useState(''),[reverse,setReverse]=useState(false)
 const rows=p.items.filter(i=>(!filter||String(i.state)===filter)&&[i.text,i.tag,i.date,...Object.values(i.values||{})].join(' ').toLowerCase().includes(search.toLowerCase()))
 const sortBy=order==='title'||order==='due'||fields.some(f=>f.id===order)?order:''
 if(sortBy){
  const numeric=fields.find(f=>f.id===sortBy)?.type==='number'
  const value=(i:Task)=>sortBy==='title'?i.text:sortBy==='due'?i.date:i.values?.[sortBy]||''
  rows.sort((a,b)=>numeric?Number(value(a))-Number(value(b)):value(a).localeCompare(value(b),locale(),{numeric:true}))
 }
 if(reverse)rows.reverse()
 const totals=fields.filter(f=>f.type==='number').map(f=>'Σ '+f.title+'  '+rows.reduce((a,i)=>a+Number(i.values?.[f.id]||0),0).toLocaleString(locale(),{maximumFractionDigits:6}))
 const main=(i:Task)=><>
  <Button onClick={()=>show(<TaskEditor page={p} item={i}/>)}>{i.text||'—'}</Button>
  {i.repeat&&<small>{'↻ '+repeatName(i.repeat)+' · ✓ '+(i.completed||0)}</small>}
  {i.target&&<Button onClick={()=>visit(i.target!)}>{'↗ '+lookup(book,i.target)!.title}</Button>}
 </>
 const status=(i:Task)=><Select label={t('Status','Estado')} options={stateOptions()} value={String(i.state)} onChange={v=>changePage<'table'>(p,page=>setTaskState(page.items,i.id,+v))}/>
 return <>
  <Row>
   <Field type="search" label={t('Filter tasks','Filtrar tareas')} value={search} onChange={setSearch}/>
   <Select label={t('Show','Mostrar')} options={[['',t('All','Todo')],...stateOptions()]} value={filter} onChange={setFilter}/>
   <Select label={t('Sort by','Ordenar por')} options={[['',t('Original order','Orden original')],['title',first],['due',t('Due date','Fecha límite')],...fields.map(f=>[f.id,f.title] as const)]} value={sortBy} onChange={setOrder}/>
   <Button aria-label={t('Reverse order','Invertir orden')} onClick={()=>setReverse(!reverse)}>{reverse?'↓':'↑'}</Button>
  </Row>
  <p className="sum">{[rows.length+' / '+p.items.length,...totals].join('    ·    ')}</p>
  {kanban?<div className="columns">{states().map((name,state)=><div key={state}>
   <h3>{name}</h3>
   {rows.filter(i=>i.state===state).map(i=><div key={i.id} className="entry">
    {main(i)}
    <small>{[i.tag,i.date].filter(Boolean).join(' · ')}</small>
    {fields.map(f=>i.values?.[f.id]&&<small key={f.id}>{f.title+' · '+i.values[f.id]}</small>)}
    {status(i)}
   </div>)}
  </div>)}</div>:<div className="records"><table>
   <thead><tr>
    <th>{first}</th>
    {fields.map(f=><th key={f.id}><Button onClick={()=>show(<ColumnEditor page={p} field={f}/>)}>{f.title+'  ⋯'}</Button></th>)}
    <th>{t('Tag','Etiqueta')}</th><th>{t('Due date','Fecha límite')}</th><th>{t('Status','Estado')}</th>
   </tr></thead>
   <tbody>{rows.map(i=><tr key={i.id}>
    <td>{main(i)}</td>
    {fields.map(f=><td key={f.id}>{i.values?.[f.id]||''}</td>)}
    <td>{i.tag}</td><td>{i.date}</td><td>{status(i)}</td>
   </tr>)}</tbody>
  </table></div>}
 </>
}
