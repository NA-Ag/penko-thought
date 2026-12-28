import {memo,useCallback,useEffect,useLayoutEffect,useMemo,useReducer,useRef,useState,type PointerEvent,type RefObject} from 'react'
import {openArtwork} from '../actions'
import {bounds,connector,desk,guidePoints,members,viewOf,visibleBoard} from '../board'
import {t} from '../language'
import type {BoardPage,Card,Stroke} from '../model'
import {lookup} from '../notebook'
import {changePage,set,show,useStore,visit} from '../store'
import {CardEditor} from './dialogs/Boards'
import {Button,Row} from './ui'

interface CardActions{edit:(item:Card)=>void;open:(item:Card)=>void;picture:(item:Card)=>void;fold:(item:Card)=>void;press:(e:PointerEvent,item:Card)=>void;zoomTo:(item:Card)=>void;canZoom:(e:PointerEvent)=>boolean}
interface CardProps{item:Card;x:number;y:number;linkTitle:string;branch:boolean;chosen:boolean;spotlight:boolean;actions:RefObject<CardActions>;language:string}
const BoardCard=memo(function BoardCard({item,x,y,linkTitle,branch,chosen,spotlight,actions}:CardProps){
 const tap=useRef<{id:number;x:number;y:number}|null>(null),act=()=>actions.current!
 // Buttons on a small zoomed-out card are hard to hit by touch, so a tap brings the card closer first.
 function touch(e:PointerEvent){
  if(!act().canZoom(e))return
  e.stopPropagation()
  e.currentTarget.setPointerCapture(e.pointerId)
  tap.current={id:e.pointerId,x:e.clientX,y:e.clientY}
 }
 function lift(e:PointerEvent){
  const from=tap.current
  if(from?.id!==e.pointerId)return
  tap.current=null
  if(Math.hypot(e.clientX-from.x,e.clientY-from.y)<=12)act().zoomTo(item)
 }
 const fold=item.folded?t('Expand branch','Expandir rama'):t('Collapse branch','Contraer rama')
 const title=!item.target?t('Edit','Editar'):'↗ '+(item.text===linkTitle?t('Open page','Abrir página'):linkTitle)
 return <div className={'card c'+item.color+(item.cluster?' grouped':'')+(chosen?' chosen':'')+(spotlight?' spotlight':'')} style={{left:x,top:y}}
  onPointerDownCapture={touch} onPointerUp={lift} onPointerCancel={()=>{tap.current=null}} onPointerDown={e=>act().press(e,item)} onDoubleClick={()=>act().edit(item)}>
  <Row>
   <Button className="card-title" onClick={()=>act().open(item)}>{(item.fixed?'⚿ ':'')+(item.pin?'★ ':'')+(item.cluster?'▧ ':'')+title}</Button>
   {branch&&<Button className="fold" aria-label={fold} title={fold} onClick={()=>act().fold(item)}>{item.folded?'⊕':'⊖'}</Button>}
   <Button aria-label={t('Edit card','Editar tarjeta')} onClick={()=>act().edit(item)}>⋯</Button>
  </Row>
  {item.image?<img src={item.image} alt={item.text} draggable={false} onDoubleClick={e=>{e.stopPropagation();act().picture(item)}}/>:<div className="card-text">{item.text}</div>}
 </div>
})
const inkLine=(s:Stroke)=>({points:s.points.join(' '),opacity:s.marker?.32:1,fill:'none',stroke:s.color,strokeWidth:s.width,strokeLinecap:'round',strokeLinejoin:'round'} as const)
const InkLine=memo(({stroke,index,erase}:{stroke:Stroke;index:number;erase:(e:PointerEvent,index:number)=>void})=><polyline {...inkLine(stroke)} onPointerDown={e=>erase(e,index)}/>)

type Gesture={pointer:number}&({kind:'pan';x:number;y:number;left:number;top:number}|{kind:'cards';x:number;y:number;ids:Set<string>}|{kind:'ink';stroke:Stroke})
interface Shift{ids:Set<string>;x:number;y:number}

