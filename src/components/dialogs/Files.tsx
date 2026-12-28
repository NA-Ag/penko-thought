import {useRef,useState} from 'react'
import {download} from '../../actions'
import {guard} from '../../archive'
import {matrixPage,sheetRows,type CalcBook} from '../../exchange'
import {fromBase64} from '../../files'
import {t} from '../../language'
import type {BoardPage,Page} from '../../model'
import {lookup} from '../../notebook'
import {changeIfFits,changePage,fail,getState,useStore} from '../../store'
import {Button,Cancel,Field,Option,Row,Select,Sheet} from '../ui'

/** Caption and export of a picture, either on a note or on a board card. */
export function Artwork({page:p,index}:{page:Page;index:number}){
 const card=p.kind==='board'?p.items[index]:null,art=card?{data:card.image!,caption:card.text}:p.art![index]
 const [caption,setCaption]=useState(art.caption.slice(0,card?undefined:120))
 const apply=()=>card?changePage<'board'>(p as BoardPage,page=>{page.items[index].text=caption}):changePage(p,page=>{
  page.art![index].caption=caption
  page.body=page.body.replaceAll('![['+art.caption+']]',()=>'![['+caption+']]')
 })
 return <Sheet title={t('Artwork','Ilustración')}>
  <img className="largeArt" src={art.data} alt={art.caption}/>
  <Field label={t('Caption','Pie de imagen')} value={caption} onChange={setCaption}/>
  <Option primary onClick={apply}>{t('Apply','Aplicar')}</Option>
  <Option onClick={()=>download(new Blob([fromBase64(art.data.split(',')[1])],{type:'image/png'}),'Penko.png')}>PNG</Option>
  {!card&&<Option onClick={()=>changePage(p,page=>{page.art!.splice(index,1);page.body=page.body.replaceAll('![['+art.caption+']]','')})}>{t('Remove picture','Quitar imagen')}</Option>}
  <Cancel/>
 </Sheet>
}
export function ImportRange({data}:{data:CalcBook}){
 const [tab,setTab]=useState('0'),[range,setRange]=useState('A1:D10')
 async function load(){
  const {id}=getState().book
  try{
   const rows=await sheetRows(data,+tab,range.trim().toUpperCase())
   if(getState().book.id!==id)return
   const p=matrixPage(data.sheets[+tab].name,rows)
   changeIfFits(book=>{book.pages.push(p);return {current:p.id,side:'pages',kanban:false}})
  }catch{fail()}
 }
 return <Sheet title={t('Import Calc values','Importar valores de Calc')}>
  <Select label={t('Sheet','Hoja')} options={data.sheets.map((s,i)=>[String(i),s.name] as const)} value={tab} onChange={setTab}/>
  <Field label={t('Range with headers','Rango con encabezados')} value={range} onChange={setRange}/>
  <small>{t('Up to 16 columns and 500 records. Imports calculated values once.','Hasta 16 columnas y 500 registros. Importa una copia de los valores calculados.')}</small>
  <Option primary onClick={load}>{t('Import','Importar')}</Option>
  <Cancel/>
 </Sheet>
}
export function Attachments({page}:{page:Page}){
 const {book}=useStore(),p=lookup(book,page.id)!,files=p.files||[],input=useRef<HTMLInputElement>(null)
 const label=t('Add file · 4 MiB','Añadir archivo · 4 MiB')
 async function add(f:File){
  try{
   guard(f.size<=4194304&&f.name.length<=255)
   const bytes=new Uint8Array(await f.arrayBuffer())
   if(!input.current)return
   input.current.value=''
   let raw=''
   for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192))
   const entry={name:f.name,data:btoa(raw)}
   guard(files.length<50&&JSON.stringify(getState().book).length+JSON.stringify(entry).length+20<=20000000)
   changePage(p,q=>{(q.files??=[]).push(entry)})
  }catch{fail()}
 }
 return <Sheet title={t('Attachments','Adjuntos')}>
  <p>{t('Notebook copies include these files. Only password-protected copies encrypt them. Extracted files and older versions remain after removal. Open only files you trust.','Las copias del cuaderno incluyen estos archivos. Solo las copias con contraseña los cifran. Los archivos extraídos y las versiones anteriores se conservan al quitarlos. Abre solo archivos de confianza.')}</p>
  <label>{label}<input ref={input} type="file" aria-label={label} onChange={e=>{if(e.target.files?.[0])void add(e.target.files[0])}}/></label>
  {files.map((f,n)=><Row key={n+f.name}>
   <strong className="fileName">{f.name}</strong>
   <Button onClick={()=>download(new Blob([fromBase64(f.data)],{type:'application/octet-stream'}),f.name)}>{t('Extract','Extraer')}</Button>
   <Button onClick={()=>changePage(p,q=>{q.files!.splice(n,1)})}>{t('Remove','Quitar')}</Button>
  </Row>)}
  <Cancel/>
 </Sheet>
}
