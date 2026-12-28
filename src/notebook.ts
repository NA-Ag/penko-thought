import {spanish,t} from './language'
import {linksOf,taskState,uid,type Attachment,type BoardPage,type Item,type Kind,type Notebook,type Page,type Repeat,type Task} from './model'

export const locale=()=>spanish()?'es':'en'
export const names=():Record<Kind,string>=>({note:t('Note','Nota'),board:t('Board','Tablero'),deck:t('Study deck','Tarjetas'),table:t('Task table','Tabla de tareas')})
export const symbols:Record<Kind,string>={note:'≡',board:'◇',deck:'▤',table:'☑'}
export const states=()=>spanish()?['Pendiente','En curso','Hecho']:['To do','Doing','Done']
export const stateOptions=()=>states().map((name,i):[string,string]=>[String(i),name])
export const repeats=():[Repeat|'',string][]=>[['',t('Never','Nunca')],['daily',t('Daily','Cada día')],['weekly',t('Weekly','Cada semana')],['monthly',t('Monthly','Cada mes')]]
export const repeatName=(repeat:Repeat)=>new Map(repeats()).get(repeat)
export const firstPageTitle=()=>t('First page','Primera página')

export const lookup=(book:Notebook,id?:string)=>book.pages.find(p=>p.id===id)
const titles=new WeakMap<Notebook,Map<string,Page>>()
/** The first page with a title is the one that [[title]] opens. */
export function pageTitled(book:Notebook,title:string){
 let index=titles.get(book)
 if(!index){
  index=new Map()
  for(const p of book.pages)if(!index.has(p.title))index.set(p.title,p)
  titles.set(book,index)
 }
 return index.get(title)
}
/** The page a [[link]] opens. It may carry other words after a bar, a heading, or a folder before the title. */
export function linkTarget(book:Notebook,link:string){
 for(const name of [link,link.split('|')[0],link.split('|')[0].split('#')[0],link.split('|')[0].split('#')[0].split('/').at(-1)!]){
  const q=pageTitled(book,name.trim())
  if(q)return q
 }
}
const escaped=(s:string)=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
/** Follows a page to its new title, keeping other words and headings in each link. */
export const renameLinks=(body:string,old:string,next:string)=>body.replace(new RegExp('(^|[^!])\\[\\['+escaped(old)+'(?=\\]\\]|[|#])','g'),(_,before:string)=>before+'[['+next)
/** Pages reached from links, cards, tasks and [[titles]]. */
export function linked(book:Notebook,p:Page){
 const ids=new Set(linksOf(p))
 for(const match of p.body.matchAll(/!?\[\[([^\]\n]+)\]\]/g)){
  const q=match[0][0]==='!'?undefined:linkTarget(book,match[1])
  if(q&&q.id!==p.id)ids.add(q.id)
 }
 return [...ids]
}
export function tagsOf(p:Page){
 return [...new Set([...(p.tags||[]),...Array.from(p.body.matchAll(/(?:^|\s)#([\p{L}\p{N}_/-]{1,60})/gu),m=>m[1]),...p.items.flatMap((i:Item)=>i.tag?[i.tag]:[])].map(s=>s.toLowerCase()))]
}
export function localDate(d=new Date()){
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}
export const newTask=(text:string,date=''):Task=>({id:uid(),text,state:0,date,tag:''})
export function setTaskState(items:Task[],id:string,state:number){
 const task=items.find(i=>i.id===id)
 if(task)taskState(task,state)
}

/** Copies the parts of a page that can be edited. Long texts and drawings are shared with the original. */
export function copyPage<P extends Page>(p:P):P{
 const copy={...p,links:[...p.links],edges:[...p.edges],ink:[...p.ink],sources:[...p.sources]}
 copy.items=p.items.map(i=>i.values?{...i,values:{...i.values}}:{...i}) as P['items']
 if(p.files)copy.files=[...p.files] as Attachment[]
 if(p.art)copy.art=p.art.map(a=>({...a}))
 if(p.fields)copy.fields=p.fields.map(f=>({...f}))
 return copy
}
export function copyBook(book:Notebook):Notebook{
 const copy={...book,pages:book.pages.map(p=>copyPage(p))}
 if(book.habits)copy.habits=book.habits.map(h=>({...h}))
 return copy
}

export function markdown(book:Notebook,p:Page){
 const lines=['# '+p.title,'',p.body]
 if(p.kind==='deck')for(const i of p.items)lines.push('## '+i.text,i.answer)
 if(p.kind==='board')for(const i of p.items)lines.push('- '+i.text)
 if(p.kind==='table')for(const i of p.items){
  lines.push('- ['+(i.state===2?'x':' ')+'] '+i.text+' '+i.date+' '+i.tag)
  for(const f of p.fields||[])lines.push('  - '+f.title+' · '+(i.values?.[f.id]||''))
 }
 if(p.sources.length)lines.push('',...p.sources.map((s,i)=>(i+1)+'. '+s))
 for(const id of linked(book,p))lines.push('[['+lookup(book,id)!.title+']]')
 return lines.join('\n')
}
export const pinned=(p:BoardPage)=>p.items.filter(i=>i.pin).sort((a,b)=>a.pin!-b.pin!)
