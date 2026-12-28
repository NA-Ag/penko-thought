import {Mascot} from './components/Mascot'
import {useDeferredValue,useEffect,useLayoutEffect,useRef,useState,type ReactNode} from 'react'
import {addPicture,openFiles,pasteCard} from './actions'
import {attachments,findTools,focusMode,newPage,pageDetails,saveCopy,searchNotebook,toolbar,type Command} from './commands'
import {Board} from './components/Board'
import {Deck} from './components/Deck'
import {DrawerContents} from './components/Drawer'
import {Note,SelectionTools} from './components/Note'
import {Panel,sideNames} from './components/Panel'
import {PrivateBadge,PrivatePanel} from './components/PrivatePanel'
import {Table} from './components/Table'
import {Settings} from './components/dialogs/Messages'
import {NewNotebook} from './components/dialogs/Notebooks'
import {Button,Icon,RailButton,Row,Select,iconImage} from './components/ui'
import type {Nib} from './board'
import {paths,type IconName} from './icons'
import {spanish,t,useLanguage} from './language'
import {droppedFiles} from './markdownFiles'
import type {Page} from './model'
import {lookup,names} from './notebook'
import {close,closeDrawers,currentPage,fail,fitWindow,getState,instant,phone,pressOutside,redo,set,setNow,show,showPanel,toggleDrawer,toggleRail,undo,useStore,wide,type Side} from './store'
import {safeToClose} from './saving/autosave'
import {keepPreferences} from './saving/preferences'
import {SaveNotice,SaveStatus} from './saving/SavedFiles'
import {watchWorkspace} from './workspace'

const slideTime=300
/** Keeps the last contents of a panel until it has finished closing. */
function useSliding<T>(value:T|null):T|null{
 const [kept,setKept]=useState(value)
 useEffect(()=>{
  if(value!==null){setKept(value);return}
  const timer=setTimeout(()=>setKept(null),instant()?0:slideTime)
  return()=>clearTimeout(timer)
 },[value])
 return value??kept
}
function Dialog({className,children}:{className:string;children:ReactNode}){
 const ref=useRef<HTMLDialogElement>(null)
 useLayoutEffect(()=>{ref.current!.showModal()},[])
 useLayoutEffect(()=>{ref.current!.scrollTop=0;ref.current!.focus()},[children])
 return <dialog ref={ref} tabIndex={-1} className={className} onCancel={e=>{if(e.target===ref.current){e.preventDefault();close()}}} onClose={()=>{if(getState().dialog)close()}}>{children}</dialog>
}
const buttons=(commands:Command[])=>commands.map(({label,run,active,disabled})=><Button key={label} className={active?'active':''} disabled={disabled} onClick={run}>{label}</Button>)

