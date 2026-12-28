import {useEffect,useLayoutEffect,useMemo,useRef,useState,type ClipboardEvent,type KeyboardEvent,type MouseEvent,type ReactNode} from 'react'
import {keepPicture,openArtwork} from '../actions'
import {toolbar,writeNote} from '../commands'
import {editor,selectedText} from '../editor'
import {t} from '../language'
import {blankPage,type NotePage,type Page} from '../model'
import {linked,linkTarget,lookup,pageTitled,setTaskState,stateOptions} from '../notebook'
import {listLine,readBlocks,safeLink,taskLine} from '../reading'
import {addPage,change,changePage,endEdit,fail,setNow,show,useStore,visit} from '../store'
import {Excerpt,TaskEditor} from './dialogs/Items'
import {openInsertLink} from './dialogs/Pages'
import {Button,Row,Select} from './ui'
import {caretPlace,continueList,indentLines,openLink,replaceText,toggleMark,togglePrefix,toggleTask} from '../writing'

const code=String.fromCharCode(96)
const styles=[['++','u'],['~~','s'],['**','strong'],['__','strong'],['*','em'],['_','em'],[code,'code'],['==','mark']] as const
const tokens=/(\x60[^\x60]+\x60|!?\[\[[^\]]+\]\]|\[[^\]\n]+\]\([^()\s]+(?:\([^()\s]*\)[^()\s]*)*\)|https?:\/\/[^\s<>]*[^\s<>.,;:!?)\]'"*_~]|\+\+[^+]+\+\+|~~[^~]+~~|\*\*(?:[^*]|\*[^*]+\*)+\*\*|\b__[^_]+__\b|\*[^*\s][^*]*\*|\b_[^_\s][^_]*_\b|==[^=]+==)/g
const artNamed=(p:Page,name:string)=>p.art?.findIndex(a=>a.caption===name)??-1
/** Bold, italics, links and the other marks inside one line. */
function Inline({text,page:p}:{text:string;page:Page}){
 const {book}=useStore()
 return text.split(tokens).map((value,i):ReactNode=>{
  if(value.startsWith('![[')&&value.endsWith(']]')){
   const n=artNamed(p,value.slice(3,-2))
   return n<0?value:<Button key={i} className="embed" onClick={()=>openArtwork(p,n)}><img src={p.art![n].data} alt={p.art![n].caption}/></Button>
  }
  if(value.startsWith('[[')&&value.endsWith(']]')){
   const link=value.slice(2,-2),target=linkTarget(book,link),words=link.split('|')[1]?.trim()
   if(target)return <Button key={i} className="inline" onClick={()=>visit(target.id)}>{words||target.title}</Button>
   const title=link.split(/[|#]/)[0].trim().slice(0,120)
   return title?<Button key={i} className="missing" title={t('Create this page','Crear esta página')} onClick={()=>addPage(blankPage('note',title,p.section))}>{words||link}</Button>:value
  }
  const link=/^\[([^\]]+)\]\((.+)\)$/.exec(value),address=safeLink(link?link[2]:value)
  if(address)return <a key={i} href={address} target="_blank" rel="noopener noreferrer">{link?<Inline text={link[1]} page={p}/>:value}</a>
  if(link)return value
  const style=styles.find(([m])=>value.startsWith(m)&&value.endsWith(m)&&value.length>m.length*2)
  if(!style||i%2===0)return value
  const [mark,Tag]=style,inner=value.slice(mark.length,-mark.length)
  return <Tag key={i}>{Tag==='code'?inner:<Inline text={inner} page={p}/>}</Tag>
 })
}
function Reading({page:p}:{page:NotePage}){
 const {spotlight}=useStore(),article=useRef<HTMLElement>(null),lines=p.body.split('\n'),blocks=useMemo(()=>readBlocks(p.body.split('\n')),[p.body])
 useEffect(()=>{if(spotlight)article.current?.querySelector('[data-line="'+spotlight+'"]')?.scrollIntoView({block:'center'})},[spotlight])
 const tick=(index:number,done:boolean)=>changePage(p,page=>{
  const next=page.body.split('\n')
  next[index]=next[index].replace(/\[[ xX]\]/,done?'[x]':'[ ]');page.body=next.join('\n')
 })
 const line=(i:number)=>({'data-line':i,className:spotlight===String(i)?'active':undefined})
 const deep=(space:string)=>Math.min(8,Math.floor(space.replaceAll('\t','  ').length/2))*22||undefined
 return <article ref={article}>
  {!p.body&&<Button onClick={()=>writeNote('write')}>{t('Start writing','Empezar a escribir')}</Button>}
  {blocks.map(b=>{
   const i=b.at,s=lines[i]
   if(b.kind==='rule')return <hr key={i} {...line(i)}/>
   if(b.kind==='code')return <pre key={i} {...line(i)}><code>{b.text}</code></pre>
   if(b.kind==='table')return <div key={i} className="noteTable"><table>
    <thead><tr {...line(i)}>{b.head.map((c,n)=><th key={n} scope="col" style={{textAlign:b.align[n]}}><Inline text={c} page={p}/></th>)}</tr></thead>
    <tbody>{b.rows.map(row=><tr key={row.at} {...line(row.at)}>{b.head.map((_,n)=><td key={n} style={{textAlign:b.align[n]}}><Inline text={row.cells[n]||''} page={p}/></td>)}</tr>)}</tbody>
   </table></div>
   if(b.kind==='list')return <ul key={i}>{lines.slice(i,i+b.count).map((item,n)=>{
    const [,space,mark,text]=item.match(listLine)!
    return <li key={n} {...line(i+n)} style={{marginLeft:deep(space),listStyleType:/\d/.test(mark)?'"'+mark+'  "':undefined}}><Inline text={text} page={p}/></li>
   })}</ul>
   const task=s.match(taskLine)
   if(task){
    const mark=line(i)
    return <label key={i} {...mark} className={'task '+(mark.className||'')} style={{marginLeft:deep(task[1])}}>
     <input type="checkbox" checked={task[2]!==' '} onChange={e=>tick(i,e.target.checked)}/><span><Inline text={task[3]} page={p}/></span>
    </label>
   }
   const heading=s.match(/^(#{1,6}) /)
   const Tag=heading?(['h2','h3','h4','h5','h6','h6'] as const)[heading[1].length-1]:s.startsWith('> ')?'blockquote':'p'
   return <Tag key={i} {...line(i)}><Inline text={heading?s.slice(heading[0].length):s.replace(/^> /,'')} page={p}/></Tag>
  })}
 </article>
}
const marks=():[string,string,string][]=>[['B','**','Ctrl+B'],['I','*','Ctrl+I'],['U','++','Ctrl+U'],['S','~~','Ctrl+Shift+X'],['<>',code,'Ctrl+E'],[t('Highlight','Resaltar'),'==','Ctrl+Shift+H']]
const prefixes:[string,string][]=[['H1','# '],['H2','## '],['H3','### '],['•','- '],['1.','1. '],['☑','- [ ] '],['❝','> ']]
/** Adds a web link around the selection, leaving the address selected. */
function webLink(field:HTMLTextAreaElement){
 const {value,selectionStart:a,selectionEnd:z}=field,text=value.slice(a,z)||t('link','enlace')
 replaceText(field,a,z,'['+text+'](https://)',a+text.length+3,a+text.length+11)
}
function FormatBar({page:p}:{page:NotePage}){
 const act=(run:(field:HTMLTextAreaElement)=>void)=>()=>{if(editor.current){run(editor.current);setNow({})}}
 const names:Record<string,string>={'•':t('List','Lista'),'1.':t('Numbered list','Lista numerada'),'☑':t('Task','Tarea'),'❝':t('Quotation','Cita')}
 const hold=(e:MouseEvent)=>e.preventDefault()
 return <Row className="format">
  {prefixes.map(([label,prefix])=><Button key={label} title={names[label]} onMouseDown={hold} onClick={act(f=>togglePrefix(f,prefix))}>{label}</Button>)}
  {marks().map(([label,mark,keys])=><Button key={label} title={keys} onMouseDown={hold} onClick={act(f=>toggleMark(f,mark))}>{label}</Button>)}
  <Button onMouseDown={hold} onClick={act(webLink)}>{t('Web link','Enlace web')}</Button>
  <Button onClick={()=>openInsertLink(p)}>{t('Page link','Enlace de página')}</Button>
  <Button onClick={()=>show(<Excerpt page={p} selected={selectedText()}/>)}>{t('Send selection','Enviar selección')}</Button>
 </Row>
}
/** Tasks from other pages that point to this note. */
function ConnectedTasks({page:p}:{page:NotePage}){
 const {book}=useStore()
 return book.pages.map(table=>{
  const rows=table.kind==='table'?table.items.filter(i=>i.target===p.id):[]
  if(table.kind!=='table'||!rows.length)return null
  return <section key={table.id} className="related">
   <Button onClick={()=>visit(table.id)}>{'↗ '+table.title}</Button>
   {rows.map(i=><Row key={i.id}>
    <Button className="pageBtn" onClick={()=>show(<TaskEditor page={table} item={i}/>)}>{i.text}</Button>
    <Select label={t('Status','Estado')} options={stateOptions()} value={String(i.state)} onChange={v=>changePage<'table'>(table,q=>setTaskState(q.items,i.id,+v))}/>
   </Row>)}
  </section>
 })
}
interface Suggest{from:number;to:number;text:string;left:number;top:number}
function Editor({page:p}:{page:NotePage}){
 const {book}=useStore(),[suggest,setSuggest]=useState<Suggest|null>(null),[chosen,setChosen]=useState(0),composing=useRef(false)
 // Writing continues at the end of the text.
 useLayoutEffect(()=>{const field=editor.current!;field.setSelectionRange(field.value.length,field.value.length)},[])
 const needle=suggest?.text.toLowerCase()??''
 const titles=suggest?book.pages.filter(q=>q.id!==p.id&&q.title.toLowerCase().includes(needle))
  .sort((a,b)=>+b.title.toLowerCase().startsWith(needle)-+a.title.toLowerCase().startsWith(needle)).slice(0,8).map(q=>q.title):[]
 const fresh=!!suggest?.text.trim()&&!pageTitled(book,suggest.text.trim()),options=fresh?[...titles,suggest!.text.trim()]:titles
 function look(){
  const found=composing.current?null:openLink(editor.current!)
  if(found?.text!==suggest?.text)setChosen(0)
  setSuggest(found&&{...found,...caretPlace(editor.current!)})
 }
 function complete(index:number){
  const field=editor.current!,title=options[index],rest=field.value.slice(suggest!.to,suggest!.to+2)===']]'?2:0
  replaceText(field,suggest!.from,suggest!.to+rest,title+']]')
  if(fresh&&index===titles.length&&book.pages.length<500){endEdit();change(draft=>{draft.pages.push(blankPage('note',title,p.section))})}
  setSuggest(null)
 }
 function press(e:KeyboardEvent<HTMLTextAreaElement>){
  if(e.nativeEvent.isComposing)return
  const field=e.currentTarget,own=(run:()=>void)=>{e.preventDefault();e.stopPropagation();run()}
  if(suggest&&options.length){
   if(e.key==='ArrowDown'||e.key==='ArrowUp')return own(()=>setChosen((chosen+(e.key==='ArrowDown'?1:options.length-1))%options.length))
   if(e.key==='Enter'||e.key==='Tab')return own(()=>complete(Math.min(chosen,options.length-1)))
  }
  if(suggest&&e.key==='Escape')return own(()=>setSuggest(null))
  if(e.altKey)return
  if(e.ctrlKey||e.metaKey){
   const key=e.key.toLowerCase(),wide:Record<string,string>={x:'~~',h:'=='},plain:Record<string,string>={b:'**',i:'*',u:'++',e:code},mark=(e.shiftKey?wide:plain)[key]
   if(mark)own(()=>toggleMark(field,mark))
   else if(key==='enter')own(()=>toggleTask(field))
   return
  }
  if(e.key==='Enter'&&!e.shiftKey&&continueList(field))e.preventDefault()
  if(e.key==='Tab'&&indentLines(field,e.shiftKey))e.preventDefault()
 }
 function paste(e:ClipboardEvent<HTMLTextAreaElement>){
  const field=e.currentTarget,picture=[...e.clipboardData.files].find(f=>/^image\/(png|jpeg|webp)$/.test(f.type)),text=e.clipboardData.getData('text/plain').trim()
  if(picture&&!text){
   e.preventDefault()
   keepPicture(p,picture).then(words=>{const now=editor.current;if(now)replaceText(now,now.selectionStart,now.selectionEnd,words)}).catch(fail)
  }else if(field.selectionStart!==field.selectionEnd&&safeLink(text)&&!safeLink(field.value.slice(field.selectionStart,field.selectionEnd).trim())){
   e.preventDefault();toLink(field,text)
  }
 }
 return <div className="writing">
  <textarea id="editor" ref={editor} autoComplete="off" maxLength={1000000} value={p.body}
   aria-label={t('Markdown text','Texto Markdown')} placeholder={t('Write in Markdown. Type [[ to link a page.','Escribe en Markdown. Pulsa [[ para enlazar una página.')}
   aria-autocomplete="list" aria-controls={suggest?'pageList':undefined} aria-activedescendant={suggest&&options.length?'page-'+chosen:undefined}
   onChange={e=>{changePage(p,page=>{page.body=e.target.value},{},'body '+p.id);look()}} onKeyDown={press} onPaste={paste} onClick={()=>{if(suggest)look()}}
   onCompositionStart={()=>{composing.current=true}} onCompositionEnd={()=>{composing.current=false;look()}} onBlur={()=>{endEdit();setSuggest(null)}}/>
  {suggest&&!!options.length&&<div id="pageList" role="listbox" aria-label={t('Pages','Páginas')} style={{left:'min('+suggest.left+'px,calc(100% - 250px))',top:suggest.top+4}}>
   {options.map((title,n)=><div key={n} id={'page-'+n} role="option" aria-selected={n===chosen} onMouseDown={e=>{e.preventDefault();complete(n)}}>{fresh&&n===titles.length?t('New page: ','Página nueva: ')+title:title}</div>)}
  </div>}
 </div>
}
function toLink(field:HTMLTextAreaElement,address:string){
 const {value,selectionStart:a,selectionEnd:z}=field
 replaceText(field,a,z,'['+value.slice(a,z)+']('+address+')')
}
export function Note({page:p}:{page:NotePage}){
 const state=useStore(),{book,noteMode}=state,links=linked(book,p)
 return <>
  {noteMode!=='read'&&<FormatBar page={p}/>}
  <div className={'reading '+noteMode}>
   {noteMode!=='read'&&<Editor page={p}/>}
   {noteMode!=='write'&&<Reading page={p}/>}
  </div>
  <ConnectedTasks page={p}/>
  {p.art?.map((a,i)=>noteMode!=='write'&&p.body.includes('![['+a.caption+']]')?null:<figure key={i}>
   <Button onClick={()=>openArtwork(p,i)}><img src={a.data} alt={a.caption||t('Artwork','Ilustración')}/></Button>
   <figcaption>{a.caption}</figcaption>
  </figure>)}
  <Row className="insertBar">{toolbar(state).insert.map(({label,run})=><Button key={label} onClick={run}>{label}</Button>)}</Row>
  {!!p.sources.length&&<>
   <h3>{t('References','Referencias')}</h3>
   {p.sources.map((s,i)=><p key={i}>{(i+1)+'. '+s}</p>)}
  </>}
  {!!links.length&&<Row className="related">{links.map(id=><Button key={id} onClick={()=>visit(id)}>{'↗  '+lookup(book,id)!.title}</Button>)}</Row>}
 </>
}

interface Selected{text:string;box:DOMRect;source:{line:number;from:number;to:number;start:number;end:number;mark:string}|null}
const markOf:Record<string,string>=Object.fromEntries(styles.map(([mark,tag])=>[tag.toUpperCase(),mark]))
/** A selection inside one run of text is traced back to its place in the Markdown line. */
function readSelection(p:NotePage):Selected|null{
 const selection=window.getSelection(),article=document.querySelector('article')
 if(!article||!selection?.rangeCount||selection.isCollapsed)return null
 const r=selection.getRangeAt(0),text=r.toString()
 if(!article.contains(r.commonAncestorContainer)||!text.trim())return null
 const found:Selected={text,box:r.getBoundingClientRect(),source:null}
 const node=r.startContainer,parent=node.parentElement,block=parent?.closest<HTMLElement>('[data-line]')
 if(node!==r.endContainer||node.nodeType!==Node.TEXT_NODE||!parent||!block||parent.closest('button'))return found
 const line=+block.dataset.line!,raw=node.nodeValue!,source=p.body.split('\n')[line]??'',start=source.indexOf(raw)
 if(start<0||start!==source.lastIndexOf(raw))return found
 return {...found,source:{line,start,end:start+raw.length,from:start+r.startOffset,to:start+r.endOffset,mark:markOf[parent.tagName]||''}}
}
/** Floating buttons beside selected text. */
export function SelectionTools({page:p}:{page:NotePage}){
 const [selected,setSelected]=useState<Selected|null>(null),bar=useRef<HTMLDivElement>(null)
 useEffect(()=>{
  const read=()=>setSelected(readSelection(p)),hide=()=>setSelected(null)
  setSelected(null)
  document.addEventListener('selectionchange',read)
  document.addEventListener('scroll',hide,true)
  return()=>{
   document.removeEventListener('selectionchange',read)
   document.removeEventListener('scroll',hide,true)
  }
 },[p])
 useLayoutEffect(()=>{
  const n=bar.current
  if(!n||!selected)return
  const {left,top,bottom}=selected.box
  n.style.left=Math.max(6,Math.min(innerWidth-n.offsetWidth-6,left))+'px'
  n.style.top=(top>65?top-n.offsetHeight-7:bottom+6)+'px'
 },[selected])
 if(!selected)return null
 const {source,text}=selected
 function edit(rewrite:(line:string)=>string){
  const lines=p.body.split('\n')
  lines[source!.line]=rewrite(lines[source!.line])
  const body=lines.join('\n')
  if(body.length>1000000)return fail()
  changePage(p,page=>{page.body=body})
 }
 const action=(label:string,run:()=>void)=><Button key={label} onMouseDown={(e:MouseEvent)=>e.preventDefault()} onClick={()=>{setSelected(null);run()}}>{label}</Button>
 return <div className="selectionTools" ref={bar} onPointerDown={e=>e.preventDefault()}>
  {source?.mark&&action(t('Clear style','Quitar estilo'),()=>edit(line=>line.slice(0,source.start-source.mark.length)+line.slice(source.start,source.end)+line.slice(source.end+source.mark.length)))}
  {source&&!source.mark&&[['B','**'],['I','*'],['U','++'],[t('Highlight','Resaltar'),'==']].map(([label,mark])=>
   action(label,()=>edit(line=>line.slice(0,source.from)+mark+line.slice(source.from,source.to)+mark+line.slice(source.to))))}
  {action(t('Send','Enviar'),()=>show(<Excerpt page={p} selected={text}/>))}
 </div>
}
