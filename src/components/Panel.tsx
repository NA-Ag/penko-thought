import {memo,useEffect,useMemo,useRef,useState,type ReactNode} from 'react'
import {habits,journal,nearbyGraph,newPage,pageDetails,planner,tags,templates} from '../commands'
import {selectedText} from '../editor'
import {paths} from '../icons'
import {t} from '../language'
import {kinds,notebookTasks,searchText,type Item,type Kind,type Notebook,type Page} from '../model'
import {linked,lookup,names,symbols,tagsOf} from '../notebook'
import {changePage,set,show,showPanel,visit,type Side} from '../store'
import {Excerpt} from './dialogs/Items'
import {LinkPage,Reference} from './dialogs/Pages'
import {Button,Field,Icon,Row,Select} from './ui'

interface PanelProps{book:Notebook;page:Page}
function PageLink({page:q,current,text,children}:{page:Page;current:boolean;text?:string;children?:ReactNode}){
 return <Button className={'pageBtn'+(current?' active':'')} aria-current={current?'page':undefined} onClick={()=>visit(q.id)}>{text||symbols[q.kind]+'   '+q.title}{children}</Button>
}
function QuickLinks(){
 const links:[string,string,()=>void][]=[
  [t('Today','Hoy'),paths.home,journal],
  [t('Planner','Agenda'),'M4 5H20V21H4Z M4 10H20 M8 3V7 M16 3V7 M8 14H10 M14 14H16 M8 17H10',planner],
  [t('Habits','Hábitos'),'M3 13L9 19L21 5',habits],
  [t('Tags','Etiquetas'),'M3 5V13L12 22L22 12L13 3H3Z M8 8H9',tags],
  [t('Page templates','Plantillas de página'),paths.templates,templates]
 ]
 return <div className="quickLinks">{links.map(([label,path,run])=><Button key={label} onClick={run}><Icon path={path}/>{label}</Button>)}</div>
}
function Pages({book,page}:PanelProps){
 const sections=[...new Set(book.pages.map(q=>q.section))]
 return <>
  <Button className="primary full" onClick={newPage}>{t('+ New page','+ Nueva página')}</Button>
  <QuickLinks/>
  {sections.map(name=><section key={name}>
   <h4>{name||t('Unfiled','Sin sección')}</h4>
   {book.pages.filter(q=>q.section===name).map(q=><PageLink key={q.id} page={q} current={q===page}/>)}
  </section>)}
  <hr/>
  <Button onClick={pageDetails}>{t('Page details','Detalles de página')}</Button>
 </>
}
type Scope=''|'files'|'todo'|'date'|'art'
function Search({book,page}:PanelProps){
 const [text,setText]=useState(''),[kind,setKind]=useState<Kind|''>(''),[scope,setScope]=useState<Scope>(''),box=useRef<HTMLDivElement>(null)
 useEffect(()=>{box.current?.querySelector('input')?.focus()},[])
 const indexed=useMemo(()=>{
  const open=new Set(notebookTasks(book.pages).filter(q=>!q.done).map(q=>q.p))
  return book.pages.map(q=>({q,text:searchText(q),tags:tagsOf(q),todo:open.has(q)}))
 },[book])
 const words=text.toLowerCase().trim().split(/\s+/)
 const found=indexed.filter(({q,text,tags,todo})=>{
  const contains:Record<Scope,boolean>={'':true,files:!!q.files?.length,todo,date:!!q.day,art:!!q.art?.length||q.items.some((i:Item)=>i.image)}
  return (!kind||q.kind===kind)&&contains[scope]&&words.every(w=>text.includes(w)||w.startsWith('#')&&w.length>1&&tags.some(tag=>tag===w.slice(1)||tag.startsWith(w.slice(1)+'/')))
 })
 function sample(q:Page){
  const line=words[0]&&[...(q.files||[]).map(f=>f.name),...q.body.split('\n'),...q.items.map(i=>i.text)].find(s=>s.toLowerCase().includes(words[0]))
  if(!line)return null
  const start=Math.max(0,line.toLowerCase().indexOf(words[0])-22)
  return <small className="matchPreview">{(start?'…':'')+line.slice(start,start+88)}</small>
 }
 return <>
  <div className="contents" ref={box}><Field type="search" label={t('Search notebook','Buscar en el cuaderno')} value={text} onChange={setText}/></div>
  <Select<Kind|''> label={t('Page type','Tipo de página')} options={[['',t('All pages','Todas las páginas')],...kinds.map(k=>[k,names()[k]] as const)]} value={kind} onChange={setKind}/>
  <Select<Scope> label={t('Contains','Contiene')} options={[['',t('Anything','Cualquier contenido')],['files',t('Attachments','Adjuntos')],['todo',t('Open tasks','Tareas abiertas')],['date',t('Journal entry','Entrada de diario')],['art',t('Artwork','Imagen')]]} value={scope} onChange={setScope}/>
  <div>
   {found.map(({q})=><PageLink key={q.id} page={q} current={q===page}>{sample(q)}</PageLink>)}
   {!found.length&&<p>{t('No results','Sin resultados')}</p>}
  </div>
 </>
}
function Links({book,page}:PanelProps){
 const headings=page.kind==='note'?page.body.split('\n').flatMap((s,i)=>{const m=/^(#{1,6}) (.+)/.exec(s);return m?[{i,depth:m[1].length,text:m[2].replace(/[*_=~+\x60]{1,2}/g,'')}]:[]}):[]
 return <>
  {!!headings.length&&<><h4>{t('On this page','En esta página')}</h4>
   {headings.map(h=><Button key={h.i} className="pageBtn" style={{paddingLeft:h.depth*12}} onClick={()=>set({noteMode:'read',spotlight:String(h.i)})}>{h.text}</Button>)}</>}
  <Button className="primary" onClick={()=>show(<LinkPage page={page}/>)}>{t('Link a page','Enlazar página')}</Button>
  <h4>{t('Outgoing','Salientes')}</h4>
  {linked(book,page).map(id=><Row key={id}>
   <PageLink page={lookup(book,id)!} current={false}/>
   {page.links.includes(id)&&<Button aria-label={t('Unlink','Desenlazar')} onClick={()=>changePage(page,p=>{p.links=p.links.filter(i=>i!==id)})}>×</Button>}
  </Row>)}
  <h4>{t('Backlinks','Enlaces entrantes')}</h4>
  {book.pages.filter(q=>linked(book,q).includes(page.id)).map(q=><PageLink key={q.id} page={q} current={q===page}/>)}
  <Button onClick={nearbyGraph}>{t('Knowledge graph','Grafo de conocimiento')}</Button>
 </>
}
const ExcerptButton=({page}:{page:Page})=>page.kind==='note'&&<Button onClick={()=>show(<Excerpt page={page} selected={selectedText()}/>)}>{t('Send excerpt','Enviar extracto')}</Button>
function Sources({page}:PanelProps){
 return <>
  <Button onClick={()=>show(<Reference page={page} index={-1}/>)}>{t('+ Reference','+ Referencia')}</Button>
  {page.sources.map((s,i)=><Button key={i} className="pageBtn" onClick={()=>show(<Reference page={page} index={i}/>)}>{(i+1)+'. '+s}</Button>)}
  <ExcerptButton page={page}/>
 </>
}
function Study({book,page}:PanelProps){
 const counts=new Map<Page,number>()
 for(const q of notebookTasks(book.pages))if(!q.done)counts.set(q.p,(counts.get(q.p)||0)+1)
 return <>
  <Button className="primary full" onClick={planner}>{t('Planner','Agenda')}</Button>
  <h4>{t('Due now','Pendientes')}</h4>
  {book.pages.map(q=>q.kind==='deck'&&<PageLink key={q.id} page={q} current={q===page} text={q.title+' · '+q.items.filter(i=>i.due<=Date.now()).length}/>)}
  <h4>{t('Open tasks','Tareas abiertas')}</h4>
  {[...counts].map(([q,n])=><PageLink key={q.id} page={q} current={q===page} text={q.title+' · '+n}/>)}
  <ExcerptButton page={page}/>
 </>
}
const sides={pages:Pages,search:Search,links:Links,sources:Sources,study:Study}
export const sideNames=():Record<Side,string>=>({pages:t('Pages','Páginas'),search:t('Search','Buscar'),links:t('Links','Enlaces'),sources:t('Sources','Fuentes'),study:t('Study','Estudio')})
/** Contents of the right panel. Memoised so typing in a page does not wait for it. */
export const Panel=memo(function Panel({book,current,side}:{book:Notebook;current:string;side:Side;language:boolean}){
 const page=lookup(book,current)
 if(!page)return null
 const Side=sides[side]
 return <>
  <Row className="panelHead"><h3>{sideNames()[side]}</h3><Button aria-label={t('Close panel','Cerrar panel')} onClick={()=>showPanel(side)}>×</Button></Row>
  <Side key={side+current} book={book} page={page}/>
 </>
})
