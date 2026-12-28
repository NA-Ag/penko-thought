import {useSyncExternalStore,type ReactNode} from 'react'
import {flushSync} from 'react-dom'
import {viewOf,views,type Nib} from './board'
import {Discard} from './components/dialogs/Notebooks'
import {Problem} from './components/dialogs/Messages'
import {demo,parseBook,type Kind,type Notebook,type Page,type PageOf} from './model'
import {copyBook,copyPage,lookup} from './notebook'
import {adopt,leave,replaceSafely,touch,type Origin} from './saving/autosave'
import {preference} from './saving/preferences'
import {endSession} from './workspace'

export type Side='pages'|'search'|'links'|'sources'|'study'
export type Drawer='documents'|'library'
export type NoteMode='write'|'split'|'read'
export type BoardMode='move'|'link'|'pen'|'erase'
export interface Pen{tip:Nib;color:string;width:number;marker:boolean;smooth:boolean;stylusOnly:boolean}
export interface Snapshot{book:Notebook;current:string}
export interface State extends Snapshot{
 past:Snapshot[];future:Snapshot[];dirty:boolean
 /** The notebook came from, or was saved as, an encrypted copy. */
 sealed:boolean
 side:Side;expanded:boolean;drawer:Drawer|null;libraryVersion:number;rail:boolean;focus:boolean;dark:boolean
 noteMode:NoteMode;boardMode:BoardMode;pending:string|null;
 /** Card or note line to point out after jumping to it. */
 spotlight:string|null;kanban:boolean;pen:Pen
 dialog:{content:ReactNode;className:string}|null
}

const media=(query:string)=>matchMedia(query)
export const phone=media('(max-width:760px)'),wide=media('(min-width:981px)')
export const instant=()=>media('(prefers-reduced-motion:reduce)').matches
const start=demo()
let state:State={
 book:start,current:start.pages[0].id,past:[],future:[],dirty:false,sealed:false,
 side:'pages',expanded:wide.matches,drawer:null,libraryVersion:0,rail:false,focus:false,dark:preference('dark',false),
 noteMode:'read',boardMode:'move',pending:null,spotlight:null,kanban:true,
 pen:{tip:'free',color:'#75431a',width:4,marker:false,smooth:true,stylusOnly:false},dialog:null
}
let mergeKey=''
const listeners=new Set<()=>void>()

export const getState=()=>state
export function set(patch:Partial<State>){
 state={...state,...patch}
 if(patch.dirty)touch()
 listeners.forEach(fn=>fn())
}
const subscribe=(fn:()=>void)=>{listeners.add(fn);return()=>listeners.delete(fn)}
export const useStore=()=>useSyncExternalStore(subscribe,getState)
export const currentPage=()=>lookup(state.book,state.current)!

/** Replaces the notebook and records one undo step. Edits sharing a key count as one step. */
function commit(book:Notebook,extra:Partial<State>={},key=''){
 const snapshot={book:state.book,current:state.current}
 const past=key&&key===mergeKey?state.past:[...state.past,snapshot].slice(-50)
 mergeKey=key
 set({past,future:[],dirty:true,spotlight:null,book,...extra})
}
export const endEdit=()=>{mergeKey=''}
/** Edits a copy of the whole notebook. The edit can also return changes for the view. */
export function change(edit:(book:Notebook)=>Partial<State>|void,extra:Partial<State>={}){
 const book=copyBook(state.book)
 const more=edit(book)
 commit(book,{...extra,...more})
}
/** Edits a copy of one page and leaves the others untouched. */
export function changePage<K extends Kind>(p:PageOf<K>|Page,edit:(page:PageOf<K>)=>void,extra:Partial<State>={},key=''){
 const pages=state.book.pages.map(q=>{
  if(q.id!==p.id)return q
  const copy=copyPage(q)
  edit(copy as PageOf<K>)
  return copy
 })
 commit({...state.book,pages},extra,key)
}
/** Applies an edit only when the result is still a valid notebook. */
export function changeIfFits(edit:(book:Notebook)=>Partial<State>|void){
 const book=copyBook(state.book)
 let more:Partial<State>|void
 try{more=edit(book);parseBook(JSON.stringify(book))}catch{return fail()}
 commit(book,more||{})
}
export function serialize(){
 const raw=JSON.stringify(state.book)
 parseBook(raw);return raw
}
function travel(from:Snapshot[],patch:(rest:Snapshot[],now:Snapshot)=>Partial<State>){
 const target=from.at(-1)
 if(!target)return
 endEdit()
 set({...target,...patch(from.slice(0,-1),{book:state.book,current:state.current}),dirty:true,pending:null,spotlight:null})
}
export const undo=()=>travel(state.past,(past,now)=>({past,future:[...state.future,now]}))
export const redo=()=>travel(state.future,(future,now)=>({future,past:[...state.past,now]}))

