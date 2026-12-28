import {useEffect,useState} from 'react'
import {desk,freeSpot,members,newCard,viewOf,views,visibleBoard} from '../../board'
import {spanish,t} from '../../language'
import {uid,type BoardPage,type Card,type Paper} from '../../model'
import {lookup,pinned} from '../../notebook'
import {changePage,close,fail,getState,revealCard,set,show,useStore} from '../../store'
import {Area,Button,Cancel,Check,Field,Option,Row,Select,Sheet} from '../ui'

export function CardEditor({page:p,item}:{page:BoardPage;item?:Card}){
 const {book}=useStore()
 const [text,setText]=useState(item?.text||''),[target,setTarget]=useState(item?.target||''),[color,setColor]=useState(String(item?.color??p.items.length%6))
 const colors=spanish()?['Miel','Menta','Cielo','Lila','Coral','Papel']:['Honey','Mint','Sky','Lilac','Coral','Paper']
 function apply(){
  if(!item&&p.items.length>=2000)return fail()
  changePage<'board'>(p,page=>{
   let i=page.items.find(q=>q.id===item?.id)
   if(!i){
    const v=viewOf(p)
    i=newCard(page,'')
    ;[i.x,i.y]=freeSpot(page,Math.round(-v.x/v.z-104),Math.round(-v.y/v.z-62))
    v.fit=false;v.x=-(i.x+104)*v.z;v.y=-(i.y+62)*v.z
    page.items.push(i)
   }
   Object.assign(i,{text:text||lookup(book,target)?.title||'…',target,color:+color})
  },{boardMode:'move'})
 }
 return <Sheet title={t('Board card','Tarjeta del tablero')}>
  <Area label={t('Text','Texto')} value={text} onChange={setText}/>
  <Select label={t('Linked page','Página enlazada')} options={[['','—'],...book.pages.filter(q=>q.id!==p.id).map(q=>[q.id,q.title] as const)]} value={target} onChange={setTarget}/>
  <Select label={t('Colour','Color')} options={colors.map((name,i)=>[String(i),name] as const)} value={color} onChange={setColor}/>
  <Option primary onClick={apply}>{t('Apply','Aplicar')}</Option>
  {item&&<>
   <Option onClick={()=>show(<Organize page={p} ids={members(p,item).map(i=>i.id)}/>)}>{t('Organize cards','Organizar tarjetas')}</Option>
   <Option onClick={()=>show(<NewBranch page={p} item={item}/>)}>{t('New branch','Nueva rama')}</Option>
   <Option onClick={()=>changePage<'board'>(p,page=>{page.edges=page.edges.filter(e=>!e.includes(item.id))})}>{t('Disconnect','Desconectar')}</Option>
   <Option onClick={()=>changePage<'board'>(p,page=>{page.items=page.items.filter(i=>i.id!==item.id);page.edges=page.edges.filter(e=>!e.includes(item.id))})}>{t('Delete card','Eliminar tarjeta')}</Option>
  </>}
  <Cancel/>
 </Sheet>
}
function NewBranch({page:p,item}:{page:BoardPage;item:Card}){
 const [text,setText]=useState('')
 function add(){
  if(!text.trim()||p.edges.length>=2000||p.items.length>=2000)return
  changePage<'board'>(p,page=>{
   const [x,y]=freeSpot(page,item.x+260,item.y),child={id:uid(),x,y,text,color:(item.color+1)%6}
   page.items.find(i=>i.id===item.id)!.folded=false
   page.items.push(child);page.edges.push([item.id,child.id]);views.delete(p.id)
  })
 }
 return <Sheet title={t('New branch','Nueva rama')}>
  <Area label={t('Text','Texto')} value={text} onChange={setText}/>
  <Option primary onClick={add}>{t('Add branch','Añadir rama')}</Option>
  <Cancel/>
 </Sheet>
}
function Organize({page:p,ids}:{page:BoardPage;ids:string[]}){
 const items=ids.map(id=>p.items.find(i=>i.id===id)!)
 const groups=new Set(items.flatMap(i=>i.cluster?[i.cluster]:[]))
 const affected=new Set(p.items.filter(i=>i.cluster&&groups.has(i.cluster)||ids.includes(i.id)).map(i=>i.id))
 const fixed=p.items.some(i=>affected.has(i.id)&&i.fixed)
 function arrange(mode:'group'|'stack'|'release'){
  views.delete(p.id)
  changePage<'board'>(p,page=>{
   for(const i of page.items)if(affected.has(i.id)){
    if(i.offset){i.x+=i.offset[0];i.y+=i.offset[1];delete i.offset}
    delete i.cluster
   }
   if(mode==='release')return
   const cluster=uid(),chosen=ids.map(id=>page.items.find(i=>i.id===id)!),{x,y}=chosen[0]
   chosen.forEach((i,n)=>{
    i.cluster=cluster
    if(mode==='stack'){
     const a=x+Math.floor(n/10)*234,b=y+n%10*37
     i.offset=[i.x-a,i.y-b];i.x=a;i.y=b
    }
   })
  },{boardMode:'move'})
 }
 return <Sheet title={t('Organize cards','Organizar tarjetas')}>
  <p>{items.length+' · '+t('Selecting part of a group will separate it.','Seleccionar parte de un grupo lo separará.')}</p>
  {fixed?<p>{t('Unlock positions before regrouping.','Desbloquea las posiciones antes de reagrupar.')}</p>:<>
   {items.length>1&&<>
    <Option primary onClick={()=>arrange('group')}>{t('Group','Agrupar')}</Option>
    <Option onClick={()=>arrange('stack')}>{t('Stack','Apilar')}</Option>
   </>}
   {!!groups.size&&<Option onClick={()=>arrange('release')}>{t('Ungroup and spread','Desagrupar y desplegar')}</Option>}
  </>}
  <Option onClick={()=>changePage<'board'>(p,page=>{for(const i of page.items)if(affected.has(i.id))i.fixed=!fixed})}>{fixed?t('Unlock position','Desbloquear posición'):t('Lock position','Bloquear posición')}</Option>
  <Cancel/>
 </Sheet>
}
type Scope='all'|'here'|'pins'
export function Overview({page}:{page:BoardPage}){
 const {book}=useStore(),p=lookup(book,page.id) as BoardPage
 const [search,setSearch]=useState(''),[scope,setScope]=useState<Scope>('all'),[chosen,setChosen]=useState<string[]>([])
 const v=viewOf(p),visible=new Set(visibleBoard(p).items.map(i=>i.id)),pins=pinned(p)
 const onScreen=(i:Card)=>visible.has(i.id)&&!!desk.current&&Math.abs(v.x+(i.x+104)*v.z)<=desk.current.clientWidth/2+104*v.z&&Math.abs(v.y+(i.y+62)*v.z)<=desk.current.clientHeight/2+62*v.z
 const rows=[...pins,...p.items.filter(i=>!i.pin)].map(i=>({i,title:i.text+' '+(lookup(book,i.target)?.title||'')}))
  .filter(({i,title})=>(scope!=='pins'||i.pin)&&(scope!=='here'||onScreen(i))&&title.toLowerCase().includes(search.toLowerCase()))
 function swap(a:Card,b:Card){
  changePage<'board'>(p,q=>{for(const i of q.items){if(i.id===a.id)i.pin=b.pin;else if(i.id===b.id)i.pin=a.pin}})
 }
 const toggle=(card:Card)=>changePage<'board'>(p,q=>{
  const i=q.items.find(x=>x.id===card.id)!
  if(i.pin)delete i.pin
  else i.pin=(pins.at(-1)?.pin||0)+1
 })
 return <Sheet title={t('Board overview','Resumen del tablero')}>
  <Field type="search" label={t('Find card','Buscar tarjeta')} value={search} onChange={setSearch}/>
  <Select<Scope> label={t('Area','Área')} options={[['all',t('Whole board','Todo el tablero')],['here',t('On screen','En pantalla')],['pins',t('Pinned route','Ruta fijada')]]} value={scope} onChange={setScope}/>
  <div className="route">
   {rows.map(({i,title})=>{
    const n=pins.indexOf(i)
    return <Row key={i.id}>
     <input type="checkbox" aria-label={t('Select ','Seleccionar ')+title} checked={chosen.includes(i.id)} onChange={e=>setChosen(e.target.checked?[...chosen,i.id]:chosen.filter(id=>id!==i.id))}/>
     <Button className="pageBtn" title={Math.round(i.x)+', '+Math.round(i.y)} onClick={()=>revealCard(p,i.id,!visible.has(i.id))}>{(i.fixed?'⚿ ':'')+title.slice(0,65)}</Button>
     {n>0&&<Button aria-label={t('Earlier','Antes')} onClick={()=>swap(i,pins[n-1])}>↑</Button>}
     {n>=0&&n<pins.length-1&&<Button aria-label={t('Later','Después')} onClick={()=>swap(i,pins[n+1])}>↓</Button>}
     <Button aria-label={i.pin?t('Unpin','Desfijar'):t('Pin','Fijar')} onClick={()=>toggle(i)}>{i.pin?'★':'☆'}</Button>
    </Row>
   })}
   {!rows.length&&<p>{t('No results','Sin resultados')}</p>}
  </div>
  <Button disabled={!chosen.length} onClick={()=>show(<Organize page={p} ids={chosen}/>)}>{t('Organize selected','Organizar selección')}</Button>
  <Cancel/>
 </Sheet>
}
/** Shows one card at a time, in the pinned order when there is one. */
export function Presentation({page:p}:{page:BoardPage}){
 const cards=visibleBoard(p).items,route=pinned(p).filter(i=>cards.includes(i)),slides=route.length?route:cards
 const [n,setN]=useState(0),item=slides[n],last=slides.length-1
 useEffect(()=>{
  function key(e:KeyboardEvent){
   const to:Record<string,(n:number)=>number>={ArrowLeft:n=>Math.max(0,n-1),ArrowRight:n=>Math.min(last,n+1),Home:()=>0,End:()=>last}
   if(!to[e.key])return
   e.preventDefault();setN(to[e.key])
  }
  window.addEventListener('keydown',key)
  return()=>window.removeEventListener('keydown',key)
 },[last])
 return <Sheet title={p.title}>
  <div key={n} className={'slide c'+item.color}>
   {item.image&&<img src={item.image} alt={item.text}/>}
   <div>{item.text}</div>
  </div>
  <Row>
   <Button disabled={!n} onClick={()=>setN(n-1)}>{t('Previous','Anterior')}</Button>
   <strong>{(route.length?'★ ':'')+(n+1)+' / '+slides.length}</strong>
   <Button disabled={n===last} onClick={()=>setN(n+1)}>{t('Next','Siguiente')}</Button>
   <Button onClick={close}>{t('Exit','Salir')}</Button>
  </Row>
 </Sheet>
}
export function PaperSetup({page:p}:{page:BoardPage}){
 const [paper,setPaper]=useState<Paper>(p.paper||'dots'),[stylusOnly,setStylusOnly]=useState(getState().pen.stylusOnly)
 function apply(){
  changePage(p,page=>{page.paper=paper})
  set({pen:{...getState().pen,stylusOnly}})
 }
 return <Sheet title={t('Paper and pen','Papel y pluma')}>
  <Select<Paper> label={t('Paper','Papel')} options={[['dots',t('Dots','Puntos')],['lined',t('Ruled','Rayado')],['grid',t('Squares','Cuadrícula')],['plain',t('Plain','Liso')]]} value={paper} onChange={setPaper}/>
  <Check label={t('Draw with stylus only','Dibujar solo con lápiz óptico')} checked={stylusOnly} onChange={setStylusOnly}/>
  <small>{t('When enabled, touch and mouse pan the board. The paper pattern is a drawing guide.','Al activar esta opción, el dedo y el ratón desplazan el tablero. La pauta del papel es una guía de dibujo.')}</small>
  <Option primary onClick={apply}>{t('Apply','Aplicar')}</Option>
  <Cancel/>
 </Sheet>
}
