import {bounds,cardColors,connector,visibleBoard} from './board'
import type {BoardPage,Notebook} from './model'
import {lookup} from './notebook'

/** Draws the visible cards, lines and ink of a board as a PNG picture. */
export async function boardImage(book:Notebook,page:BoardPage):Promise<Blob>{
 const p=visibleBoard(page),box=bounds(p)
 if(!box)throw Error()
 const w=box.right-box.left+96,h=box.bottom-box.top+96,ratio=Math.min(2,4096/w,4096/h)
 const c=document.createElement('canvas');c.width=Math.ceil(w*ratio);c.height=Math.ceil(h*ratio)
 const g=c.getContext('2d')!;g.scale(ratio,ratio);g.translate(48-box.left,48-box.top)
 g.fillStyle=document.documentElement.classList.contains('dark')?'#151513':'#f6f5f1'
 g.fillRect(box.left-48,box.top-48,w,h)
 const items=new Map(p.items.map(i=>[i.id,i]))
 g.strokeStyle='#87785d';g.lineWidth=2
 for(const [a,b] of p.edges)g.stroke(new Path2D(connector(items.get(a)!,items.get(b)!)))
 g.lineCap=g.lineJoin='round'
 for(const s of p.ink){
  g.globalAlpha=s.marker?.32:1;g.beginPath();g.lineWidth=s.width;g.strokeStyle=s.color
  for(let i=0;i<s.points.length;i+=2)g.lineTo(s.points[i],s.points[i+1])
  g.stroke()
 }
 g.globalAlpha=1
 for(const item of p.items){
  g.save();g.translate(item.x,item.y)
  g.fillStyle=cardColors[item.color]
  g.beginPath();g.roundRect(0,0,208,124,6);g.fill();g.clip()
  g.fillStyle='#392b1a';g.font='12px system-ui'
  if(item.target)g.fillText('↗ '+lookup(book,item.target)!.title,12,21,184)
  g.font='600 16px system-ui'
  if(item.image){
   const im=new Image();im.src=item.image
   await im.decode()
   const r=Math.min(184/im.width,82/im.height)
   g.drawImage(im,(208-im.width*r)/2,26,im.width*r,im.height*r)
  }else{
   let y=item.target?47:30,line=''
   for(const ch of item.text){
    if(y>117)break
    if(ch==='\n'||g.measureText(line+ch).width>182){g.fillText(line,12,y);line='';y+=21}
    if(ch!=='\n')line+=ch
   }
   if(y<=117)g.fillText(line,12,y)
  }
  g.restore()
 }
 return new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error()),'image/png'))
}
