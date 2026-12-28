import {createRef} from 'react'
import {t} from './language'
import {blankPage,uid,type BoardPage,type Card,type Page} from './model'

export interface View{x:number;y:number;z:number;fit?:boolean;ready?:boolean}
export type Nib='free'|'line'|'box'|'oval'
/** Position and zoom of each board. They are not saved with the notebook. */
export const views=new Map<string,View>()
export const desk=createRef<HTMLDivElement>()
export const cardColors=['#ffdf88','#b9ead6','#bfe2fa','#e1d0fa','#ffc4af','#fffdf5']

export function viewOf(p:BoardPage){
 let view=views.get(p.id)
 if(!view)views.set(p.id,view={x:0,y:0,z:1})
 return view
}
export function newCard(p:BoardPage,text:string,target?:string):Card{
 const [x,y]=freeSpot(p,0,0)
 return {id:uid(),text,target,x,y,color:p.items.length%6}
}
export const members=(p:BoardPage,i:Card)=>i.cluster?p.items.filter(q=>q.cluster===i.cluster):[i]
export function freeSpot(p:BoardPage,x:number,y:number):[number,number]{
 const near=(a:number,b:number)=>p.items.some(item=>Math.abs(item.x-a)<224&&Math.abs(item.y-b)<140)
 if(!near(x,y))return [x,y]
 for(let radius=1;radius<=60;radius++){
  for(let i=-radius;i<=radius;i++){
   for(const [dx,dy] of [[i,radius],[radius,i],[i,-radius],[-radius,i]]){
    const a=x+dx*230,b=y+dy*150
    if(!near(a,b))return [a,b]
   }
  }
 }
 return [x,y]
}
/** Hides folded branches. Shared descendants stay if another open path still reaches them. */
export function visibleBoard(p:BoardPage):BoardPage{
 if(!p.items.some(i=>i.folded))return p
 const children=new Map(p.items.map((i):[string,string[]]=>[i.id,[]])),targets=new Set<string>()
 for(const [a,b] of p.edges){children.get(a)!.push(b);targets.add(b)}
 const roots=p.items.filter(i=>!targets.has(i.id)).map(i=>i.id)
 const folded=new Set(p.items.filter(i=>i.folded).map(i=>i.id))
 function walk(stack:string[],seen:Set<string>,stop:boolean){
  while(stack.length){
   const id=stack.pop()!
   if(seen.has(id))continue
   seen.add(id)
   if(!stop||!folded.has(id))stack.push(...children.get(id)!)
  }
 }
 const all=new Set<string>(),visible=new Set<string>()
 walk([...roots],all,false)
 // A closed loop may have no natural root.
 for(const {id} of p.items)if(!all.has(id)){roots.push(id);walk([id],all,false)}
 walk(roots,visible,true)
 return {...p,items:p.items.filter(i=>visible.has(i.id)),edges:p.edges.filter(([a,b])=>visible.has(a)&&visible.has(b)&&!folded.has(a))}
}
type Point={x:number;y:number}
/** Path of the line between two cards, from their nearest sides. */
export function connector(a:Point,b:Point){
 const x=a.x+104,y=a.y+62,u=b.x+104,v=b.y+62
 const dx=Math.sign(u-x)*104,dy=Math.sign(v-y)*62
 if(Math.abs(u-x)>224&&(Math.abs(v-y)<140||Math.abs(u-x)>=Math.abs(v-y)))
  return 'M'+(x+dx)+' '+y+' C'+(x+u)/2+' '+y+' '+(x+u)/2+' '+v+' '+(u-dx)+' '+v
 if(Math.abs(v-y)>124)
  return 'M'+x+' '+(y+dy)+' C'+x+' '+(y+v)/2+' '+u+' '+(y+v)/2+' '+u+' '+(v-dy)
 return 'M'+x+' '+y+' L'+u+' '+v
}
/** Smallest box holding every card and pen stroke. */
export function bounds(p:BoardPage){
 let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity
 const add=(x:number,y:number)=>{left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)}
 for(const i of p.items){add(i.x,i.y);add(i.x+208,i.y+124)}
 for(const s of p.ink)for(let i=0;i<s.points.length;i+=2)add(s.points[i],s.points[i+1])
 return left===Infinity?null:{left,top,right,bottom}
}
export function templates():{name:string;labels:string[];flow?:boolean}[]{
 return [
  {name:t('Idea map','Mapa de ideas'),labels:t('Big idea|Questions|Resources|Next steps|People','Idea central|Preguntas|Recursos|Próximos pasos|Personas').split('|')},
  {name:t('Project plan','Plan de proyecto'),labels:t('Goal|Research|Design|Build|Review|Launch','Meta|Investigar|Diseñar|Crear|Revisar|Lanzar').split('|'),flow:true},
  {name:t('Story arc','Arco narrativo'),labels:t('Opening|Challenge|Turning point|Resolution','Inicio|Desafío|Giro|Desenlace').split('|'),flow:true},
  {name:t('Decision tree','Árbol de decisiones'),labels:t('Decision|Option A|Option B|Benefits|Risks|Benefits|Risks','Decisión|Opción A|Opción B|Ventajas|Riesgos|Ventajas|Riesgos').split('|')},
  {name:t('Study guide','Guía de estudio'),labels:t('Topic|What I know|What I need to learn|Examples|Questions|Sources|Practice','Tema|Lo que sé|Lo que necesito aprender|Ejemplos|Preguntas|Fuentes|Práctica').split('|')}
 ]
}
export function templateBoard(n:number,title:string,section:string){
 const {name,labels,flow}=templates()[n],b=blankPage('board',title||name,section),tree=labels.length===7
 labels.forEach((text,i)=>{
  const x=flow?i*278:tree?(i===0?0:i<3?300:600):i===0?0:i%2?-300:300
  const y=flow||!i?0:tree?(i<3?(i-1.5)*328:(i-4.5)*164):i<3?-102:102
  b.items.push({id:uid(),text,x,y,color:i%6})
  if(i)b.edges.push([b.items[flow?i-1:tree?Math.floor((i-1)/2):0].id,b.items[i].id])
 })
 return b
}
export function guidePoints(nib:Nib,x:number,y:number,u:number,v:number,square:boolean){
 if(square){
  if(nib==='line'){
   const angle=Math.round(Math.atan2(v-y,u-x)*4/Math.PI)*Math.PI/4,d=Math.hypot(v-y,u-x)
   return [x,y,x+d*Math.cos(angle),y+d*Math.sin(angle)]
  }
  const d=Math.max(Math.abs(u-x),Math.abs(v-y))
  u=x+(u<x?-d:d);v=y+(v<y?-d:d)
 }
 if(nib==='box')return [x,y,u,y,u,v,x,v,x,y]
 if(nib==='oval'){
  const points:number[]=[]
  for(let i=0;i<=64;i++)points.push((x+u+(u-x)*Math.cos(i*Math.PI/32))/2,(y+v+(v-y)*Math.sin(i*Math.PI/32))/2)
  return points
 }
 return [x,y,u,v]
}
/** Builds a board from the headings and lines of a note. Returns null when the outline is too long. */
export function mindMap(p:Page){
 const b=blankPage('board',p.title.slice(0,100)+t(' · Map',' · Mapa'),p.section)
 const root:Card={id:uid(),text:p.title,x:-104,y:-62,color:0,target:p.id}
 b.items.push(root);b.links.push(p.id)
 const branches:{text:string;leaves:string[]}[]=[]
 for(const raw of p.body.split('\n')){
  const line=raw.trim()
  if(!line)continue
  const text=line.replace(/^(?:#{1,6} |[-*>] (?:\[[ xX]\] )?)/,'').replaceAll('**','')
  if(/^#{1,3} /.test(line)||!branches.length)branches.push({text,leaves:[]})
  else branches.at(-1)!.leaves.push(text)
 }
 if(branches.length+branches.reduce((n,o)=>n+o.leaves.length,0)>150||branches.some(o=>[o.text,...o.leaves].some(s=>s.length>20000)))return null
 const heights=[0,0]
 for(const [i,group] of branches.entries()){
  const side=i%2,dx=side?-1:1,n=Math.max(group.leaves.length,1),y=heights[side]
  const base:Card={id:uid(),x:dx*285-104,y:y+(n-1)*74,color:1+i%4,text:group.text}
  b.items.push(base);b.edges.push([root.id,base.id])
  group.leaves.forEach((text,j)=>{
   const leaf:Card={id:uid(),x:dx*565-104,y:y+148*j,color:5,text}
   b.items.push(leaf);b.edges.push([base.id,leaf.id])
  })
  heights[side]+=n*148+50
 }
 for(const item of b.items.slice(1))item.y-=Math.round((heights[item.x<0?1:0]-76)/2)
 return b
}
