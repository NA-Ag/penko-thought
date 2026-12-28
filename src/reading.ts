/** Lines of a note that are shown together. `at` is the first line, counted from zero. */
export type Block={kind:'line'|'rule';at:number}|{kind:'list';at:number;count:number}|{kind:'code';at:number;text:string}|{kind:'table';at:number;head:string[];rows:{at:number;cells:string[]}[];align:('left'|'center'|'right'|undefined)[]}
export const listLine=/^(\s*)([-*+]|\d{1,9}[.)])\s+(?!\[[ xX]\] )(.*)$/
export const taskLine=/^(\s*)[-*+] \[([ xX])\] (.*)$/
const divider=/^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/

/** Splits a table line into cells. A bar after a backslash, or inside a page link, is text. */
export function tableCells(line:string){
 const cells=line.trim().replace(/^\|/,'').replace(/([^\\]|^)\|$/,'$1').replace(/\\\||\[\[[^\]]*\]\]/g,part=>part.replaceAll('|','\n').replace('\\','')).split('|')
 return cells.map(c=>c.trim().replaceAll('\n','|'))
}
export function readBlocks(lines:string[]):Block[]{
 const out:Block[]=[]
 for(let i=0;i<lines.length;i++){
  const s=lines[i],at=i
  if(!s.trim())continue
  if(/^\s*```/.test(s)){
   const code:string[]=[]
   while(++i<lines.length&&!/^\s*```\s*$/.test(lines[i]))code.push(lines[i])
   out.push({kind:'code',at,text:code.join('\n')})
  }else if(s.includes('|')&&lines[i+1]?.includes('-')&&divider.test(lines[i+1])&&tableCells(s).length===tableCells(lines[i+1]).length){
   const align=tableCells(lines[i+1]).map(c=>c.endsWith(':')?c.startsWith(':')?'center' as const:'right' as const:c.startsWith(':')?'left' as const:undefined)
   const rows:{at:number;cells:string[]}[]=[]
   for(i+=2;i<lines.length&&lines[i].includes('|');i++)rows.push({at:i,cells:tableCells(lines[i])})
   i--;out.push({kind:'table',at,head:tableCells(s),rows,align})
  }else if(/^\s*(?:(?:-\s*){3,}|(?:\*\s*){3,}|(?:_\s*){3,})$/.test(s))out.push({kind:'rule',at})
  else if(listLine.test(s)){
   while(i+1<lines.length&&listLine.test(lines[i+1]))i++
   out.push({kind:'list',at,count:i-at+1})
  }else out.push({kind:'line',at})
 }
 return out
}
/** Only web and mail addresses open. */
export const safeLink=(address:string)=>/^(?:https?:\/\/|mailto:)[^\s]+$/i.test(address)?address:''
