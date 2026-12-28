import {t} from './language'

export type Kind='note'|'board'|'deck'|'table'
export type Paper='dots'|'lined'|'grid'|'plain'
export type Repeat='daily'|'weekly'|'monthly'
export interface Item{
 id:string;text:string;target?:string
 // Board cards
 x?:number;y?:number;color?:number;image?:string;cluster?:string;offset?:[number,number];fixed?:boolean;pin?:number;folded?:boolean
 // Study cards
 answer?:string;days?:number;due?:number
 // Tasks
 state?:number;date?:string;start?:string;tag?:string;repeat?:Repeat|'';completed?:number;anchorDay?:number;values?:Record<string,string>
}
export type Card=Item&{x:number;y:number;color:number}
export type StudyCard=Item&{answer:string;days:number;due:number}
export type Task=Item&{state:number;date:string;tag:string}
export type Edge=[string,string]
export interface Stroke{points:number[];color:string;width:number;marker?:boolean}
export interface Artwork{caption:string;data:string}
export interface Attachment{name:string;data:string}
export type FieldType='number'|'text'|'date'
export interface Field{id:string;title:string;type:FieldType}
interface PageBase{
 id:string;title:string;section:string;links:string[];body:string;edges:Edge[];ink:Stroke[];sources:string[]
 day?:string;template?:boolean;tags?:string[];files?:Attachment[];paper?:Paper;art?:Artwork[];first?:string;fields?:Field[]
}
export type NotePage=PageBase&{kind:'note';items:Item[]}
export type BoardPage=PageBase&{kind:'board';items:Card[]}
export type DeckPage=PageBase&{kind:'deck';items:StudyCard[]}
export type TablePage=PageBase&{kind:'table';items:Task[]}
export type Page=NotePage|BoardPage|DeckPage|TablePage
export type PageOf<K extends Kind>=Extract<Page,{kind:K}>
export interface Habit{name:string;days:string[]}
export interface Notebook{format:'thought1';id:string;title:string;pages:Page[];habits?:Habit[]}
export interface NoteTask{p:Page;i?:Task;index?:number;text:string;date:string;done:boolean}

