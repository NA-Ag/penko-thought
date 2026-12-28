import './settings'
import {createRoot} from 'react-dom/client'
import {App} from './App'
import {spanish,t} from './language'
import {blankPage,newBook,type Notebook} from './model'
import {firstPageTitle} from './notebook'
import {keepOffline} from './offline'
import {start} from './saving/autosave'
import {Recovery} from './saving/Recovery'
import {getState,replaceBook,set} from './store'
import './style.css'

document.documentElement.lang=spanish()?'es':'en'
async function open(){
 const openLast=await start({
  t,name:()=>getState().book.title,
  blank:()=>{set({dirty:false});replaceBook(newBook(t('Untitled','Sin título'),blankPage('note',firstPageTitle())),false,'template')},
  steps:{read:()=>{const {past,future}=getState();return [past,future]},write:(past,future)=>set({past,future})},
  pack:()=>{const {book,current}=getState();return {body:JSON.stringify([current,book])}},
  open:body=>{
   const [page,book]=JSON.parse(body) as [string,Notebook]
   set({dirty:false});replaceBook(book,false,'file',page)
  }
 })
 await openLast()
 createRoot(document.getElementById('root')!).render(<Recovery><App/></Recovery>)
 // The browser tests read the open notebook. The published file does not contain this module.
 if(import.meta.env.MODE==='test')void import('../tests/expose')
}
void open()
keepOffline()
