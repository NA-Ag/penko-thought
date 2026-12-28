// Editing helpers for the Markdown field. Changes go in as typing, so the field's own undo keeps every step.
const marker=/^(\s*)([-*+]|\d{1,9}[.)]|>)(\s+)(\[[ xX]\]\s+)?/

export function replaceText(field:HTMLTextAreaElement,from:number,to:number,text:string,start=from+text.length,end=start){
 if(field.value.length-(to-from)+text.length>field.maxLength)return
 field.focus();field.setSelectionRange(from,to)
 const done=!text&&from===to||document.execCommand(text?'insertText':'delete',false,text)
 if(!done){field.setRangeText(text,from,to,'end');field.dispatchEvent(new Event('input',{bubbles:true}))}
 field.setSelectionRange(start,end)
}
function lineRange({value}:{value:string},from:number,to:number){
 const start=value.lastIndexOf('\n',from-1)+1,end=value.indexOf('\n',Math.max(from,to-(to>from&&value[to-1]==='\n'?1:0)))
 return [start,end<0?value.length:end] as const
}
const inFence=(before:string)=>(before.match(/^\s*```/gm)||[]).length%2===1

/** Adds the marks around the selection, or takes them away. */
export function toggleMark(field:HTMLTextAreaElement,mark:string){
 const {value,selectionStart:a,selectionEnd:z}=field,n=mark.length,text=value.slice(a,z)
 // A star on each side is italics only when it is not half of a bold mark.
 const single=(i:number,step:number)=>mark!=='*'||value[i+step]!=='*'||value[i+2*step]==='*'
 if(value.slice(a-n,a)===mark&&value.slice(z,z+n)===mark&&a>=n&&single(a-n,-1)&&single(z,1))return replaceText(field,a-n,z+n,text,a-n,z-n)
 if(text.length>=2*n&&text.startsWith(mark)&&text.endsWith(mark)&&(mark!=='*'||!text.startsWith('**')))return replaceText(field,a,z,text.slice(n,-n),a,z-2*n)
 replaceText(field,a,z,mark+text+mark,a+n,z+n)
}
/** Starts every selected line with a heading, a task, a quotation or a list, or removes it. */
export function togglePrefix(field:HTMLTextAreaElement,prefix:string){
 const {value,selectionStart:a,selectionEnd:z}=field,[from,to]=lineRange(field,a,z),lines=value.slice(from,to).split('\n')
 const numbered=prefix==='1. ',full=lines.filter(line=>line.trim()),used=full.length?full:lines
 const has=(line:string)=>numbered?/^\s*\d+\. /.test(line):prefix==='- '?/^\s*- (?!\[[ xX]\] )/.test(line):line.trimStart().startsWith(prefix)
 const on=used.every(has)
 let n=0
 const next=lines.map(line=>{
  if(!line.trim()&&used===full)return line
  const indent=line.match(/^\s*/)![0],bare=line.slice(indent.length).replace(prefix[0]==='#'?/^#{1,6} /:/^(?:[-*+] (?:\[[ xX]\] )?|\d+[.)] |> )/,'')
  return indent+(on?'':numbered?++n+'. ':prefix)+bare
 }).join('\n')
 const caret=Math.max(from,a+next.split('\n')[0].length-lines[0].length)
 replaceText(field,from,to,next,a===z?caret:from,a===z?caret:from+next.length)
}
/** Continues a list on the next line. An empty item ends it. */
export function continueList(field:HTMLTextAreaElement):boolean{
 const {value,selectionStart:a,selectionEnd:z}=field,[from,to]=lineRange(field,a,a)
 const line=value.slice(from,to),m=marker.exec(line)
 if(!m||a-from<m[0].length||inFence(value.slice(0,from)))return false
 if(!line.slice(m[0].length).trim()){replaceText(field,from,Math.max(to,z),'');return true}
 const number=parseInt(m[2]),next=number>=0?number+1+m[2].slice(-1):m[2]
 replaceText(field,a,z,'\n'+m[1]+next+m[3]+(m[4]?'[ ] ':''))
 return true
}
/** Moves list items in or out. Outside a list the key keeps its usual use. */
export function indentLines(field:HTMLTextAreaElement,out:boolean):boolean{
 const {value,selectionStart:a,selectionEnd:z}=field,[from,to]=lineRange(field,a,z),lines=value.slice(from,to).split('\n')
 if(!lines.some(line=>marker.test(line)&&line.trimStart()[0]!=='>'))return false
 const next=lines.map(line=>out?line.replace(/^(?: {1,2}|\t)/,''):line.trim()?'  '+line:line)
 const caret=Math.max(from,a+next[0].length-lines[0].length),text=next.join('\n')
 if(text!==lines.join('\n'))replaceText(field,from,to,text,a===z?caret:from,a===z?caret:from+text.length)
 return true
}
/** Ticks the task on the current line, or turns the line into one. */
export function toggleTask(field:HTMLTextAreaElement){
 const {value,selectionStart:a}=field,[from,to]=lineRange(field,a,a),line=value.slice(from,to)
 const next=/^\s*[-*+] \[[ xX]\] /.test(line)?line.replace(/\[([ xX])\]/,(_,x:string)=>x===' '?'[x]':'[ ]')
  :line.replace(/^(\s*)(?:[-*+] )?/,'$1- [ ] ')
 replaceText(field,from,to,next,Math.max(from,a+next.length-line.length))
}
/** The unfinished [[title before the cursor. */
export function openLink(field:HTMLTextAreaElement){
 if(field.selectionStart!==field.selectionEnd)return null
 const at=field.selectionStart,m=/(!?)\[\[([^[\]\n]{0,120})$/.exec(field.value.slice(Math.max(0,at-125),at))
 return m&&!m[1]?{from:at-m[2].length,to:at,text:m[2]}:null
}
/** Where the cursor is on screen, found by laying out the same text in a hidden copy of the field. */
export function caretPlace(field:HTMLTextAreaElement){
 const style=getComputedStyle(field),copy=document.createElement('div'),point=document.createElement('span')
 for(const k of ['font','lineHeight','letterSpacing','padding','borderWidth','boxSizing','wordSpacing','tabSize'] as const)copy.style[k]=style[k]
 Object.assign(copy.style,{position:'absolute',visibility:'hidden',top:'0',left:'0',width:field.clientWidth+'px',whiteSpace:'pre-wrap',overflowWrap:'break-word'})
 copy.textContent=field.value.slice(0,field.selectionStart);point.textContent='\u200b'
 copy.append(point);document.body.append(copy)
 const place={left:point.offsetLeft,top:point.offsetTop+point.offsetHeight-field.scrollTop}
 copy.remove()
 return {left:place.left+field.offsetLeft,top:Math.min(place.top,field.clientHeight)+field.offsetTop}
}
