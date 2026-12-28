import {useEffect,useRef,useState,type CSSProperties,type ReactNode} from 'react'
import icon from '../icon.svg?raw'

type Pose='idle'|'walk'|'jump'
/** Penko's poses, one text row per pixel row. The colours are in `colours`. */
const idle='................|.....111111.....|...1133333311...|..133333333331..|..132213312231..|..132213312231..|..133344443331..|.13333333333331.|.13322222222331.|.13322222222331.|.13322222222331.|.13333333333331.|..133331133331..|...1441..1441...|....11....11....'
const poses:Record<Pose,string[]>={
 idle:[idle,idle.replaceAll('|.13322222222331.|.13322222222331.|.1332','|.13222222222231.|.13222222222231.|.1332')],
 walk:[
  '................|....111111......|..1133333311....|.133333333331...|.132213312231...|.132213312231...|.133344443331...|13333333333331..|13322222222331..|13322222222331..|13322222222331..|13333333333331..|.133331133331...|..1441...1441...|...11...........',
  idle,
  '................|......111111....|....1133333311..|...133333333331.|...132213312231.|...132213312231.|...133344443331.|..13333333333331|..13322222222331|..13322222222331|..13322222222331|..13333333333331|...133331133331.|...1441...1441..|...........11...',
  idle
 ],
 jump:[
  '................|................|................|................|.....111111.....|...1133333311...|..133221122331..|..133221122331..|.13333444433331.|.13322222222331.|.13322222222331.|.13333333333331.|..133331133331..|...1441..1441...|....11....11....',
  '.....111111.....|...1133333311...|..133333333331..|..132213312231..|..132213312231..|1113334444333111|1333333333333331|.13322222222331.|..132222222231..|..133222222331..|...1333333331...|....13311331....|.....11..11.....|.....44..44.....'
 ]
}
const colours:Record<string,string>={1:'#111111',2:'#ffffff',3:'#64748b',4:'#f97316'}
const viewBox=/viewBox="([^"]+)"/.exec(icon)![1]
/** What this app's Penko wears and holds: the shapes drawn after the 64 of the plain penguin. */
const outfit=[...icon.matchAll(/<(rect|path)([^>]*)>/g)].slice(64).map(([,tag,text])=>{
 const values=Object.fromEntries([...text.matchAll(/([\w-]+)="([^"]*)"/g)].map(m=>[m[1],m[2]]))
 return {tag:tag as 'rect'|'path',values,top:Number(tag==='rect'?values.y:/^M\S+ (-?[\d.]+)/.exec(values.d)![1])}
})
/** How far the head and the hands have moved from the resting pose. */
function moved(pose:Pose,frame:number){
 if(pose==='walk')return {x:[-1,0,1,0][frame],head:0,hands:0}
 if(pose==='jump')return {x:0,head:frame?-1:3,hands:frame?-1:0}
 return {x:0,head:0,hands:0}
}
/** Set here because the toolbar styles every other drawing in a button as a line icon. */
const drawing:CSSProperties={position:'absolute',inset:0,width:'100%',height:'100%',margin:0,stroke:'none',transform:'none'}
function Frame({pose,frame}:{pose:Pose;frame:number}){
 const {x,head,hands}=moved(pose,frame)
 return <svg viewBox={viewBox} shapeRendering="crispEdges" aria-hidden="true" style={drawing}>
  {poses[pose][frame].split('|').flatMap((row,y)=>[...row.matchAll(/(\d)\1*/g)].map(m=><rect key={y+'-'+m.index} x={m.index} y={y} width={m[0].length} height={1} fill={colours[m[1]]}/>))}
  {outfit.map(({tag:Tag,values,top},i)=><Tag key={i} {...values} transform={`translate(${x} ${top<5?head:hands})`}/>)}
 </svg>
}
/** Penko in the side rail: breathes, walks under the pointer and jumps when pressed. Still when the system asks for less motion. */
export function Mascot({children}:{children:ReactNode}){
 const ref=useRef<HTMLSpanElement>(null)
 const [{pose,frame},show]=useState<{pose:Pose;frame:number}>({pose:'idle',frame:0})
 useEffect(()=>{
  const button=ref.current!.closest('button')!,calm=matchMedia('(prefers-reduced-motion: reduce)')
  let landing=0
  const start=(pose:Pose)=>{clearTimeout(landing);show({pose:calm.matches?'idle':pose,frame:0})}
  // A jump always finishes, even if a window opens over the button.
  const walk=()=>{if(!landing)start('walk')},rest=()=>{if(!landing)start('idle')}
  const jump=()=>{start('jump');landing=window.setTimeout(()=>{landing=0;start('idle')},600)}
  const step=setInterval(()=>{if(!document.hidden&&!calm.matches)show(now=>({pose:now.pose,frame:(now.frame+1)%poses[now.pose].length}))},500)
  button.addEventListener('mouseenter',walk);button.addEventListener('mouseleave',rest);button.addEventListener('click',jump)
  return ()=>{
   clearInterval(step);clearTimeout(landing)
   button.removeEventListener('mouseenter',walk);button.removeEventListener('mouseleave',rest);button.removeEventListener('click',jump)
  }
 },[])
 const resting=pose==='idle'&&!frame
 return <span ref={ref} className={resting?'penko':'penko moving'}>{children}{!resting&&<Frame pose={pose} frame={frame}/>}</span>
}
