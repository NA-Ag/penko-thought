import {useReducer,useState} from 'react'
import {t} from '../language'
import {schedule,type DeckPage,type StudyCard} from '../model'
import {locale} from '../notebook'
import {changePage,show} from '../store'
import {StudyCardEditor} from './dialogs/Items'
import {Button,Row} from './ui'

const edit=(page:DeckPage,item:StudyCard)=>show(<StudyCardEditor page={page} item={item}/>)
function Question({page:p,item,review}:{page:DeckPage;item:StudyCard;review:boolean}){
 const [shown,setShown]=useState(false)
 const grades=[t('Again · 1 min','Otra vez · 1 min'),t('Good','Bien'),t('Easy','Fácil')].map((title,grade)=>{
  const next={...item};schedule(next,grade)
  return title+(grade?' · '+next.days+' d':'')
 })
 return <>
  <h2>{item.text}</h2>
  {!shown&&<Button className="primary" onClick={()=>setShown(true)}>{t('Show answer','Mostrar respuesta')}</Button>}
  <Button onClick={()=>edit(p,item)}>{t('Edit','Editar')}</Button>
  {shown&&<p>{item.answer||t('Add an answer first.','Añade una respuesta.')}</p>}
  {shown&&review&&item.answer&&<Row>{grades.map((title,grade)=>
   <Button key={title} onClick={()=>changePage<'deck'>(p,page=>schedule(page.items.find(i=>i.id===item.id)!,grade))}>{title}</Button>)}</Row>}
 </>
}
export function Deck({page:p}:{page:DeckPage}){
 const [turn,again]=useReducer((n:number)=>n+1,0),[picked,setPicked]=useState<{page:DeckPage;item:StudyCard;turn:number}|null>(null)
 const now=Date.now(),due=p.items.filter(i=>i.due<=now).sort((a,b)=>a.due-b.due)
 // A chosen card stays open until the deck changes.
 const chosen=picked?.page===p?picked:null,item=chosen?.item||due[0]
 return <>
  <h3>{due.length+' '+t('due now','pendientes')+' / '+p.items.length}</h3>
  <div className="quiz">
   {item?<Question key={item.id+item.due+(chosen?.turn||'')} page={p} item={item} review={item.due<=now}/>:<>
    <p>{p.items.length?t('All caught up.','Todo al día.'):t('Add your first question.','Añade tu primera pregunta.')}</p>
    <Button onClick={again}>{t('Check again','Comprobar de nuevo')}</Button>
   </>}
  </div>
  {p.items.map(i=><Row key={i.id} className="item">
   <Button onClick={()=>{again();setPicked({page:p,item:i,turn:turn+1})}}>{i.text}</Button>
   <small>{i.due>now?new Date(i.due).toLocaleString(locale()):t('Ready','Lista')}</small>
   <Button onClick={()=>edit(p,i)}>{t('Edit','Editar')}</Button>
  </Row>)}
 </>
}