function PenTools({commands}:{commands:Command[]}){
 const {pen}=useStore(),update=(patch:Partial<typeof pen>)=>set({pen:{...pen,...patch}})
 return <Row className="penTools">
  <Select<Nib> label={t('Tip','Punta')} title={t('Hold Shift for angles, squares or circles','Mantén Mayús para ángulos, cuadrados o círculos')}
   options={[['free',t('Freehand','A mano')],['line',t('Line','Línea')],['box',t('Rectangle','Rectángulo')],['oval',t('Ellipse','Elipse')]]} value={pen.tip} onChange={tip=>update({tip})}/>
  {buttons(commands)}
  <input type="color" aria-label={t('Ink','Tinta')} value={pen.color} onChange={e=>update({color:e.target.value})}/>
  <input type="range" min={1} max={20} aria-label={t('Width','Ancho')} value={pen.width} onChange={e=>update({width:+e.target.value})}/>
 </Row>
}
function Top({page:p}:{page:Page}){
 const state=useStore(),{book,focus}=state,bar=toolbar(state)
 return <div id="top">
  <Row className="breadcrumb">
   <Button onClick={()=>toggleDrawer('documents')}>{book.title}</Button>
   {p.section&&<span>{' / '+p.section}</span>}
   <span>{' / '+names()[p.kind]}</span>
   <Button id="finder" title={t('Find a tool','Buscar herramienta')+' · Ctrl / ⌘ + /'} onClick={findTools}><Icon path={paths.layout}/>{t('Tools','Herramientas')}</Button>
   <Button className="attachments" onClick={attachments}>{t('Attachments','Adjuntos')+(p.files?.length?' · '+p.files.length:'')}</Button>
   <Button id="focusPage" aria-pressed={focus} onClick={()=>focusMode(!focus)}>{focus?t('Exit focus','Salir del enfoque'):t('Focus','Concentración')}</Button>
  </Row>
  <Row className="local">
   <Button className="title" title={t('Page details','Detalles de página')} onClick={pageDetails}>{p.title}</Button>
   {buttons(bar.main)}
   {!!bar.extra.length&&<Row className="boardExtras">{buttons(bar.extra)}</Row>}
   {!!bar.pen.length&&<PenTools commands={bar.pen}/>}
  </Row>
 </div>
}
function Status({page:p}:{page:Page}){
 const {book,dirty}=useStore(),note=p.kind==='note'
 const count=note?p.body.trim().split(/\s+/).filter(Boolean).length:p.items.length
 return <footer><SaveStatus dirty={dirty}/>{book.title+'   /   '+book.pages.length+' '+t('pages','páginas')+'   ·   '+count+' '+(note?t('words','palabras'):t('items','elementos'))}</footer>
}
function FileRail({open}:{open:()=>void}){
 const {drawer,past,future,dark}=useStore()
 const run=(action:()=>void)=>()=>{closeDrawers();action()}
 const tab=(id:'documents'|'library',label:string,icon:IconName)=><RailButton id={id} icon={icon} label={label} aria-expanded={drawer===id} aria-controls="drawer" onClick={()=>toggleDrawer(id)}/>
 return <nav id="files" aria-label={t('Notebook commands','Acciones del cuaderno')}>
  <Button className="brand"><Mascot><img src={iconImage()} alt="Penko Thought"/></Mascot></Button>
  {tab('documents',t('Files','Archivos'),'files')}
  <RailButton id="new" icon="new" label={t('New','Nuevo')} onClick={run(()=>show(<NewNotebook/>))}/>
  <RailButton id="open" icon="open" label={t('Open','Abrir')} onClick={run(open)}/>
  <RailButton id="save" icon="desktopSave" label={t('Save','Guardar')} onClick={run(saveCopy)}/>
  {tab('library',t('Library','Biblioteca'),'library')}
  <hr/>
  <RailButton id="undo" icon="undo" label={t('Undo','Deshacer')} disabled={!past.length} onClick={run(undo)}/>
  <RailButton id="redo" icon="redo" label={t('Redo','Rehacer')} disabled={!future.length} onClick={run(redo)}/>
  <RailButton id="theme" icon="theme" label={t('Theme','Tema')} onClick={run(()=>set({dark:!dark}))}/>
  <RailButton id="settings" icon="settings" label={t('Settings','Ajustes')} onClick={run(()=>show(<Settings/>))}/>
 </nav>
}
const sideIcons:[Side,IconName][]=[['pages','templates'],['search','find'],['links','script'],['sources','library'],['study','review']]
function PanelRail(){
 const {side,expanded}=useStore(),toggle=t('Toggle panel','Alternar panel')
 return <nav id="tools" aria-label={t('Panels','Paneles')}>
  {sideIcons.map(([id,icon])=><RailButton key={id} id={id} icon={icon} label={sideNames()[id]} aria-expanded={expanded&&side===id} aria-controls="panel" onClick={()=>showPanel(id)}/>)}
  <RailButton id="collapse" icon="collapse" label={toggle} aria-expanded={expanded} onClick={()=>showPanel(side)}>{null}</RailButton>
 </nav>
}
function PageView({page:p}:{page:Page}){
 switch(p.kind){
  case 'note':return <Note page={p}/>
  case 'board':return <Board page={p}/>
  case 'deck':return <Deck page={p}/>
  case 'table':return <Table page={p}/>
 }
}
function shortcuts(e:KeyboardEvent){
 if(getState().dialog||document.querySelector('.privatePanel[open]'))return
 const k=e.key.toLowerCase()
 if(k==='escape'){focusMode(false);closeDrawers();if(!wide.matches)set({expanded:false})}
 if(!e.ctrlKey&&!e.metaKey||e.defaultPrevented)return
 if(e.altKey){if(e.code==='KeyN'){e.preventDefault();newPage()}return}
 if(k==='p'&&currentPage().kind==='note'&&getState().noteMode!=='read'){
  // The page prints as it reads.
  const {noteMode}=getState()
  e.preventDefault();setNow({noteMode:'read'});window.print();return setNow({noteMode})
 }
 if(k==='/'||e.code==='Slash'){e.preventDefault();return findTools()}
 if(k==='s'){e.preventDefault();saveCopy()}
 if(k==='k'){e.preventDefault();searchNotebook()}
 if((k==='z'||k==='y')&&!(e.target instanceof Element&&e.target.closest('input,textarea'))){e.preventDefault();if(k==='z'&&!e.shiftKey)undo();else redo()}
}

