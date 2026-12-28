// The part of Penko Calc's formula engine that Thought needs to read values from a workbook.
type Value=number|string|boolean
type Result=Value|Value[][]
/** Lookup tables read their cells only when a match is found. */
type Arg=Value|(()=>Value)
type Group=Arg[]&{width:number}
interface Budget{left:number;perFormula:number}
interface Span{col:string;start:number;end:number;op:string}
interface Spill{root:string;v?:Value;error?:string}
interface ArrayState{count:number;grids:Grid[];dirty?:boolean;busy?:boolean}
export interface Sheet{name:string;grid:Grid;tables?:Record<string,string>;merges?:string[]}
const errorText=(e:unknown)=>{const {message}=e as Error;return message.startsWith('#')?message:'#ERROR!'}
const rows=1048576, cols=16384
function column(n:number){
 let s=''
 for(;n;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s
 return s
}
function point(id:string):[number,number]{
 const m=/^([A-Z]{1,3})([1-9]\d{0,6})$/.exec(id)
 if(!m)throw Error('#REF!')
 const x=[...m[1]].reduce((a,c)=>a*26+c.charCodeAt(0)-64,0)
 if(x>cols||+m[2]>rows)throw Error('#REF!')
 return [x,+m[2]]
}
function* area(a:string,b:string){
 const [x,y]=point(a),[u,v]=point(b)
 if((Math.abs(x-u)+1)*(Math.abs(y-v)+1)>100000)throw Error('#LIMIT!')
 for(let j=Math.min(y,v);j<=Math.max(y,v);j++)
 for(let i=Math.min(x,u);i<=Math.max(x,u);i++)yield column(i)+j
}
function fail(s:string):never{throw Error(s)}
const numeric=(v:unknown):number=>Number.isFinite(Number(v))?Number(v):fail('#VALUE!')
const number=/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i
function literal(s:string):Value{
 return s.startsWith("'")?s.slice(1):number.test(s)&&Number.isFinite(+s)?+s:s
}
const power:Record<string,number>={'=':1,'<>':1,'>':1,'<':1,'>=':1,'<=':1,'&':2,'+':3,'-':3,'*':4,'/':4,'^':5}
function reference(token:string){
 const end=token.lastIndexOf('!')+1
 return (token.slice(0,end)+token.slice(end).replaceAll('$','')).toUpperCase()
}
function expression(input:string,get:(ref:string)=>Value,step:()=>void,empty:(ref:string)=>boolean):Result{
 const tok=input.match(/#(?:N\/A|DIV\/0!|VALUE!|REF!|NAME\?|NUM!|NULL!|SPILL!|CALC!)|(?:'(?:''|[^'])*'|[\p{L}_][\p{L}\p{N}_.]*)!\$?[a-z]+\$?\d+|"(?:[^"]|"")*"|\d+\.?\d*(?:e[+-]?\d+)?|\.\d+|\$?[a-z_]+\$?\d*|<>|<=|>=|\S/giu)||[]
 if(tok.length>2048)fail('#LIMIT!')
 let pos=0
 const peek=()=>tok[pos], take=()=>tok[pos++]
 const expect=(t:string)=>{if(take()!==t)fail('#ERROR!')}
 function read(min=0,run=true):Result{
  step()
  const token=take()||'',key=reference(token)
  let v:Result=0,blank=false
  const referenceValue=()=>{
   const result=get(key)
   blank=result===''&&empty(key)
   return blank&&tok.length===1?0:result
  }
  if(token==='('){v=read(0,run);expect(')')}
  else if(token==='-'||token==='+'){v=read(6,run);if(run)v=numeric(v)*(token==='-'?-1:1)}
  else if(token.startsWith('#')){if(run)fail(token.toUpperCase())}
  else if(number.test(token))v=+token
  else if(token.startsWith('"'))v=token.slice(1,-1).replaceAll('""','"')
  else if(peek()==='('){
   take()
   if(['IFERROR','IFNA','ISERROR','ISNA','ISERR'].includes(key)){
    const start=pos
    let caught=''
    try{
     v=read(0,run)
     if(run&&typeof v==='number'&&!Number.isFinite(v))fail('#NUM!')
    }catch(e){
     const message=(e as Error).message
     if(!run||!['#DIV/0!','#N/A','#NUM!','#REF!','#VALUE!','#NAME?','#NULL!','#CALC!'].includes(message))throw e
     caught=message
     pos=start;read(0,false)
    }
    if(key==='IFERROR'||key==='IFNA'){
     if(key==='IFNA'&&caught&&caught!=='#N/A')fail(caught)
     expect(',')
     const fallback=read(0,run&&!!caught)
     if(caught)v=fallback
    }else v=key==='ISNA'?caught==='#N/A':key==='ISERR'?!!caught&&caught!=='#N/A':!!caught
    expect(')')
   }else if(key==='IF'){
    const test=read(0,run);expect(',')
    const a=peek()===','||peek()===')'?0:read(0,run&&!!test)
    let b:Result=false
    if(peek()===','){take();b=peek()===')'?0:read(0,run&&!test)}
    expect(')');v=test?a:b
   }else{
    const args:Arg[]=[],groups:Group[]=[]
    while(peek()!==')'){
     const start=args.length;let width=1
     if(tok[pos+1]===':'){
      const a=reference(take());take()
      const b=(take()||'').replaceAll('$','').toUpperCase()
      const split=a.lastIndexOf('!')+1
      if(run)width=Math.abs(point(a.slice(split))[0]-point(b)[0])+1
      if(run)for(const id of area(a.slice(split),b)){
       step()
       const target=a.slice(0,split)+id,offset=args.length-start
       // A lookup depends on its key column/row and the chosen result only.
       const lazy=groups.length===1&&(key==='VLOOKUP'&&offset%width!==0||key==='HLOOKUP'&&offset>=width)||groups.length===2&&key==='XLOOKUP'
       args.push(lazy?()=>get(target):get(target))
      }
      if(key==='FILTER'&&groups.length===1&&power[peek()]===1){
       const op=take(),target=read(1,run)
       for(let i=start;i<args.length;i++)args[i]=compareValue(args[i] as Value,op,target as Value)
      }
     }else args.push(read(0,run) as Arg)
     groups.push(Object.assign(args.slice(start),{width}))
     if(peek()!==')')expect(',')
    }
    take()
    if(run){
     const nums=args.filter((n):n is number=>typeof n==='number')
     const sum=nums.reduce((a,b)=>a+b,0)
     switch(key){
      case 'TRUE':case 'FALSE':case 'NA':
       if(groups.length)fail('#ARGS!')
       if(key==='NA')fail('#N/A')
       v=key==='TRUE';break
      case 'SUM':v=sum;break
      case 'AVERAGE':v=nums.length?sum/nums.length:fail('#DIV/0!');break
      case 'COUNT':v=nums.length;break
      case 'MIN':case 'MAX':v=nums.length?nums.reduce((a,b)=>key==='MIN'?Math.min(a,b):Math.max(a,b)):0;break
      case 'ABS':v=Math.abs(numeric(args[0]));break
      default:v=more(key,args,nums,groups)
     }
    }
   }
  }else if(key.includes('!')){if(run)v=referenceValue()}
  else if(/^[A-Z]{1,3}\d+$/.test(key)){point(key);if(run)v=referenceValue()}
  else if(key==='TRUE'||key==='FALSE')v=key==='TRUE'
  else fail(token?'#NAME?':'#ERROR!')
  if(Array.isArray(v)&&pos!==tok.length)fail('#VALUE!')
  while(peek()==='%'){take();if(run)v=numeric(v)/100}
  while((power[peek()]||0)>min){
   const op=take(),start=pos
   let b=read(power[op],run)
   if(run&&power[op]===1){
    if(blank&&typeof b==='number')v=0
    if(b===''&&typeof v==='number'&&pos===start+1&&/\d$/.test(tok[start])&&empty(reference(tok[start])))b=0
   }
   blank=false
   if(!run)continue
   if(op==='&'){v=String(v)+b;if(v.length>32767)fail('#LIMIT!')}
   else if(power[op]===1)v=compareValue(v as Value,op,b as Value)
   else{
    const x=numeric(v),y=numeric(b)
    if(op==='/'&&!y)fail('#DIV/0!')
    v=op==='+'?x+y:op==='-'?x-y:op==='*'?x*y:op==='/'?x/y:x**y
   }
  }
  return v
 }
 const value=read()
 if(pos!==tok.length)fail('#ERROR!')
 if(typeof value==='string'&&value.length>32767)fail('#LIMIT!')
 if(typeof value==='number'&&!Number.isFinite(value))fail('#NUM!')
 return value
}
// Resolve local table references to ordinary A1 addresses before parsing.
function resolveTables(raw:string,id:string,tables:Record<string,string>|undefined,read:(ref:string)=>Value){
 if(!raw.includes('['))return raw
 const row=point(id)[1]
 return raw.replace(/"(?:""|[^"])*"|'(?:''|[^'])*'!|([\p{L}_][\p{L}\d_.]*)?\[(@?)([^\[\]]+)\]/gu,(full:string,name:string|undefined,current:string|undefined,field:string|undefined)=>{
  if(!field)return full
  const matches:string[]=[]
  for(const [title,ref] of Object.entries(tables||{})){
   if(name&&name.toLowerCase()!==title.toLowerCase())continue
   if(!name&&!current)continue
   const [a,b=a]=ref.split(':'),[l,t]=point(a),[r,end]=point(b)
   const first=Math.min(t,end)+1,last=Math.max(t,end)
   if(current&&(row<first||row>last))continue
   if(first>last)continue
   for(let i=Math.min(l,r);i<=Math.max(l,r);i++){
    const c=column(i)
    if(String(read(c+(first-1))).trim().toLowerCase()===field.trim().toLowerCase())
     matches.push(current?c+row:c+first+':'+c+last)
   }
  }
  if(matches.length!==1)fail('#REF!')
  return matches[0]
 })
}
function indexMerges(refs:string[]=[],cells:Map<string,string>=new Map()){
 const index=new Map<string,{root:string}>()
 for(const ref of refs){
  const parts=ref.split(':')
  if(parts.length!==2)fail('#REF!')
  const [l,t]=point(parts[0]),[r,b]=point(parts[1])
  if(l>r||t>b||parts[0]===parts[1])fail('#REF!')
  const rect={root:parts[0]}
  for(const id of area(parts[0],parts[1])){
   if(index.size>=100000)fail('#LIMIT!')
   if(index.has(id)||(id!==rect.root&&cells.has(id)))fail('#MERGE!')
   index.set(id,rect)
  }
 }
 return index
}
const arrayFormula=/^=\s*(SEQUENCE|TRANSPOSE|UNIQUE|SORT|FILTER)\s*\(/i
function compareValue(a:Value,op:string,b:Value):boolean{
 return op==='='?a===b:op==='<>'?a!==b:op==='>'?a>b:op==='<'?a<b:op==='>='?a>=b:a<=b
}
function condition(value:unknown):(x:Arg)=>boolean{
 const [,op='=',raw]=/^(<>|<=|>=|<|>|=)?([\s\S]*)$/.exec(String(value))!
 if(number.test(raw))return x=>x===''||typeof x==='boolean'?op==='<>':compareValue(Number(x),op,+raw)
 const target=raw.toLowerCase()
 if((op==='='||op==='<>')&&/[?*~]/.test(target)){
  const parts:(string|true|null)[]=[]
  for(let i=0;i<target.length;i++){
   const c=target[i]
   if(c==='~'&&['*','?','~'].includes(target[i+1]))parts.push(target[++i])
   else parts.push(c==='*'?null:c==='?'?true:c)
  }
  let budget=3000000
  return value=>{
   if(typeof value!=='string'||!value)return op==='<>'
   const s=value.toLowerCase()
   let i=0,j=0,star=-1,retry=0
   while(i<s.length){
    if(--budget<0)fail('#LIMIT!')
    if(parts[j]===null){star=j++;retry=i}
    else if(parts[j]===true||parts[j]===s[i]){i++;j++}
    else if(star>=0){i=++retry;j=star+1}
    else return op==='<>'
   }
   while(parts[j]===null){if(--budget<0)fail('#LIMIT!');j++}
   return (j===parts.length)===(op==='=')
  }
 }
 return x=>compareValue(String(x).toLowerCase(),op,target)
}
function arrayOutput(key:string,groups:Group[]):Value[][]{
 if(!groups.length)fail('#ARGS!')
 if(key==='SEQUENCE'){
  const [h,w=1,start=1,delta=1]=groups.map(g=>numeric(g[0]))
  if(groups.length>4||groups.some(g=>g.length!==1)||![h,w].every(v=>Number.isInteger(v)&&v>0)||h*w>50000)fail('#LIMIT!')
  return Array.from({length:h},(_,i)=>Array.from({length:w},(_,j)=>start+delta*(i*w+j)))
 }
 const [source,b,c]=groups as (Value[]&{width:number})[],w=source.width,h=source.length/w
 if(!Number.isInteger(h)||!h||source.length>50000)fail('#LIMIT!')
 if(key==='TRANSPOSE'){
  if(groups.length!==1)fail('#ARGS!')
  return Array.from({length:w},(_,i)=>Array.from({length:h},(_,j)=>source[j*w+i]))
 }
 const data=Array.from({length:h},(_,i)=>source.slice(i*w,i*w+w))
 if(key==='UNIQUE'){
  if(groups.length!==1)fail('#ARGS!')
  const seen=new Set<string>()
  return data.filter(row=>{const id=JSON.stringify(row);if(seen.has(id))return false;seen.add(id);return true})
 }
 if(key==='SORT'){
  const index=numeric(b?.[0]??1)-1,order=numeric(c?.[0]??1)
  if(groups.length>3||!Number.isInteger(index)||index<0||index>=w||![1,-1].includes(order))fail('#VALUE!')
  const collator=new Intl.Collator('en',{numeric:true})
  return data.sort((a,b)=>order*(typeof a[index]==='number'&&typeof b[index]==='number'?a[index]-b[index]:collator.compare(String(a[index]),String(b[index]))))
 }
 if(groups.length>3||b?.length!==h||b.width!==1)fail('#VALUE!')
 const kept=data.filter((_,i)=>!!b[i])
 return kept.length?kept:c?[[c[0]]]:fail('#CALC!')
}
// Spill values never enter the user's cell map. Re-evaluate chained arrays until stable.
function reflow(state:ArrayState){
 if(!state.dirty||state.busy)return
 state.busy=true
 try{
  const grids=state.grids
  for(const g of grids){g.spills.clear();g.cache.clear()}
  if(!state.count)return
  const unstable=new Map<Grid,Set<string>>()
  for(let pass=0;pass<10;pass++){
   const output=new Map<Grid,Map<string,Spill>>()
   let stable=true,remaining=100000
   for(const g of grids){
    const next=new Map<string,Spill>();output.set(g,next)
    for(const root of g.arrays){
     const [x,y]=point(root)
     try{
      if(remaining<=0)fail("#LIMIT!")
      const values=g.value(root,undefined,undefined,true)
      if(!Array.isArray(values))fail('#VALUE!')
      const entries:[string,Spill][]=[]
      for(let i=0;i<values.length;i++)for(let j=0;j<values[i].length;j++){
       if(x+j>cols||y+i>rows)fail('#SPILL!')
       const id=column(x+j)+(y+i),v=values[i][j]
       if(g.refs.get(root)?.has(id))fail("#CYCLE!")
       if(g.merged?.has(id)||next.has(id)||id!==root&&g.cells.has(id))fail('#SPILL!')
       if(typeof v==='number'&&!Number.isFinite(v))fail('#NUM!')
       if(--remaining<0)fail('#LIMIT!')
       entries.push([id,{root,v}])
      }
      for(const [id,item] of entries)next.set(id,item)
     }catch(e){next.set(root,{root,error:errorText(e)})}
    }
    const changed=new Set<string>()
    for(const [id,item] of next){
     const prev=g.spills.get(id)
     if(!prev||item.v!==prev.v||item.error!==prev.error||item.root!==prev.root)changed.add(item.root)
    }
    for(const [id,item] of g.spills)if(next.get(id)?.root!==item.root)changed.add(item.root)
    if(changed.size)stable=false
    unstable.set(g,changed)
   }
   for(const [g,next] of output){g.spills=next;g.cache.clear()}
   if(stable)return
  }
  for(const g of grids){
   const changed=unstable.get(g)!
   for(const [id,item] of g.spills)if(changed.has(item.root))g.spills.delete(id)
   for(const root of changed)g.spills.set(root,{root,error:'#LIMIT!'})
  }
 }finally{state.busy=false;state.dirty=false}
}
function inSpan(span:Span,id:string){
 if(!span||!id.startsWith(span.col))return false
 const n=Number(id.slice(span.col.length))
 return n>=span.start&&n<=span.end
}
// Large single-column summaries keep one interval instead of a million reverse edges.
function longSummary(formula:string):Span|undefined{
 const m=/^\s*(SUM|COUNT|COUNTA|COUNTBLANK|MIN|MAX|AVERAGE)\s*\(\s*\$?([a-z]{1,3})\$?([1-9]\d*)\s*:\s*\$?\2\$?([1-9]\d*)\s*\)\s*$/i.exec(formula)
 if(!m||Math.abs(+m[3]-+m[4])<100000)return
 const col=m[2].toUpperCase(),start=Math.min(+m[3],+m[4]),end=Math.max(+m[3],+m[4])
 point(col+end)
 return {col,start,end,op:m[1].toUpperCase()}
}
function summarizeColumn({col,start,end,op}:Span,calc:(id:string)=>Value):number{
 let count=0,sum=0,filled=0,min=Infinity,max=-Infinity
 for(let row=start;row<=end;row++){
  const value=calc(col+row)
  if(value!=='')filled++
  if(typeof value!=='number')continue
  count++;sum+=value;min=Math.min(min,value);max=Math.max(max,value)
 }
 if(op==='COUNT')return count
 if(op==='COUNTA')return filled
 if(op==='COUNTBLANK')return end-start+1-filled
 if(op==='MIN')return count?min:0
 if(op==='MAX')return count?max:0
 if(!Number.isFinite(sum))fail('#NUM!')
 if(op==='AVERAGE')return count?sum/count:fail('#DIV/0!')
 return sum
}
export class Grid{
 arrayState:ArrayState={count:0,grids:[this]}
 arrays=new Set<string>();spills=new Map<string,Spill>()
 prefix=''
 cells=new Map<string,string>()
 cache=new Map<string,Value>()
 longRanges=new Map<string,Span>()
 users=new Map<string,Set<string>>()
 refs=new Map<string,Set<string>>()
 merged?:Map<string,{root:string}>
 lookup?:Map<string,Grid>
 book?:Sheet[]
 owner?:Sheet
 constructor(data:[string,string][]=[]){
  for(const [id,s] of data)this.set(id,s)
 }
 set(id:string,s:string){
  point(id)
  if(typeof s!=='string'||s.length>32767)fail('#LIMIT!')
  if(this.arrays.delete(id)){this.arrayState.count--;this.arrayState.dirty=true}
  if(arrayFormula.test(s)){this.arrays.add(id);this.arrayState.count++}
  if(this.arrayState.count)this.arrayState.dirty=true
  if(s)this.cells.set(id,s);else this.cells.delete(id)
  if(!this.longRanges.size&&!this.users.has(id)&&!this.refs.has(id)){this.cache.delete(id);return}
  // Each edge points back to a formula, including formulas on other sheets.
  const pending:[Grid,string][]=[[this,id]],seen=new Set<string>()
  for(const [grid,key] of pending){
   const tag=grid.prefix+key
   if(seen.has(tag))continue
   seen.add(tag)
   grid.cache.delete(key)
   for(const [owner,span] of grid.longRanges)if(inSpan(span,key))pending.push([grid,owner])
   for(const user of grid.users.get(key)||[]){
    const cut=user.indexOf('!')
    pending.push(cut<0?[grid,user]:[grid.book![Number(user.slice(0,cut))].grid,user.slice(cut+1)])
   }
   grid.detach(key)
  }
 }
 target(ref:string):[Grid|undefined,string]{
  const pos=ref.lastIndexOf('!')
  if(pos<0)return [this,ref]
  const name=ref.slice(0,pos).replace(/^'|'$/g,'').replaceAll("''","'").toUpperCase()
  return [this.lookup?.get(name),ref.slice(pos+1)]
 }
 detach(id:string){
  this.longRanges.delete(id)
  for(const ref of this.refs.get(id)||[]){
   const [source,key]=this.target(ref)
   const users=source?.users.get(key)
   if(!users)continue
   users.delete(source===this?id:this.prefix+id)
   if(!users.size)source!.users.delete(key)
  }
  this.refs.delete(id)
 }
 value(id:string,budget:Budget={left:1500000,perFormula:200000},stack:Set<string>=new Set(),build=false):Result{
  reflow(this.arrayState)
  if(!build&&this.cache.has(id))return this.cache.get(id)!
  // One summary can depend on many individually small formulas. Bound each
  // formula separately while keeping an overall cap across the dependency graph.
  // Explicit budgets from import checks and scripts remain authoritative.
  if(id.includes('!')){
   const [target,key]=this.target(id)
   if(!target)fail('#REF!')
   return target.value(key,budget,stack)
  }
  const prefix=this.prefix
  const step=()=>{if(--budget.left<0)fail('#LIMIT!')}
  const calc=(k:string):Result=>{
   step()
   if(stack.has(prefix+k))fail('#CYCLE!')
   if(stack.size>180)fail('#LIMIT!')
   if(!build||k!==id){
    const item=this.spills.get(k)
    if(item){if(item.error)fail(item.error);return item.v!}
    if(this.cache.has(k))return this.cache.get(k)!
   }
   const raw=this.cells.get(k)||''
   if(!raw.startsWith('='))return literal(raw)
   stack.add(prefix+k)
   try{
   this.detach(k)
   const refs=new Set<string>();this.refs.set(k,refs)
   const readCell=(ref:string):Value=>{
    const [source,id]=this.target(ref)
    refs.add(ref)
    if(!source)fail('#REF!')
    if(!source.users.has(id))source.users.set(id,new Set())
    source.users.get(id)!.add(source===this?k:this.prefix+k)
    return (source===this?calc(id):source.value(id,budget,stack)) as Value
   }
   const formula=resolveTables(raw.slice(1),k,this.owner?.tables,readCell)
   let remaining=budget.perFormula
   const tick=()=>{step();if(--remaining<0)fail('#LIMIT!')}
   const empty=(ref:string)=>{
    const [source,address]=this.target(ref)
    return !!source&&!source.cells.has(address)&&!source.spills.has(address)
   }
   const span=longSummary(formula)
   if(span)this.longRanges.set(k,span)
   const result=span?summarizeColumn(span,id=>calc(id) as Value):expression(formula,readCell,tick,empty)
   if(Array.isArray(result)){
    if(build&&k===id)return result
    if(this.arrayState.busy&&this.arrays.has(k))return result[0][0]
    fail('#VALUE!')
   }
   this.cache.set(k,result)
   return result
   }finally{stack.delete(prefix+k)}
  }
  return calc(id)
 }
 show(id:string):Result{
  try{return this.value(id)}catch(e){return errorText(e)}
 }
}

export function link(sheets:Sheet[]){
 const state:ArrayState={count:sheets.reduce((n,s)=>n+s.grid.arrays.size,0),dirty:true,grids:sheets.map(s=>s.grid)}
 const lookup=new Map(sheets.map(s=>[s.name.toUpperCase(),s.grid]))
 for(const [i,owner] of sheets.entries()){
  const grid=owner.grid;grid.owner=owner;grid.lookup=lookup;grid.prefix=i+'!'
  grid.arrayState=state
  grid.merged=indexMerges(owner.merges,grid.cells)
  grid.book=sheets;grid.cache.clear();grid.refs.clear();grid.users.clear();grid.longRanges.clear()
 }
}
function normal(x:number){
 const z=Math.abs(x)
 if(z>38)return x<0?0:1
 const density=Math.exp(-z*z/2)/Math.sqrt(2*Math.PI)
 let tail:number
 if(z>=3){
  let r=0
  for(let i=80;i>0;i--)r=i/(z+r)
  tail=density/(z+r)
 }else{
  let term=z,sum=z
  for(let i=3;i<101;i+=2){term*=z*z/i;sum+=term}
  tail=.5-density*sum
 }
 return x<0?tail:1-tail
}
function more(key:string,args:Arg[],nums:number[]=[],groups:Group[]=[]):Result{
 const [a,b,c]=args
 const resolve=(v:Arg):Value=>typeof v==='function'?v():v
 const s=String(a??''),n=()=>numeric(a),k=()=>numeric(b)
 const ordered=()=>nums.slice().sort((a,b)=>a-b)
 switch(key){
  case 'SEQUENCE':case 'TRANSPOSE':case 'SORT':case 'UNIQUE':case 'FILTER':return arrayOutput(key,groups)
  case 'SUMPRODUCT':{
   const first=groups[0]
   if(!first||groups.some(g=>g.length!==first.length||g.width!==first.width))fail('#VALUE!')
   return first.reduce<number>((sum,_,i)=>sum+groups.reduce((v,g)=>v*(typeof g[i]==='number'?g[i] as number:0),1),0)
  }
  case 'AVERAGEIF':case 'AVERAGEIFS':case 'MINIFS':case 'MAXIFS':{
   const one=key==='AVERAGEIF'
   if(one&&(groups.length<2||groups.length>3))fail('#ARGS!')
   const [values,...criteria]=one?[groups[2]||groups[0],groups[0],groups[1]]:groups
   if(!values||!criteria.length||criteria.length%2)fail('#ARGS!')
   const tests:((i:number)=>boolean)[]=[]
   for(let j=0;j<criteria.length;j+=2){
    const g=criteria[j],v=criteria[j+1]
    if(g.length!==values.length||g.width!==values.width||v.length!==1)fail('#VALUE!')
    const test=condition(v[0])
    tests.push(i=>test(g[i]))
   }
   const found=values.filter((v,i):v is number=>Number.isFinite(v)&&tests.every(check=>check(i)))
   if(key==='MINIFS'||key==='MAXIFS')return found.length?found.reduce((x,y)=>key==='MINIFS'?Math.min(x,y):Math.max(x,y)):0
   return found.length?found.reduce((x,y)=>x+y,0)/found.length:fail('#DIV/0!')
  }
  case 'COUNTIFS':case 'SUMIFS':{
   const first=groups[0],start=key==='SUMIFS'?1:0
   if(groups.length<start+2||(groups.length-start)%2)fail('#ARGS!')
   const predicates:((i:number)=>boolean)[]=[]
   for(let i=start;i<groups.length;i+=2){
    const values=groups[i],test=groups[i+1]
    if(test.length!==1||values.length!==first.length||values.width!==first.width)fail('#VALUE!')
    const match=condition(test[0])
    predicates.push(j=>match(values[j]))
   }
   return first.reduce<number>((total,v,i)=>total+(predicates.every(test=>test(i))?(start?typeof v==='number'?v:0:1):0),0)
  }
  case 'DATE':case 'YEAR':case 'MONTH':case 'DAY':case 'EDATE':case 'EOMONTH':case 'DAYS':{
   const day=86400000,epoch=Date.UTC(1899,11,30)
   const serial=(ms:number)=>{
    const v=(ms-epoch)/day
    if(!Number.isFinite(v)||v<2||v>2958465)fail('#NUM!')
    return v<=60?v-1:v
   }
   if(key==='DAYS')return Math.trunc(n())-Math.trunc(k())
   if(key==='DATE'){
    let y=Math.trunc(n())
    if(y<0)fail('#NUM!')
    if(y<1900)y+=1900
    return serial(Date.UTC(y,Math.trunc(k())-1,Math.trunc(numeric(c))))
   }
   const v=Math.floor(n())
   if(v<1||v>2958465||v===60)fail('#NUM!')
   const date=new Date(epoch+(v<60?v+1:v)*day)
   const y=date.getUTCFullYear(),m=date.getUTCMonth(),d=date.getUTCDate()
   if(key==='YEAR')return y
   if(key==='MONTH')return m+1
   if(key==='DAY')return d
   const target=m+Math.trunc(k()),last=Date.UTC(y,target+1,0)
   return serial(key==='EOMONTH'?last:Date.UTC(y,target,Math.min(d,new Date(last).getUTCDate())))
  }
  case 'VARP':case 'STDEVP':case 'VAR':case 'STDEV':{
   const sample=key.endsWith('P')?0:1
   if(nums.length<=sample)fail('#DIV/0!')
   let mean=0,total=0,i=0
   for(const v of nums){const delta=v-mean;mean+=delta/++i;total+=delta*(v-mean)}
   const variance=total/(i-sample)
   return key.startsWith('VAR')?variance:Math.sqrt(variance)
  }
  case 'PERCENTILE':{
   const values=groups[0]?.filter((v):v is number=>typeof v==='number').sort((x,y)=>x-y),p=numeric(groups[1]?.[0])
   if(!values?.length||p<0||p>1)fail('#NUM!')
   const index=(values.length-1)*p,i=Math.floor(index)
   return values[i]+(index-i)*(values[Math.ceil(index)]-values[i])
  }
  case 'CORREL':{
   const [xs,ys]=groups
   if(!xs||xs.length!==ys?.length)fail('#N/A')
   let count=0,mx=0,my=0,xx=0,yy=0,xy=0
   xs.forEach((x,i)=>{
    const y=ys[i]
    if(typeof x!=='number'||typeof y!=='number')return
    const dx=x-mx,dy=y-my
    count++;mx+=dx/count;my+=dy/count
    xx+=dx*(x-mx);yy+=dy*(y-my);xy+=dx*(y-my)
   })
   if(!xx||!yy)fail('#DIV/0!')
   return xy/Math.sqrt(xx*yy)
  }
  case 'SLN':return numeric(c)>0?(n()-k())/numeric(c):fail('#NUM!')
  case 'NPER':{
   const rate=n(),pay=k(),principal=numeric(c),future=numeric(args[3]??0),due=numeric(args[4]??0)
   if(rate<=-1||![0,1].includes(due))fail('#NUM!')
   if(!rate)return pay?-(principal+future)/pay:fail('#DIV/0!')
   const stream=pay*(1+rate*due)
   return Math.log((stream-rate*future)/(stream+rate*principal))/Math.log1p(rate)
  }
  case 'PMT':case 'FV':case 'PV':{
   if(args.length<3||args.length>5)fail('#ARGS!')
   const rate=n(),periods=k(),third=numeric(c),fourth=numeric(args[3]??0),due=numeric(args[4]??0)
   if(rate<=-1||periods<0||![0,1].includes(due))fail('#NUM!')
   const delta=Math.expm1(periods*Math.log1p(rate)),factor=1+delta
   const annuity=rate===0?periods:delta/rate*(1+rate*due)
   if(key==='PMT')return annuity?-(third*factor+fourth)/annuity:fail('#DIV/0!')
   if(key==='PV')return -(third*annuity+fourth)/factor
   return -(fourth*factor+third*annuity)
  }
  case 'NORMSDIST':
   if(args.length!==1)fail('#ARGS!')
   return normal(n())
  case 'NORMDIST':{
   if(args.length!==4)fail('#ARGS!')
   const sigma=numeric(c),z=(n()-k())/sigma
   if(sigma<=0)fail('#NUM!')
   return args[3]?normal(z):Math.exp(-z*z/2)/(sigma*Math.sqrt(2*Math.PI))
  }
  case 'EFFECT':case 'NOMINAL':{
   if(args.length!==2)fail('#ARGS!')
   const rate=n(),periods=Math.trunc(k())
   if(rate<=0||periods<1)fail('#NUM!')
   return key==='EFFECT'?Math.expm1(periods*Math.log1p(rate/periods)):periods*Math.expm1(Math.log1p(rate)/periods)
  }
  case 'SYD':{
   if(args.length!==4)fail('#ARGS!')
   const life=numeric(c),period=numeric(args[3])
   if(life<=0||period<1||period>life)fail('#NUM!')
   return (n()-k())*2*(life-period+1)/(life*(life+1))
  }
  case 'IPMT':case 'PPMT':{
   if(args.length<4||args.length>6)fail('#ARGS!')
   const rate=n(),per=k(),periods=numeric(c),pv=numeric(args[3]),future=numeric(args[4]??0),due=numeric(args[5]??0)
   if(per<1||per>periods||!Number.isInteger(per))fail('#NUM!')
   const payment=more('PMT',[rate,periods,pv,future,due]) as number
   const interest=rate===0||due&&per===1?0:rate*(more('FV',[rate,per-1,payment,pv,due]) as number)/(1+rate*due)
   return key==='IPMT'?interest:payment-interest
  }
  case 'XNPV':{
   if(groups.length!==3||groups[0].length!==1)fail('#ARGS!')
   const [,cash,dates]=groups as unknown as number[][],rate=n()
   if(rate<=-1||!cash.length||cash.length!==dates.length)fail('#NUM!')
   if(!cash.every(v=>Number.isFinite(v))||!dates.every(v=>Number.isFinite(v)))fail('#VALUE!')
   const start=Math.floor(dates[0])
   if(start<1||dates.some(d=>d<start))fail('#NUM!')
   return cash.reduce((total,v,i)=>total+v/(1+rate)**((Math.floor(dates[i])-start)/365),0)
  }
  case 'NPV':{
   if(args.length<2||n()<=-1)fail('#NUM!')
   let i=0
   return args.slice(1).reduce<number>((sum,v)=>typeof v==='number'?sum+v/(1+n())**(++i):sum,0)
  }
  case 'INDEX':{
   const list=groups[0],i=numeric(groups[1]?.[0]),j=numeric(groups[2]?.[0]??1)
   if(!Number.isInteger(i)||!Number.isInteger(j)||i<1||j<1||j>list.width||i*list.width>list.length)fail('#REF!')
   return list[(i-1)*list.width+j-1] as Value
  }
  case 'XMATCH':case 'XLOOKUP':{
   const list=groups[1],lookup=key==='XLOOKUP',dest=groups[2],p=lookup?4:2
   if(!list||lookup&&!dest||groups.length>p+2)fail('#ARGS!')
   if(list.width!==1&&list.width!==list.length||lookup&&(dest.length!==list.length||dest.width!==list.width))fail('#VALUE!')
   const mode=numeric(groups[p]?.[0]??0),dir=numeric(groups[p+1]?.[0]??1)
   if(![-1,0,1].includes(mode)||![1,-1].includes(dir))fail('#VALUE!')
   const norm=(v:Arg)=>(typeof v==='string'?v.toLowerCase():v) as Value,target=norm(a)
   let found=-1,best:Value=0
   for(let i=dir===1?0:list.length-1;i>=0&&i<list.length;i+=dir){
    const v=norm(list[i])
    if(typeof v!==typeof target)continue
    if(v===target){found=i;break}
    if(mode===1&&v>target&&(found<0||v<best)||mode===-1&&v<target&&(found<0||v>best)){found=i;best=v}
   }
   if(found<0)return lookup&&groups[3]?groups[3][0] as Value:fail('#N/A')
   return lookup?resolve(dest[found]):found+1
  }
  case 'MATCH':case 'VLOOKUP':case 'HLOOKUP':{
   const list=groups[1],dest=groups[2],table=key!=='MATCH',horizontal=key==='HLOOKUP'
   if(!list||groups.length>(table?4:3)||table&&!dest)fail('#ARGS!')
   if(!table&&list.width!==1&&list.width!==list.length)fail('#VALUE!')
   const stride=key==='VLOOKUP'?list.width:1,count=horizontal?list.width:list.length/stride
   const offset=table?numeric(dest[0])-1:0
   if(!Number.isInteger(offset)||offset<0||offset>=(horizontal?list.length/list.width:stride))fail('#REF!')
   const mode=table?Number(Boolean(groups[3]?.[0]??true)):numeric(dest?.[0]??1)
   if(![0,1,-1].includes(mode))fail('#VALUE!')
   const norm=(v:Arg)=>(typeof v==='string'?v.toLowerCase():v) as Value,target=norm(a)
   let found=-1
   for(let i=0;i<count;i++){
    const v=norm(list[i*stride])
    if(typeof v!==typeof target)continue
    if(!mode&&v===target){found=i;break}
    if(mode===1&&v<=target||mode===-1&&v>=target)found=i
   }
   if(found<0)fail('#N/A')
   return table?resolve(list[found*stride+offset*(horizontal?list.width:1)]):found+1
  }
  case 'COUNTA':return args.filter(v=>v!=='').length
  case 'PRODUCT':return nums.length?nums.reduce((v,x)=>v*x,1):0
  case 'SUMSQ':return nums.reduce((v,x)=>v+x*x,0)
  case 'MEDIAN':{const sorted=ordered(),i=sorted.length>>1;return sorted.length%2?sorted[i]:(sorted[i]+sorted[i-1])/2}
  case 'AND':return args.every(Boolean)
  case 'OR':return args.some(Boolean)
  case 'NOT':return !a
  case 'MOD':return k()?n()-k()*Math.floor(n()/k()):fail('#DIV/0!')
  case 'POWER':return n()**k()
  case 'SQRT':return Math.sqrt(n())
  case 'INT':return Math.floor(n())
  case 'SIGN':return Math.sign(n())
  case 'PI':return Math.PI
  case 'EXP':return Math.exp(n())
  case 'LN':return Math.log(n())
  case 'LOG10':return Math.log10(n())
  case 'FLOOR':case 'CEILING':{const f=b===undefined?1:k();return Math[key==='FLOOR'?'floor':'ceil'](n()/f)*f}
  case 'ROWS':case 'COLUMNS':{
   if(groups.length!==1)fail('#ARGS!')
   return key==='ROWS'?groups[0].length/groups[0].width:groups[0].width
  }
  case 'COUNTBLANK':return args.filter(x=>x==='').length
  case 'TEXTJOIN':{
   if(groups.length<3||groups[0].length!==1||groups[1].length!==1)fail('#ARGS!')
   const parts=args.slice(2).filter(v=>!b||v!=='').map(String)
   if(parts.reduce((len,v)=>len+v.length,0)+Math.max(0,parts.length-1)*s.length>32767)fail('#VALUE!')
   return parts.join(s)
  }
  case 'CLEAN':return s.replace(/[\x00-\x1f]/g,'')
  case 'PROPER':return s.toLowerCase().replace(/(^|[^\p{L}])(\p{L})/gu,(_,p,x)=>p+x.toUpperCase())
  case 'FIND':{
   const start=c===undefined?1:Math.trunc(numeric(c)),str=String(b)
   const idx=str.indexOf(s,start-1)
   if(start<1||start>str.length+1||idx<0)fail('#VALUE!')
   return idx+1
  }
  case 'SUBSTITUTE':{
   if(args.length<3||args.length>4)fail('#ARGS!')
   const from=String(b),to=String(c),nth=args.length===4?Math.trunc(numeric(args[3])):null
   if(nth!==null&&nth<1)fail('#VALUE!')
   if(!from)return s
   let offset=0,result='',count=0
   for(;;){
    const i=s.indexOf(from,offset)
    if(i<0)return result+s.slice(offset)
    result+=s.slice(offset,i)+(++count===nth||nth===null?to:from)
    if(result.length>32767)fail('#VALUE!')
    offset=i+from.length
   }
  }
  case 'REPLACE':{
   const start=Math.trunc(k())-1,len=Math.trunc(numeric(c))
   if(start<0||len<0||args.length!==4)fail('#VALUE!')
   return s.slice(0,start)+args[3]+s.slice(start+len)
  }
  case 'REPT':{
   const count=Math.trunc(k())
   if(count<0||s.length*count>32767)fail('#VALUE!')
   return s?s.repeat(count):''
  }
  case 'UNICHAR':{
   const cp=Math.trunc(n())
   if(cp<=0||cp>1114111||cp>=55296&&cp<=57343)fail('#VALUE!')
   return String.fromCodePoint(cp)
  }
  case 'UNICODE':return s.codePointAt(0)??fail('#VALUE!')
  case 'ROUND':case 'TRUNC':case 'ROUNDUP':case 'ROUNDDOWN':{
   const digits=b===undefined&&key==='TRUNC'?0:Math.trunc(k())
   if(digits>308)return n()
   if(digits< -308)return key==='ROUNDUP'&&n()?fail('#NUM!'):0
   const scale=(x:number,d:number)=>{const [m,e]=String(x).split('e');return Number(m+'e'+(Number(e||0)+d))}
   const v=scale(Math.abs(n()),digits)
   if(!Number.isFinite(v))return n()
   return Math.sign(n())*scale(key==='ROUND'?Math.round(v):key==='ROUNDUP'?Math.ceil(v):Math.floor(v),-digits)||0
  }
  case 'QUOTIENT':return k()?Math.trunc(n()/k()):fail('#DIV/0!')
  case 'ISEVEN':case 'ISODD':return Math.abs(Math.trunc(n()))%2===(key==='ISEVEN'?0:1)
  case 'EVEN':case 'ODD':{
   const m=Math.ceil(Math.abs(n()))
   return (n()<0?-1:1)*(m+(m%2===(key==='EVEN'?0:1)?0:1))
  }
  case 'FACT':{
   if(n()<0||n()>=171)fail('#NUM!')
   let result=1
   for(let i=2;i<=n();i++)result*=i
   return result
  }
  case 'GCD':case 'LCM':{
   if(!nums.length||nums.some(v=>v<0||!Number.isSafeInteger(Math.trunc(v))))fail('#NUM!')
   return nums.map(Math.trunc).reduce((x,y)=>{
    let i=x,j=y
    while(j)[i,j]=[j,i%j]
    const v=key==='GCD'?i:i?x/i*y:0
    return Number.isSafeInteger(v)?v:fail('#NUM!')
   })
  }
  case 'LOG':return Math.log(n())/Math.log(b===undefined?10:k())
  case 'DEGREES':return n()*180/Math.PI
  case 'RADIANS':return n()*Math.PI/180
  case 'SIN':case 'COS':case 'TAN':case 'ASIN':case 'ACOS':case 'ATAN':
  case 'SINH':case 'COSH':case 'TANH':return Math[key.toLowerCase() as 'sin'|'cos'|'tan'|'asin'|'acos'|'atan'|'sinh'|'cosh'|'tanh'](n())
  case 'TIME':{
   const parts=[n(),k(),numeric(c)].map(Math.trunc)
   const seconds=parts[0]*3600+parts[1]*60+parts[2]
   if(seconds<0||parts.some(v=>v>32767))fail('#NUM!')
   return seconds%86400/86400
  }
  case 'HOUR':case 'MINUTE':case 'SECOND':{
   if(n()<0)fail('#NUM!')
   const seconds=Math.round(n()%1*86400)%86400
   return key==='HOUR'?Math.floor(seconds/3600):key==='MINUTE'?Math.floor(seconds/60)%60:seconds%60
  }
  case 'WEEKDAY':{
   const d=Math.floor(n()),type=b===undefined?1:Math.trunc(k())
   if(d<0||d>2958465||![1,2,3,11,12,13,14,15,16,17].includes(type))fail('#NUM!')
   const start=type===1?0:type>=11?(type-10)%7:1
   return (d+6-start+7)%7+(type===3?0:1)
  }
  case 'LEN':return s.length
  case 'UPPER':return s.toUpperCase()
  case 'LOWER':return s.toLowerCase()
  case 'TRIM':return s.trim().replace(/\s+/g,' ')
  case 'LEFT':case 'RIGHT':{
   const length=b===undefined?1:Math.trunc(k())
   if(length<0)fail('#VALUE!')
   return key==='LEFT'?s.slice(0,length):length?s.slice(-length):''
  }
  case 'MID':{
   const start=Math.trunc(k())-1,length=Math.trunc(numeric(c))
   if(start<0||length<0)fail('#VALUE!')
   return s.slice(start,start+length)
  }
  case 'CONCATENATE':case 'CONCAT':if(args.reduce<number>((n,x)=>n+String(x).length,0)>32767)fail('#LIMIT!');return args.join('')
  case 'EXACT':return a===b
  case 'VALUE':return n()
  case 'ISNUMBER':return typeof a==='number'
  case 'ISTEXT':return typeof a==='string'&&a!==''
  case 'LARGE':case 'SMALL':{
   const list=groups[0].filter((x):x is number=>typeof x==='number').sort((a,b)=>a-b)
   const i=numeric(groups[1]?.[0]);return list[key==='LARGE'?list.length-i:i-1]??fail('#NUM!')
  }
  case 'RANK':{
   const list=groups[1]||[]
   if(!list.includes(a))fail('#N/A')
   return 1+list.filter(v=>typeof v==='number'&&(groups[2]?.[0]?v<(a as number):v>(a as number))).length
  }
  case 'SUMIF':case 'COUNTIF':{
   if(!groups[1])fail('#ERROR!')
   const test=condition(groups[1][0])
   const list=groups[2]||groups[0]
   return groups[0].reduce<number>((total,x,i)=>{
    const yes=test(x)
    return total+(yes?(key==='COUNTIF'?1:typeof list[i]==='number'?list[i] as number:0):0)
   },0)
  }
  default:fail('#NAME?')
 }
}

export type SheetData={name:string;cells:[string,string][]}
/** Calculates one range as text, with a limit on its size. */
export function readRange(sheets:SheetData[],tab:number,range:string):string[][]{
 const list=sheets.map((s):Sheet=>({name:s.name,grid:new Grid(s.cells)}));link(list)
 const [start,end]=range.split(':'),[x,y]=point(start),[u,v]=point(end)
 if(u<x||v<=y||u-x>=16||v-y>500)throw Error()
 const matrix:string[][]=[]
 for(let r=y;r<=v;r++){
  const row:string[]=[]
  for(let c=x;c<=u;c++){
   const value=String(list[tab].grid.show(column(c)+r)??'')
   if(value.length>4000)throw Error()
   row.push(value)
  }
  matrix.push(row)
 }
 return matrix
}