export const show=(content:ReactNode,className='')=>set({dialog:{content,className}})
export const close=()=>set({dialog:null})
export const fail=()=>show(<Problem/>)

/** Panels cover the page on narrow screens, so opening something else closes them. */
const tucked=():Partial<State>=>wide.matches?{}:{expanded:false}
export const closeDrawers=()=>{if(state.drawer||state.rail)set({drawer:null,rail:false})}
export function openDrawer(drawer:Drawer){
 set({drawer,rail:phone.matches,libraryVersion:state.libraryVersion+1,...tucked()})
}
export const toggleDrawer=(drawer:Drawer)=>state.drawer===drawer?closeDrawers():openDrawer(drawer)
export function toggleRail(){
 if(state.rail)closeDrawers()
 else set({rail:true,expanded:false})
}
export function showPanel(side:Side,toggle=true){
 set({focus:false,drawer:null,rail:false,expanded:!toggle||state.side!==side||!state.expanded,side})
}
export function pressOutside(target:Element){
 if(state.dialog||target.closest('#files,#drawer,#hamburger'))return
 closeDrawers()
 if(!wide.matches&&state.expanded&&!target.closest('aside,#tools'))set({expanded:false})
}
export const fitWindow=()=>set({drawer:null,rail:false,expanded:wide.matches})

export function visit(id:string){
 if(!lookup(state.book,id))return
 set({current:id,pending:null,spotlight:null,noteMode:'read',boardMode:'move',drawer:null,rail:false,...tucked()})
}
export function addPage(p:Page){
 if(state.book.pages.length>=500)return fail()
 change(book=>{book.pages.push(p)},{current:p.id,side:'pages',pending:null,noteMode:'write',boardMode:'move',drawer:null,rail:false,...tucked()})
}
export const askDiscard=(action:()=>void)=>show(<Discard action={action}/>)
export function replaceBook(next:Notebook,sealed=false,origin:Origin=sealed?'protected':'file',page=''){
 closeDrawers()
 function load(){
  endSession();leave();endEdit();views.clear()
  set({book:next,current:lookup(next,page)?page:next.pages[0].id,sealed,dirty:false,past:[],future:[],pending:null,spotlight:null,side:'pages',noteMode:'read'})
  adopt(origin)
 }
 if(state.dirty)replaceSafely(load,()=>askDiscard(load))
 else load()
}
/** Centres a card on the board at full size, opening folded branches when they hide it. */
export function revealCard(p:PageOf<'board'>,id:string,hidden:boolean){
 if(hidden)changePage<'board'>(p,page=>{for(const i of page.items)delete i.folded})
 const card=p.items.find(i=>i.id===id)!
 Object.assign(viewOf(p),{fit:false,ready:true,x:-card.x-104,y:-card.y-62,z:1})
 set({dialog:null,spotlight:id})
}
/** Updates the page at once, for actions that need the new controls straight away. */
export const setNow=(patch:Partial<State>)=>flushSync(()=>set(patch))