export const uid=():string=>crypto.randomUUID()
export const kinds:Kind[]=['note','board','deck','table']
export function blankPage<K extends Kind>(kind:K,title:string,section=''):PageOf<K>{
 return {id:uid(),kind,title,section,links:[],body:'',items:[],edges:[],ink:[],sources:[]} as unknown as PageOf<K>
}
export const newBook=(title:string,page:Page):Notebook=>({format:'thought1',id:uid(),title,pages:[page]})
function requireValid(ok:unknown):asserts ok{if(!ok)throw Error('invalid')}
const idOK=(s:unknown):s is string=>typeof s==='string'&&/^[a-z0-9-]{1,60}$/i.test(s)
const stringOK=(s:unknown,n=20000):s is string=>typeof s==='string'&&s.length<=n
const numberOK=(n:unknown):n is number=>Number.isFinite(n)&&Math.abs(n as number)<=1e7
export function parseBook(raw:string):Notebook{
 requireValid(stringOK(raw,20000000))
 const b:Notebook=JSON.parse(raw)
 requireValid(b.format==='thought1'&&idOK(b.id)&&stringOK(b.title,120)&&Array.isArray(b.pages)&&b.pages.length&&b.pages.length<=500)
 if(b.habits!==undefined)requireValid(Array.isArray(b.habits)&&b.habits.length<=100&&b.habits.every(h=>stringOK(h.name,120)&&Array.isArray(h.days)&&h.days.length<=20000&&h.days.every(validDay)))
 const pages:Set<string>=new Set(b.pages.map(p=>p.id))
 requireValid(pages.size===b.pages.length)
 const picture=(v:unknown)=>typeof v==='string'&&v.length<8000001&&/^data:image\/png;base64,[a-zA-Z0-9+/]+=*$/.test(v)
 for(const p of b.pages){
  if(p.day!==undefined)requireValid(stringOK(p.day,10))
  if(p.template!==undefined)requireValid(typeof p.template==='boolean')
  if(p.tags!==undefined)requireValid(Array.isArray(p.tags)&&p.tags.length<=4000&&p.tags.every(s=>stringOK(s,4000))&&p.tags.join(',').length<=4000)
  if(p.files!==undefined)requireValid(Array.isArray(p.files)&&p.files.length<=50&&p.files.every(f=>stringOK(f.name,255)&&stringOK(f.data,5600000)&&f.data.length%4===0&&/^[a-zA-Z0-9+/]*={0,2}$/.test(f.data)))
  if(p.paper!==undefined)requireValid(['dots','lined','grid','plain'].includes(p.paper))
  if(p.art!==undefined)requireValid(p.kind==='note'&&Array.isArray(p.art)&&p.art.length<=100&&p.art.every(a=>picture(a.data)&&stringOK(a.caption,120)))
  if(p.first!==undefined)requireValid(stringOK(p.first,80))
  if(p.fields!==undefined)requireValid(p.kind==='table'&&Array.isArray(p.fields)&&p.fields.length<=15&&new Set(p.fields.map(f=>f.id)).size===p.fields.length&&p.fields.every(f=>idOK(f.id)&&stringOK(f.title,80)&&['number','text','date'].includes(f.type)))
  requireValid(idOK(p.id)&&kinds.includes(p.kind)&&stringOK(p.title,120)&&stringOK(p.section,80)&&stringOK(p.body,1000000))
  for(const arr of [p.links,p.items,p.edges,p.ink,p.sources])requireValid(Array.isArray(arr)&&arr.length<=2000)
  requireValid(p.links.every(id=>pages.has(id)&&id!==p.id)&&p.sources.every(s=>stringOK(s,4000)))
  const ids=new Set(p.items.map(i=>i.id))
  requireValid(ids.size===p.items.length)
  for(const i of p.items as Item[]){
   if(i.start)requireValid(validDay(i.start)&&validDay(i.date)&&i.start<=i.date!)
   if(i.repeat)requireValid(['daily','weekly','monthly'].includes(i.repeat)&&validDay(i.date))
   if(i.completed!==undefined)requireValid(Number.isSafeInteger(i.completed)&&i.completed>=0)
   if(i.anchorDay!==undefined)requireValid(Number.isInteger(i.anchorDay)&&i.anchorDay>=1&&i.anchorDay<=31)
   if(i.values!==undefined)requireValid(i.values&&typeof i.values==='object'&&!Array.isArray(i.values)&&Object.entries(i.values).every(([k,v])=>p.fields?.some(f=>f.id===k)&&stringOK(v,4000)))
   if(i.cluster!==undefined)requireValid(idOK(i.cluster))
   if(i.offset!==undefined)requireValid(i.cluster&&Array.isArray(i.offset)&&i.offset.length===2&&i.offset.every(numberOK))
   if(i.fixed!==undefined)requireValid(typeof i.fixed==='boolean')
   if(i.pin!==undefined)requireValid(Number.isSafeInteger(i.pin)&&i.pin!>0)
   if(i.folded!==undefined)requireValid(typeof i.folded==="boolean")
   if(i.image!==undefined)requireValid(p.kind==='board'&&picture(i.image))
   if(i.target)requireValid((p.kind==='board'||p.kind==='table')&&pages.has(i.target))
   requireValid(idOK(i.id)&&stringOK(i.text))
   if(p.kind==='board')requireValid(numberOK(i.x)&&numberOK(i.y)&&Number.isInteger(i.color)&&i.color!>=0&&i.color!<6&&(!i.target||pages.has(i.target)))
   if(p.kind==='deck')requireValid(stringOK(i.answer)&&Number.isInteger(i.days)&&i.days!>=0&&i.days!<=365&&Number.isSafeInteger(i.due)&&i.due!>=0&&i.due!<8e15)
   if(p.kind==='table')requireValid([0,1,2].includes(i.state!)&&stringOK(i.date,10)&&stringOK(i.tag,120))
  }
  for(const e of p.edges)requireValid(Array.isArray(e)&&e.length===2&&ids.has(e[0])&&ids.has(e[1]))
  for(const s of p.ink)requireValid((s.marker===undefined||typeof s.marker==='boolean')&&/^#[a-f0-9]{6}$/i.test(s.color)&&s.width>0&&s.width<=64&&numberOK(s.width)&&Array.isArray(s.points)&&s.points.length<=20000&&s.points.length%2===0&&s.points.every(numberOK))
 }
 return b
}
export const linksOf=(p:Page):string[]=>[...new Set([...p.links,...p.items.flatMap(i=>i.target?[i.target]:[])])]
export function removePage(b:Notebook,id:string){
 if(b.pages.length===1)return
 b.pages=b.pages.filter(p=>p.id!==id)
 for(const p of b.pages){
  p.links=p.links.filter(x=>x!==id)
  for(const i of p.items)if(i.target===id)delete i.target
 }
}
export function schedule(card:Pick<StudyCard,'days'|'due'>,grade:number,now=Date.now()){
 card.days=grade===0?0:Math.min(365,Math.max(grade===1?1:3,Math.round(card.days*(grade===1?1.6:2.5))))
 card.due=now+(card.days?card.days*86400000:60000)
}
export function searchText(p:Page):string{
 return [p.title,...(p.tags||[]),...(p.files||[]).map(f=>f.name),p.section,p.body,...p.sources,...(p.art||[]).map(a=>a.caption),...p.items.flatMap((i:Item)=>[i.text,i.answer,i.tag,i.date,...Object.values(i.values||{})])].join(' ').toLowerCase()
}
export function demo():Notebook{
 const section=t('Field notes','Cuaderno de campo'),n=blankPage('note',t('A garden for pollinators','Un jardín para polinizadores'),section)
 const b=blankPage('board',t('Garden map','Mapa del jardín'),section)
 const d=blankPage('deck',t('Quick review','Repaso rápido'),t('Study','Estudio'))
 const r=blankPage('table',t('Weekend plan','Plan del fin de semana'),t('Planning','Planificación'))
 const book=newBook(t('My first notebook','Mi primer cuaderno'),n)
 book.pages.push(b,d,r)
 n.body=t('## What belongs in a small garden?\n\nA garden can offer more than flowers. Think about **food, water and shelter** through the seasons.\n\n> Which visitors come early in the morning?\n\n## On my next walk\n\n- [ ] Sketch a flower and label its parts.\n- [ ] Count the visitors for ten minutes.\n- [x] Mark a sunny spot on the map.','## ¿Qué cabe en un jardín pequeño?\n\nUn jardín ofrece más que flores. Piensa en **alimento, agua y refugio** durante todo el año.\n\n> ¿Qué visitantes llegan temprano por la mañana?\n\n## En mi próximo paseo\n\n- [ ] Dibujar una flor y señalar sus partes.\n- [ ] Contar los visitantes durante diez minutos.\n- [x] Marcar un lugar soleado en el mapa.')
 n.links=[b.id,d.id,r.id]
 b.items=([[-104,-74,0,n.title,n.id],[-390,-202,1,t('Shelter\nLeaves and hollow stems','Refugio\nHojas y tallos huecos')],[170,-182,2,t('Food\nFlowers in every season','Alimento\nFlores en cada estación')],[40,132,3,t('Water\nA shallow dish','Agua\nUn plato poco profundo')],[-320,85,4,r.title,r.id]] as [number,number,number,string,string?][]).map(([x,y,color,text,target])=>({id:uid(),x,y,color,text,target}))
 b.edges=b.items.slice(1).map((i):Edge=>[b.items[0].id,i.id])
 d.items=[[t('What is pollination?','¿Qué es la polinización?'),t('The transfer of pollen to the receptive part of a flower.','El traslado del polen a la parte receptora de una flor.')],[t('Name three things to provide.','Nombra tres recursos para el jardín.'),t('Food, water and shelter.','Alimento, agua y refugio.')]].map(([text,answer])=>({id:uid(),text,answer,due:0,days:0}))
 r.items=[t('Choose plants','Elegir plantas'),t('Sketch the beds','Dibujar los parterres'),t('Find a site','Elegir el lugar')].map((text,state)=>({id:uid(),text,state,date:'',tag:section}))
 return book
}

// Note dates stay readable in Markdown and move with the line.
export function notebookTasks(pages:Page[]):NoteTask[]{
 const tasks:NoteTask[]=[]
 for(const p of pages){
  if(p.template)continue
  if(p.kind==='table'){
   for(const i of p.items)tasks.push({p,i,text:i.text,date:i.date,done:i.state===2})
  }else if(p.kind==='note'){
   p.body.split('\n').forEach((line,index)=>{
    const m=line.match(/^\s*[-*+] \[([ xX])\] (.+)$/)
    if(!m||!m[2].trim())return
    const d=m[2].match(/ @(\d{4}-\d\d-\d\d)\s*$/)
    const text=d?m[2].slice(0,d.index):m[2]
    tasks.push({p,index,text,date:d?.[1]||'',done:m[1]!==' '})
   })
  }
 }
 return tasks
}
export function updateTask(task:NoteTask,date:string,done:boolean){
 const {p,i,index,text}=task
 if(i){
  if(i.date!==date){
   delete i.anchorDay
   if(i.start&&date<i.start)delete i.start
   if(!date)delete i.repeat
  }
  i.date=date
  if(task.done!==done)taskState(i,done?2:0)
 }else{
  const lines=p.body.split('\n')
  lines[index!]=(lines[index!].match(/^\s*[-*+]/)?.[0]||'-')+' ['+(done?'x':' ')+'] '+text+(date?' @'+date:'')
  p.body=lines.join('\n')
 }
}

export function dayNumber(s:string){return Date.parse(s+'T00:00:00Z')/86400000}
export function isoDay(n:number){return new Date(n*86400000).toISOString().slice(0,10)}
export function validDay(s:unknown):s is string{return typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(dayNumber(s))&&isoDay(dayNumber(s))===s}
export function taskState(i:Pick<Task,'state'|'date'|'start'|'repeat'|'completed'|'anchorDay'>,state:number){
 i.state=state
 if(!i.repeat||state!==2||!validDay(i.date))return
 const start=dayNumber(i.date)
 let end=start+(i.repeat==='weekly'?7:1)
 if(i.repeat==='monthly'){
  i.anchorDay=i.anchorDay||Number(i.date.slice(-2))
  const first=new Date(start*86400000)
  first.setUTCMonth(first.getUTCMonth()+2,0)
  end=first.getTime()/86400000-Math.max(0,first.getUTCDate()-i.anchorDay)
 }
 if(end>dayNumber('9999-12-31')){delete i.repeat;return}
 i.completed=(i.completed||0)+1
 if(i.start)i.start=isoDay(dayNumber(i.start)+end-start)
 i.date=isoDay(end);i.state=0
}
export type LineChange=['-'|'+',number,string]
export function lineChanges(before:string,after:string):LineChange[]{
 const a=before.split('\n'),b=after.split('\n')
 let i=0,j=0,m=a.length,n=b.length
 const out:LineChange[]=[]
 while(i<m&&j<n&&a[i]===b[j]){i++;j++}
 while(i<m&&j<n&&a[m-1]===b[n-1]){m--;n--}
 const width=n-j+1,size=(m-i+1)*width
 const index=(x:number,y:number)=>(x-i0)*width+y-j0,i0=i,j0=j
 // Bound memory for long documents. A large changed span is shown as one replacement.
 const lcs=size<=1000000?new Uint32Array(size):null
 if(lcs)for(let x=m-1;x>=i;x--)for(let y=n-1;y>=j;y--){
  const k=index(x,y)
  lcs[k]=a[x]===b[y]?1+lcs[k+width+1]:Math.max(lcs[k+width],lcs[k+1])
 }
 while(i<m||j<n){
  if(i<m&&j<n&&a[i]===b[j]){i++;j++;continue}
  if(i<m&&(j===n||!lcs||lcs[index(i+1,j)]>=lcs[index(i,j+1)]))out.push(['-',i+1,a[i++]])
  else out.push(['+',j+1,b[j++]])
 }
 return out
}