export function Board({page:p}:{page:BoardPage}){
 const {book,boardMode,pending,spotlight,pen}=useStore()
 const [,paint]=useReducer((n:number)=>n+1,0),[shift,setShift]=useState<Shift|null>(null),[ink,setInk]=useState<Stroke|null>(null)
 const gesture=useRef<Gesture|null>(null),shifted=useRef<Shift|null>(null),v=viewOf(p)
 const visible=useMemo(()=>visibleBoard(p),[p]),parents=useMemo(()=>new Set(p.edges.map(e=>e[0])),[p])

 function fit(){
  const area=desk.current!,box=bounds({...p,items:visible.items})||{left:0,top:0,right:0,bottom:0}
  v.fit=true;v.ready=true
  v.z=Math.max(.01,Math.min(1,(area.clientWidth-44)/(box.right-box.left||1),(area.clientHeight-116)/(box.bottom-box.top||1)))
  v.x=-(box.left+box.right)/2*v.z;v.y=-(box.top+box.bottom)/2*v.z
  paint()
 }
 function zoom(amount:number,x=0,y=0){
  const z=Math.max(.01,Math.min(5,v.z*amount))
  v.fit=false;v.x=x-(x-v.x)*z/v.z;v.y=y-(y-v.y)*z/v.z;v.z=z
  paint()
 }
 /** Pointer position measured from the middle of the board area. */
 function local(e:{clientX:number;clientY:number}){
  const r=desk.current!.getBoundingClientRect()
  return [e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2]
 }
 const latest=useRef({fit,zoom,local});latest.current={fit,zoom,local}
 useLayoutEffect(()=>{if(!v.ready||v.fit)latest.current.fit()},[p,v,boardMode])
 useEffect(()=>{
  const area=desk.current!
  const wheel=(e:WheelEvent)=>{e.preventDefault();const [x,y]=latest.current.local(e);latest.current.zoom(e.deltaY<0?1.12:1/1.12,x,y)}
  area.addEventListener('wheel',wheel,{passive:false})
  const observer=new ResizeObserver(()=>{if(v.fit)latest.current.fit()})
  observer.observe(area)
  return()=>{area.removeEventListener('wheel',wheel);observer.disconnect()}
 },[v])

 const actions=useRef<CardActions|null>(null) as RefObject<CardActions>
 actions.current={
  edit:item=>show(<CardEditor page={p} item={item}/>),
  open:item=>item.target?visit(item.target):show(<CardEditor page={p} item={item}/>),
  picture:item=>openArtwork(p,p.items.indexOf(item)),
  fold:item=>changePage<'board'>(p,page=>{const i=page.items.find(q=>q.id===item.id)!;i.folded=!i.folded},{pending:null}),
  canZoom:e=>e.pointerType==='touch'&&boardMode==='move'&&v.z<.8&&!gesture.current,
  zoomTo(item){
   v.fit=false;v.z=Math.min(1.45,(desk.current!.clientWidth-32)/208)
   v.x=-(item.x+104)*v.z;v.y=-(item.y+62)*v.z
   paint()
  },
  press(e,item){
   if((e.target as Element).closest('button')||gesture.current)return
   e.stopPropagation()
   if(boardMode==='link'){
    if(!pending)return set({pending:item.id})
    const from=p.items.find(i=>i.id===pending)
    if(!from||from===item||p.edges.length>=2000||p.edges.some(pair=>pair.includes(from.id)&&pair.includes(item.id)))return set({pending:null})
    changePage<'board'>(p,page=>{page.items.find(i=>i.id===from.id)!.folded=false;page.edges.push([from.id,item.id])},{pending:null})
   }else if(boardMode==='move'){
    const group=members(p,item)
    if(group.some(i=>i.fixed))return
    gesture.current={kind:'cards',pointer:e.pointerId,x:e.clientX,y:e.clientY,ids:new Set(group.map(i=>i.id))}
   }
  }
 }
 function start(e:PointerEvent<HTMLDivElement>){
  if(gesture.current||(e.target as Element).closest('.card'))return
  e.currentTarget.setPointerCapture(e.pointerId)
  if(boardMode==='pen'&&(!pen.stylusOnly||e.pointerType==='pen')&&p.ink.length<2000){
   const [x,y]=local(e),u=(x-v.x)/v.z,w=(y-v.y)/v.z
   const stroke={points:[u,w,u+.01,w+.01],color:pen.color,marker:pen.marker,width:pen.marker?pen.width*3:pen.width}
   gesture.current={kind:'ink',pointer:e.pointerId,stroke};setInk(stroke)
  }else gesture.current={kind:'pan',pointer:e.pointerId,x:e.clientX,y:e.clientY,left:v.x,top:v.y}
 }
 function move(e:PointerEvent<HTMLDivElement>){
  const g=gesture.current
  if(g?.pointer!==e.pointerId)return
  if(g.kind==='cards'&&!shifted.current){
   // Capturing earlier would send a double click to the board instead of the card.
   if(Math.hypot(e.clientX-g.x,e.clientY-g.y)<3)return
   e.currentTarget.setPointerCapture(e.pointerId)
  }
  v.fit=false
  if(g.kind==='pan'){v.x=g.left+e.clientX-g.x;v.y=g.top+e.clientY-g.y;return paint()}
  if(g.kind==='cards')return setShift(shifted.current={ids:g.ids,x:(e.clientX-g.x)/v.z,y:(e.clientY-g.y)/v.z})
  const {points}=g.stroke
  if(points.length>=20000)return
  const [x,y]=local(e),u=(x-v.x)/v.z,w=(y-v.y)/v.z,mix=pen.smooth?.7:1
  if(pen.tip!=='free')g.stroke.points=guidePoints(pen.tip,points[0],points[1],u,w,e.shiftKey)
  else points.push(points.at(-2)!*(1-mix)+u*mix,points.at(-1)!*(1-mix)+w*mix)
  setInk({...g.stroke})
 }
 /** Saves the move or stroke as one undo step. */
 function finish(e:PointerEvent){
  const g=gesture.current,moved=shifted.current
  if(g?.pointer!==e.pointerId)return
  gesture.current=shifted.current=null
  if(g.kind==='ink')changePage(p,page=>{page.ink.push(g.stroke)})
  if(g.kind==='cards'&&moved)changePage<'board'>(p,page=>{for(const i of page.items)if(moved.ids.has(i.id)){i.x+=moved.x;i.y+=moved.y}})
  setInk(null);setShift(null)
 }
 const erasing=useRef(boardMode);erasing.current=boardMode
 const erase=useCallback((e:PointerEvent,index:number)=>{
  if(erasing.current!=='erase')return
  e.stopPropagation();changePage(p,page=>{page.ink.splice(index,1)})
 },[p])

 const place=(i:Card)=>shift?.ids.has(i.id)?{x:i.x+shift.x,y:i.y+shift.y}:{x:i.x,y:i.y}
 const spots=new Map(visible.items.map(i=>[i.id,place(i)])),size=Math.max(8,22*v.z)+'px'
 const language=t('en','es')
 return <>
  <div id="desk" ref={desk} data-mode={boardMode} data-paper={p.paper||'dots'} style={{backgroundPosition:v.x+'px '+v.y+'px',backgroundSize:size+' '+size}}
   onPointerDown={start} onPointerMove={move} onPointerUp={finish} onLostPointerCapture={finish}>
   <div id="world" style={{transform:'translate('+v.x+'px,'+v.y+'px) scale('+v.z+')'}}>
    <svg width={1} height={1} overflow="visible">
     <g>{visible.edges.map(([a,b])=><path key={a+b} d={connector(spots.get(a)!,spots.get(b)!)} fill="none" stroke="var(--muted)" strokeWidth={2}/>)}</g>
     <g>{p.ink.map((stroke,i)=><InkLine key={i} stroke={stroke} index={i} erase={erase}/>)}{ink&&<polyline {...inkLine(ink)}/>}</g>
    </svg>
    {visible.items.map(item=><BoardCard key={item.id} item={item} {...spots.get(item.id)!} linkTitle={lookup(book,item.target)?.title||''} branch={parents.has(item.id)}
     chosen={pending===item.id} spotlight={spotlight===item.id} actions={actions} language={language}/>)}
   </div>
  </div>
  <Row className="zoomBar">
   <small className="zoomHint" hidden={v.z>=.8||boardMode!=='move'||!visible.items.length}>{t('Tap a card to zoom','Toca una tarjeta para ampliar')}</small>
   <Button aria-label={t('Zoom out','Alejar')} onClick={()=>zoom(.8)}>−</Button>
   <Button onClick={()=>{Object.assign(v,{fit:false,x:0,y:0,z:1});paint()}}>{Math.round(v.z*100)+'%'}</Button>
   <Button aria-label={t('Zoom in','Acercar')} onClick={()=>zoom(1.25)}>+</Button>
   <Button onClick={fit}>{t('Fit','Ajustar')}</Button>
  </Row>
 </>
}
