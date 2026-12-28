import {attachPicture,createMap,createSketch,openJournal} from './actions'
import {views,visibleBoard} from './board'
import {BoardTemplates,NearbyGraph,NewPage,NotebookGraph,PageDetails,PageTemplates,Tags} from './components/dialogs/Pages'
import {CardEditor,Overview,PaperSetup,Presentation} from './components/dialogs/Boards'
import {Compare} from './components/dialogs/Compare'
import {Attachments} from './components/dialogs/Files'
import {ColumnEditor,StudyCardEditor,TaskEditor} from './components/dialogs/Items'
import {Shortcuts} from './components/dialogs/Messages'
import {openHabits,Planner,Timeline} from './components/dialogs/Planner'
import {Finder} from './components/dialogs/Finder'
import {SaveCopy} from './components/dialogs/SaveCopy'
import {editor} from './editor'
import {t} from './language'
import {localDate,names} from './notebook'
import {changePage,closeDrawers,currentPage,getState,set,setNow,show,showPanel,wide,type BoardMode,type NoteMode,type State} from './store'
import {openWorkspace} from './workspace'

export interface Command{label:string;run:()=>void;active?:boolean;disabled?:boolean;detail?:string}
/** Page buttons: the main row, the ones a phone shows only in Tools, the pen options and the row under a note. */
export interface Toolbar{main:Command[];extra:Command[];pen:Command[];insert:Command[]}

export const planner=()=>show(<Planner/>,'graph')
export const journal=()=>openJournal(localDate())
export const templates=()=>show(<PageTemplates/>)
export const tags=()=>show(<Tags/>)
export const newPage=()=>show(<NewPage/>)
export const pageDetails=()=>show(<PageDetails page={currentPage()}/>)
export const attachments=()=>show(<Attachments page={currentPage()}/>)
export const saveCopy=()=>show(<SaveCopy/>)
export const nearbyGraph=()=>show(<NearbyGraph page={currentPage()}/>,'graph')
export {openHabits as habits}

export function writeNote(noteMode:NoteMode){
 setNow({noteMode})
 if(noteMode!=='read')editor.current?.focus()
}
export function focusMode(focus:boolean){
 if(focus)closeDrawers()
 setNow({focus})
 if(focus&&currentPage().kind==='note'&&getState().noteMode==='write')editor.current?.focus()
}
export function searchNotebook(){showPanel('search',false)}

export function toolbar({book,current,noteMode,boardMode,kanban,pen}:State):Toolbar{
 const p=book.pages.find(q=>q.id===current)!,bar:Toolbar={main:[],extra:[],pen:[],insert:[]}
 if(p.kind==='note'){
  const modes:[NoteMode,string][]=[['write',t('Write','Escribir')],['split',t('Split','Dividir')],['read',t('Read','Leer')]]
  bar.main=[...modes.map(([mode,label])=>({label,active:noteMode===mode,run:()=>writeNote(mode)})),
   {label:t('Compare text','Comparar texto'),run:()=>show(<Compare page={p}/>,'graph')}]
  bar.insert=[{label:t('Add artwork','Añadir imagen'),run:attachPicture},
   {label:t('Create mind map','Crear mapa mental'),run:()=>createMap(p)},
   {label:t('Handwritten page','Página manuscrita'),run:()=>createSketch(p)}]
 }
 if(p.kind==='board'){
  const visible=visibleBoard(p),modes:[BoardMode,string][]=[['move',t('Move','Mover')],['link',t('Connect','Conectar')],['pen',t('Pen','Pluma')],['erase',t('Erase','Borrar')]]
  bar.main=[{label:t('+ Card','+ Tarjeta'),run:()=>show(<CardEditor page={p}/>)},
   ...modes.map(([mode,label])=>({label,active:boardMode===mode,run:()=>set({pending:null,boardMode:mode})}))]
  bar.extra=[{label:t('Paper','Papel'),run:()=>show(<PaperSetup page={p}/>)},
   {label:t('Artwork','Imagen'),run:attachPicture},
   {label:t('Overview','Resumen'),run:()=>show(<Overview page={p}/>)},
   {label:t('Templates','Plantillas'),run:()=>show(<BoardTemplates page={p}/>)}]
  if(visible!==p)bar.extra.push({label:t('Expand all','Expandir todo'),run:()=>changePage<'board'>(p,page=>{for(const i of page.items)delete i.folded;views.delete(p.id)})})
  if(visible.items.length)bar.extra.push({label:t('Present','Presentar'),run:()=>show(<Presentation page={p}/>,'showcase')})
  if(boardMode==='pen')bar.pen=[{label:t('Highlighter','Resaltador'),active:pen.marker,run:()=>set({pen:{...pen,marker:!pen.marker}})},
   {label:t('Smooth','Suavizar'),active:pen.smooth,run:()=>set({pen:{...pen,smooth:!pen.smooth}})}]
 }
 if(p.kind==='deck')bar.main=[{label:t('+ Study card','+ Tarjeta'),run:()=>show(<StudyCardEditor page={p}/>)}]
 if(p.kind==='table')bar.main=[{label:t('Timeline','Cronograma'),run:()=>show(<Timeline page={p}/>,'graph')},
  {label:t('+ Task','+ Tarea'),run:()=>show(<TaskEditor page={p}/>)},
  {label:t('+ Column','+ Columna'),disabled:(p.fields||[]).length>=15,run:()=>show(<ColumnEditor page={p}/>)},
  {label:kanban?t('Table','Tabla'):t('Columns','Columnas'),run:()=>set({kanban:!kanban})}]
 return bar
}
function allCommands():Command[]{
 const state=getState(),{main,extra,pen,insert}=toolbar(state),kind=names()[currentPage().kind]
 return [...[...main,...extra,...pen,...insert].filter(c=>!c.disabled).map(c=>({...c,detail:kind})),
  {label:t('Planner','Agenda'),run:planner,detail:t('Calendar, due dates and tasks','Calendario, fechas y tareas')},
  {label:t('Today','Hoy'),run:journal,detail:t('Daily journal','Diario del día')},
  {label:t('Habits','Hábitos'),run:openHabits,detail:t('History and streaks','Historial y rachas')},
  {label:t('Page templates','Plantillas de página'),run:templates},
  {label:t('Tags','Etiquetas'),run:tags},
  {label:t('Knowledge graph','Grafo de conocimiento'),run:()=>show(<NotebookGraph/>,'graph'),detail:t('Explore links across pages','Explora los enlaces entre páginas')},
  {label:t('Private workspace','Espacio privado'),run:openWorkspace,detail:t('Encryption, recovery and lock','Cifrado, recuperación y bloqueo')},
  {label:t('New page','Nueva página'),run:newPage,detail:Object.values(names()).join(' · ')},
  {label:t('Page details','Detalles de página'),run:pageDetails,detail:t('Rename, duplicate or delete','Cambiar nombre, duplicar o eliminar')},
  {label:t('Attachments','Adjuntos'),run:attachments},
  {label:t('Search notebook','Buscar en el cuaderno'),run:searchNotebook,detail:'Ctrl / ⌘ + K'},
  {label:t('Keyboard shortcuts','Atajos de teclado'),run:()=>show(<Shortcuts/>)}]
}
export function findTools(){
 closeDrawers()
 if(!wide.matches)set({expanded:false})
 show(<Finder commands={allCommands()}/>)
}