const covered=()=>!!getState().dialog||!!document.querySelector('.privatePanel[open]')
const dragging=(e:DragEvent)=>{if(e.dataTransfer?.types.includes('Files'))e.preventDefault()}
function drop(e:DragEvent){
 if(!e.dataTransfer?.types.includes('Files'))return
 e.preventDefault()
 if(!covered())droppedFiles(e.dataTransfer).then(files=>{if(files.length)return openFiles(files)}).catch(fail)
}
/** A picture goes on the open page, and text on a board becomes a card. Text fields paste as usual. */
function paste(e:ClipboardEvent){
 if(covered()||!e.clipboardData||document.activeElement?.closest('input,textarea,select'))return
 const picture=[...e.clipboardData.files].find(f=>/^image\/(png|jpeg|webp)$/.test(f.type)),text=e.clipboardData.getData('text/plain').trim()
 if(picture){e.preventDefault();addPicture(picture,'').catch(fail)}
 else if(text&&currentPage().kind==='board'){e.preventDefault();pasteCard(text)}
}

export function App(){
 const language=useLanguage(),s=useStore(),{book,current,expanded,dark,noteMode,focus,rail}=s
 const p=lookup(book,current)!,file=useRef<HTMLInputElement>(null),work=useRef<HTMLElement>(null)
 const side=useSliding(expanded?s.side:null),drawer=useSliding(s.drawer),later=useDeferredValue(s),panelState=later.current===current?later:s
 const open=()=>file.current!.click()
 useEffect(()=>keepPreferences({dark,spanish:spanish()}))
 useLayoutEffect(()=>{document.documentElement.classList.toggle('dark',dark)},[dark])
 useLayoutEffect(()=>{work.current!.scrollTop=0},[current,noteMode])
 useEffect(watchWorkspace,[])
 useEffect(()=>{
  const press=(e:PointerEvent)=>{if(e.target instanceof Element)pressOutside(e.target)}
  const warn=(e:BeforeUnloadEvent)=>{if(getState().dirty&&!safeToClose())e.preventDefault()}
  document.addEventListener('pointerdown',press)
  window.addEventListener('keydown',shortcuts)
  document.addEventListener('paste',paste);document.addEventListener('dragover',dragging);document.addEventListener('drop',drop)
  window.addEventListener('beforeunload',warn)
  phone.addEventListener('change',fitWindow);wide.addEventListener('change',fitWindow)
  return()=>{
   document.removeEventListener('pointerdown',press)
   window.removeEventListener('keydown',shortcuts)
   document.removeEventListener('paste',paste);document.removeEventListener('dragover',dragging);document.removeEventListener('drop',drop)
   window.removeEventListener('beforeunload',warn)
   phone.removeEventListener('change',fitWindow);wide.removeEventListener('change',fitWindow)
  }
 },[])
 return <>
  <div className={'app'+(expanded?'':' collapsed')+(rail?' drawer':'')+(focus?' focusPage':'')} lang={spanish()?'es':'en'}>
   <header>
    <Button id="hamburger" aria-label={t('File menu','Menú de archivos')} onClick={toggleRail}>☰</Button>
    <img src={iconImage()} width={32} alt=""/><b>Penko Thought</b>
    <Button id="quick" onClick={saveCopy}>{t('Save','Guardar')}</Button>
   </header>
   <FileRail open={open}/>
   <div id="drawer" className={s.drawer?'open':''} inert={!s.drawer}>{drawer&&<DrawerContents key={drawer} drawer={drawer} openFile={open}/>}</div>
   <main>
    <Top page={p}/>
    <section id="work" ref={work} className={p.kind}><div className="sheet" key={p.id} data-title={p.title}><PageView page={p}/></div></section>
    <Status page={p}/>
   </main>
   <PanelRail/>
   <aside id="panel" inert={!expanded}><div className="panelBody" key={side}>{side&&<Panel book={panelState.book} current={panelState.current} side={side} language={language}/>}</div></aside>
   {p.kind==='note'&&noteMode!=='write'&&!s.dialog&&<SelectionTools page={p}/>}
   <PrivateBadge/>
   <input ref={file} type="file" id="file" hidden multiple accept=".pthought,.md,.markdown,.txt,.penko,.pcalc,.pshow,.ppaint,.png,.jpg,.jpeg,.webp" onChange={e=>{const files=[...e.target.files??[]].map(file=>({file,folder:''}));e.target.value='';if(files.length)void openFiles(files)}}/>
  </div>
  {s.dialog&&<Dialog className={s.dialog.className}>{s.dialog.content}</Dialog>}
  <PrivatePanel/><SaveNotice/>
 </>
}
