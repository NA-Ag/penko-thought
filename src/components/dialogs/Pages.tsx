import {Fragment,useState} from 'react'
import {newPageFrom,openJournal} from '../../actions'
import {templateBoard,templates} from '../../board'
import {t} from '../../language'
import {blankPage,kinds,removePage,type BoardPage,type Kind,type Page} from '../../model'
import {linked,localDate,lookup,names,renameLinks,symbols,tagsOf} from '../../notebook'
import {addPage,change,changePage,close,currentPage,show,useStore,visit} from '../../store'
import {editor} from '../../editor'
import {Area,Button,Cancel,Check,Field,Option,Row,Select,Sheet} from '../ui'

export function NewPage(){
 const section0=currentPage().section
 const [kind,setKind]=useState<Kind>('note'),[layout,setLayout]=useState(''),[title,setTitle]=useState(''),[section,setSection]=useState(section0)
 function create(){
  const name=title.trim(),place=section.trim()
  addPage(kind==='board'&&layout?templateBoard(+layout,name,place):blankPage(kind,name||names()[kind],place))
 }
 return <Sheet title={t('New page','Nueva página')}>
  <Select label={t('Page type','Tipo de página')} options={kinds.map(k=>[k,names()[k]] as const)} value={kind} onChange={setKind}/>
  {kind==='board'&&<Select label={t('Board template','Plantilla de tablero')} options={[['',t('Blank','En blanco')],...templates().map(({name},i)=>[String(i),name] as const)]} value={layout} onChange={setLayout}/>}
  <Field label={t('Page title','Título de página')} value={title} onChange={setTitle}/>
  <Field label={t('Section','Sección')} maxLength={80} value={section} onChange={setSection}/>
  <Option primary onClick={create}>{t('Create page','Crear página')}</Option>
  <Cancel/>
 </Sheet>
}
export function PageDetails({page:p}:{page:Page}){
 const {book}=useStore()
 const [title,setTitle]=useState(p.title),[section,setSection]=useState(p.section)
 const [tags,setTags]=useState((p.tags||[]).join(',')),[template,setTemplate]=useState(!!p.template)
 function apply(){
  change(draft=>{
   const q=lookup(draft,p.id)!,next=title.trim()||p.title
   if(next!==p.title&&draft.pages.filter(x=>x.title===p.title).length===1){
    for(const x of draft.pages)x.body=renameLinks(x.body,p.title,next)
   }
   q.template=template
   q.tags=[...new Set(tags.split(/, */).map(s=>s.trim().replace(/^#/,'')).filter(Boolean))]
   q.title=next;q.section=section.trim()
  })
 }
 return <Sheet title={t('Page details','Detalles de página')}>
  <Field label={t('Page title','Título de página')} value={title} onChange={setTitle}/>
  <Field label={t('Section','Sección')} maxLength={80} value={section} onChange={setSection}/>
  <Field label={t('Tags · comma separated','Etiquetas · separadas por comas')} maxLength={4000} value={tags} onChange={setTags}/>
  <Check label={t('Use as template','Usar como plantilla')} checked={template} onChange={setTemplate}/>
  <Option primary onClick={apply}>{t('Apply','Aplicar')}</Option>
  <Option onClick={()=>newPageFrom(p)}>{t('Duplicate page','Duplicar página')}</Option>
  {book.pages.length>1&&<Option onClick={()=>show(<DeletePage page={p}/>)}>{t('Delete page','Eliminar página')}</Option>}
  <Cancel/>
 </Sheet>
}
const DeletePage=({page}:{page:Page})=><Sheet title={t('Delete page and incoming links?','¿Eliminar la página y sus enlaces entrantes?')}>
 <Cancel/>
 <Option onClick={()=>change(draft=>{removePage(draft,page.id);return {current:draft.pages[0].id,pending:null}})}>{t('Delete','Eliminar')}</Option>
</Sheet>

export function LinkPage({page:p}:{page:Page}){
 const {book}=useStore()
 return <Sheet title={t('Link a page','Enlazar página')}>
  {book.pages.filter(q=>q.id!==p.id&&!p.links.includes(q.id)).map(q=>
   <Option key={q.id} onClick={()=>changePage(p,page=>{page.links.push(q.id)})}>{q.title}</Option>)}
  <Cancel/>
 </Sheet>
}
/** Puts a [[title]] link where the cursor was when the dialog opened. */
export function InsertLink({page:p,from,to}:{page:Page;from:number;to:number}){
 const {book}=useStore()
 function insert(q:Page){
  const body=p.body.slice(0,from)+'[['+q.title+']]'+p.body.slice(to)
  if(body.length<=1000000)changePage(p,page=>{page.body=body;if(!page.links.includes(q.id))page.links.push(q.id)})
 }
 return <Sheet title={t('Insert page link','Insertar enlace a página')}>
  {book.pages.filter(q=>q.id!==p.id).map(q=><Option key={q.id} onClick={()=>insert(q)}>{q.title}</Option>)}
  <Cancel/>
 </Sheet>
}
export function Reference({page:p,index}:{page:Page;index:number}){
 const [text,setText]=useState(p.sources[index]||'')
 function apply(){
  if(text.trim()&&(index>=0||p.sources.length<2000))changePage(p,page=>{page.sources[index<0?page.sources.length:index]=text})
 }
 return <Sheet title={t('Reference','Referencia')}>
  <Area label={t('Author, work, year, location','Autor, obra, año, ubicación')} maxLength={4000} value={text} onChange={setText}/>
  <Option primary onClick={apply}>{t('Apply','Aplicar')}</Option>
  {index>=0&&<Option onClick={()=>changePage(p,page=>{page.sources.splice(index,1)})}>{t('Delete','Eliminar')}</Option>}
  <Cancel/>
 </Sheet>
}
export function PageTemplates(){
 const {book}=useStore()
 const ready=[
  [t('Meeting','Reunión'),t('## Agenda\n\n## Decisions\n\n## Actions\n- [ ] ','## Orden del día\n\n## Decisiones\n\n## Tareas\n- [ ] ')],
  [t('Research','Investigación'),t('## Question\n\n## Evidence\n\n## Sources\n','## Pregunta\n\n## Evidencia\n\n## Fuentes\n')]
 ]
 return <Sheet title={t('Page templates','Plantillas de página')}>
  <p>{t('Mark a page as a template in Page details. Copies include attachments. Use {{date}} for today.','Marca una página como plantilla en Detalles de página. Las copias incluyen adjuntos. Usa {{date}} para la fecha de hoy.')}</p>
  {book.pages.filter(q=>q.template).map(p=><Option key={p.id} onClick={()=>newPageFrom(p,true)}>{p.title}</Option>)}
  {ready.map(([title,body])=><Option key={title} onClick={()=>addPage({...blankPage('note',title+' · '+localDate(),currentPage().section),body})}>{title}</Option>)}
  <Cancel/>
 </Sheet>
}
export function Tags(){
 const {book}=useStore(),[filter,setFilter]=useState(''),[chosen,setChosen]=useState<string[]>([])
 const list=book.pages.map(p=>({p,tags:tagsOf(p)}))
 const all=[...new Set(list.flatMap(a=>a.tags))].sort()
 const found=list.filter(({tags})=>tags.length&&chosen.every(k=>tags.some(s=>s===k||s.startsWith(k+'/'))))
 return <Sheet title={t('Tags','Etiquetas')}>
  <Field type="search" label={t('Filter tags','Filtrar etiquetas')} value={filter} onChange={setFilter}/>
  <Row>{all.filter(s=>chosen.includes(s)||s.includes(filter.toLowerCase())).map(tag=>
   <Button key={tag} className={chosen.includes(tag)?'primary':''} aria-pressed={chosen.includes(tag)} onClick={()=>setChosen(chosen.includes(tag)?chosen.filter(s=>s!==tag):[...chosen,tag])}>{'#'+tag}</Button>)}</Row>
  <div>
   {found.map(({p})=><Button key={p.id} className="pageBtn" onClick={()=>{close();visit(p.id)}}>{p.title}</Button>)}
   {!found.length&&<p>{t('Add #tags in notes or Page details.','Añade #etiquetas en notas o Detalles de página.')}</p>}
  </div>
  <Cancel/>
 </Sheet>
}
export function BoardTemplates({page:p}:{page:BoardPage}){
 return <Sheet title={t('Create a new board','Crear un tablero')}>
  {templates().map(({name,labels},n)=><Fragment key={name}>
   <Button className="pageBtn" onClick={()=>{close();addPage(templateBoard(n,'',p.section))}}>{name}</Button>
   <small>{labels.join(' · ')}</small>
  </Fragment>)}
  <Cancel/>
 </Sheet>
}
/** Pages linked to this one, drawn around it. */
export function NearbyGraph({page:p}:{page:Page}){
 const {book}=useStore(),links=linked(book,p)
 const nearby=book.pages.filter(q=>q.id!==p.id&&(links.includes(q.id)||linked(book,q).includes(p.id)))
 const shown=nearby.slice(0,10).map((q,i)=>{
  const a=i*Math.PI*2/Math.min(nearby.length,10)-Math.PI/2
  return {q,x:50+34*Math.cos(a)+'%',y:50+40*Math.sin(a)+'%'}
 })
 const go=(q:Page)=>{close();visit(q.id)}
 return <Sheet title={t('Knowledge graph','Grafo de conocimiento')}>
  <Button onClick={()=>show(<NotebookGraph/>,'graph')}>{t('Whole notebook','Todo el cuaderno')}</Button>
  {!nearby.length&&<p>{t('Link pages to grow this map.','Enlaza páginas para ampliar el mapa.')}</p>}
  <div className="map">
   <svg width="100%" height="100%">{shown.map(({q,x,y})=><line key={q.id} x1="50%" y1="50%" x2={x} y2={y} stroke="var(--hot)" strokeWidth={2}/>)}</svg>
   <Button className="primary" style={{left:'50%',top:'50%'}} title={p.title} onClick={()=>go(p)}>{p.title}</Button>
   {shown.map(({q,x,y})=><Button key={q.id} style={{left:x,top:y}} title={q.title} onClick={()=>go(q)}>{q.title}</Button>)}
  </div>
  {nearby.slice(10).map(q=><Option key={q.id} onClick={()=>visit(q.id)}>{q.title}</Option>)}
  <Cancel/>
 </Sheet>
}
export function NotebookGraph(){
 const {book,current}=useStore(),{pages}=book
 const [search,setSearch]=useState(''),[hovered,setHovered]=useState('')
 const cols=Math.ceil(Math.sqrt(pages.length)),width=cols*172,height=Math.ceil(pages.length/cols)*94
 const place=new Map(pages.map((q,i)=>[q.id,{x:i%cols*172+86,y:Math.floor(i/cols)*94+47}]))
 const near=new Map(pages.map(q=>[q.id,new Set<string>()])),lines:{a:string;b:string;d:string}[]=[]
 for(const q of pages)for(const id of linked(book,q)){
  if(!near.has(id)||near.get(id)!.has(q.id))continue
  near.get(q.id)!.add(id);near.get(id)!.add(q.id)
  const a=place.get(q.id)!,b=place.get(id)!
  lines.push({a:q.id,b:id,d:'M'+a.x+' '+a.y+' Q'+((a.x+b.x)/2+54)+' '+((a.y+b.y)/2-68)+' '+b.x+' '+b.y})
 }
 const find=(text:string)=>pages.find(q=>q.title.toLowerCase().includes(text.toLowerCase()))
 const match=find(search),focus=hovered||(search?match?.id:'')
 function look(text:string){
  setSearch(text);setHovered('')
  const q=find(text)
  if(q)document.querySelector('.atlas [data-page="'+q.id+'"]')?.scrollIntoView({block:'nearest',inline:'nearest'})
 }
 return <Sheet title={t('Whole notebook','Todo el cuaderno')}>
  <Field type="search" label={t('Find page','Buscar página')} value={search} onChange={look}/>
  <div className="atlas"><div style={{position:'relative',width,height,margin:'auto'}} onMouseLeave={()=>setHovered('')}>
   <svg width={width} height={height}>{lines.map(({a,b,d})=><path key={a+b} d={d} fill="none" stroke="var(--hot)" strokeWidth={2} style={{opacity:!focus?.55:a===focus||b===focus?1:.07}}/>)}</svg>
   {pages.map(q=><Button key={q.id} data-page={q.id} title={q.title} className={q.id===current?'primary':''}
    style={{left:place.get(q.id)!.x,top:place.get(q.id)!.y,opacity:!focus||q.id===focus||near.get(focus)!.has(q.id)?1:.3}}
    onMouseEnter={()=>setHovered(q.id)} onFocus={()=>setHovered(q.id)} onClick={()=>{close();visit(q.id)}}>{symbols[q.kind]+' '+q.title}</Button>)}
  </div></div>
  <small>{match?'':t('No results','Sin resultados')}</small>
  <Button onClick={()=>show(<NearbyGraph page={currentPage()}/>,'graph')}>{t('Nearby pages','Páginas cercanas')}</Button>
  <Cancel/>
 </Sheet>
}
export function journal(){openJournal(localDate())}
export function openInsertLink(p:Page){
 const field=editor.current
 if(field)show(<InsertLink page={p} from={field.selectionStart} to={field.selectionEnd}/>)
}
