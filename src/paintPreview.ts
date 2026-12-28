// Local rendering subset from Penko Paint. Only a static first frame enters Thought.
type Context=CanvasRenderingContext2D
type Size=[number,number]
type Quad=[number,number][]
interface TextStyle{bold:boolean;italic:boolean;align:CanvasTextAlign;leading:number;tracking:number;outline:number;shadow:number}
interface Shape{
 kind:string;x:number;y:number;w:number;h:number;color:string;second:string;width:number;fill?:boolean;text:string;font:string
 style?:TextStyle;radial?:boolean;closed?:boolean;points?:[number,number][];caption?:string;captionSize?:number;hideLine?:boolean
 figure?:string;corner?:number;sides?:number;depth?:number
}
interface LayerBase{
 name:string;mode:GlobalCompositeOperation;visible:boolean;locked:boolean;x:number;y:number;opacity:number
 light:number;contrast:number;saturation:number;hue:number;blur:number
 shape?:Shape|null;quad?:Quad|null;tone?:number[]|null;balance?:number[]|null;ease?:string;ms?:number
 combine?:GlobalCompositeOperation;adjustment?:boolean;link?:unknown;motion?:{time:number;x:number;y:number;opacity:number}[]
}
type SavedLayer=LayerBase&{pixels?:string|null;mask?:string|null}
type Layer=LayerBase&{pixels:HTMLCanvasElement|null;mask:HTMLCanvasElement|null}

const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(v,max))
const modes:GlobalCompositeOperation[]=['source-over','multiply','screen','overlay','darken','lighten','difference','color','luminosity']
const types=['curve','rect','oval','line','text','gradient']
function dimensions(w:number,h:number,count=1){
 return [w,h,count].every(Number.isInteger)&&w>0&&h>0&&w<=8192&&h<=8192&&w*h<=16777216&&count>0&&count<=40&&w*h*count<=48000000
}
function surface(w:number,h:number){
 const c=document.createElement('canvas');c.width=w;c.height=h;return c
}
const pen=(c:HTMLCanvasElement)=>c.getContext('2d')!
function copy(c:HTMLCanvasElement){
 const b=surface(c.width,c.height);pen(b).drawImage(c,0,0);return b
}
function drawShape(g:Context,s:Shape){
 const {x,y,w,h,color,width,fill,kind}=s
 g.save();g.lineWidth=width;g.lineCap='round';g.strokeStyle=g.fillStyle=color
 g.beginPath()
 if(kind==='curve'){
  if(!s.caption||!s.hideLine)g[s.closed?'fill':'stroke'](new Path2D(curvePath(s)))
  if(s.caption)pathLetters(g,s)
 }
 else if(kind==='text'){drawWords(g,s)}
 else if(kind==='gradient'){
  const grad=s.radial?g.createRadialGradient(x,y,0,x,y,Math.max(.01,Math.hypot(w,h))):g.createLinearGradient(x,y,x+w,y+h);grad.addColorStop(0,color);grad.addColorStop(1,s.second);g.fillStyle=grad;g.fillRect(0,0,g.canvas.width,g.canvas.height)
 }else{
  if(kind==='line'){g.moveTo(x,y);g.lineTo(x+w,y+h)}
  if(kind==='rect'){
   if(s.figure&&s.figure!=='rect'){const path=new Path2D(figurePath(s));if(fill)g.fill(path);else g.stroke(path)}
   else if(s.corner)g.roundRect(x,y,w,h,s.corner)
   else g.rect(x,y,w,h)
  }
  if(kind==='oval')g.ellipse(x+w/2,y+h/2,Math.abs(w/2),Math.abs(h/2),0,0,Math.PI*2)
  if(fill&&kind!=='line')g.fill();else g.stroke()
 }
 g.restore()
}
function source(l:Layer,size:Size){
 if(l.pixels)return l.pixels
 const c=surface(...size);if(l.shape)drawShape(pen(c),l.shape);return c
}
function composite(g:Context,l:Layer,size:Size){
 if(!l.visible)return
 let c=source(l,size)
 if(l.tone){c=copy(c);adjustTone(c,l.tone)}
 if(l.balance){c=copy(c);balanceImage(c,l.balance)}
 if(l.mask){c=copy(c);const m=pen(c);m.globalCompositeOperation='destination-in';m.drawImage(l.mask,0,0)}
 if(l.quad)c=warp(c,l.quad)
 g.save();g.globalAlpha=l.opacity/100;g.globalCompositeOperation=l.mode
 if(l.light!==100||l.contrast!==100||l.saturation!==100||l.hue||l.blur)g.filter='brightness('+l.light+'%) contrast('+l.contrast+'%) saturate('+l.saturation+'%) hue-rotate('+l.hue+'deg) blur('+l.blur+'px)'
 g.drawImage(c,l.x,l.y);g.restore()
}
async function decode(url:string,w:number,h:number){
 const img=new Image();img.src=url;await img.decode()
 if(img.naturalWidth!==w||img.naturalHeight!==h)throw Error()
 if(!dimensions(img.naturalWidth,img.naturalHeight))throw Error()
 return img
}
async function unpack(raw:string){
 const {format,width:w,height:h,layers,guides=[]}=JSON.parse(raw)
 const list:SavedLayer[]=layers
 if(format!=='penko-paint-1'||!Array.isArray(list)||!dimensions(w,h,list.length))throw Error()
 const valid=(n:number)=>Number.isFinite(n)&&Math.abs(n)<=1000000
 const out:Layer[]=[]
 for(const l of list){
  if(typeof l.name!=='string'||l.name.length>300||!modes.includes(l.mode)||typeof l.visible!=='boolean'||typeof l.locked!=='boolean'||![l.x,l.y,l.opacity,l.light,l.saturation,l.hue,l.contrast,l.blur].every(valid)||l.opacity<0||l.opacity>100||l.blur<0||l.blur>40||!!l.shape===!!l.pixels)throw Error()
  const s=l.shape
  checkExtras(l);verifyArt(l)
  if(l.quad!=null&&!transformValid(l.quad))throw Error()
  if(l.ease!==undefined&&!['','linear','smooth'].includes(l.ease))throw Error()
  if(l.ms!==undefined&&(!Number.isInteger(l.ms)||l.ms<0||l.ms>2000))throw Error()
  if(l.tone!=null&&(!Array.isArray(l.tone)||l.tone.length!==5||!l.tone.every(n=>Number.isInteger(n)&&n>=0&&n<=255)))throw Error()
  if(s?.style){
   const o=s.style
   if(!['left','center','right'].includes(o.align)||typeof o.bold!=='boolean'||typeof o.italic!=='boolean')throw Error()
   for(const [k,min,max] of [['leading',70,220],['tracking',0,40],['outline',0,24],['shadow',0,60]] as const)if(!Number.isInteger(o[k])||o[k]<min||o[k]>max)throw Error()
  }
  if(s?.caption!==undefined&&(typeof s.caption!=='string'||s.caption.length>256))throw Error()
  if(s?.captionSize!==undefined&&(!Number.isInteger(s.captionSize)||s.captionSize<8||s.captionSize>180))throw Error()
  if(s?.kind==='curve'&&(!Array.isArray(s.points)||s.points.length<4||s.points.length>193||s.points.length%3!==1||!s.points.every(pt=>Array.isArray(pt)&&pt.length===2&&pt.every(valid))))throw Error()
  if(s&&(!types.includes(s.kind)||![s.x,s.y,s.w,s.h,s.width].every(valid)||s.width<=0||typeof s.text!=='string'||s.text.length>1000||!['Georgia','Arial','monospace'].includes(s.font)||![s.color,s.second].every(v=>/^#[0-9a-f]{6}$/i.test(v))))throw Error()
  const image=async(url:string|null|undefined)=>{
   if(url==null)return null
   if(typeof url!=='string'||!url.startsWith('data:image/png;base64,'))throw Error()
   const c=surface(w,h);pen(c).drawImage(await decode(url,w,h),0,0);return c
  }
  out.push({...l,pixels:await image(l.pixels),mask:await image(l.mask)})
 }
 checkGuides(guides,w,h)
 return {size:[w,h] as Size,list:out}
}
const typeDefaults:TextStyle={bold:true,italic:false,align:'left',leading:120,tracking:0,outline:0,shadow:0}
function inverseQuad(q:Quad){
 const [[a,b],[c,d],[e,f],[g,h]]=q
 const dx=c-e,dy=d-f,ex=g-e,ey=h-f,k=a-c+e-g,j=b-d+f-h
 const den=dx*ey-ex*dy
 const u=(k*ey-ex*j)/den,v=(dx*j-k*dy)/den
 const A=c-a+u*c,B=g-a+v*g,D=d-b+u*d,E=h-b+v*h
 return [E-b*v,a*v-B,B*b-a*E,b*u-D,A-a*u,a*D-A*b,D*v-E*u,B*u-A*v,A*E-B*D]
}
function validQuad(q:Quad){
 const turns=q.map(([x,y],i)=>{
  const [u,v]=q[(i+1)%4],[r,s]=q[(i+2)%4]
  return (u-x)*(s-y)-(v-y)*(r-x)
 })
 return turns.every(v=>v>.0001)||turns.every(v=>v<-.0001)
}
function warp(c:HTMLCanvasElement,q:Quad){
 const {width:w,height:h}=c,out=surface(w,h),g=pen(out)
 const src=pen(c).getImageData(0,0,w,h).data,im=g.createImageData(w,h)
 const [a,b,k,d,e,f,r,s,t]=inverseQuad(q)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const u=(x+.5)/w,v=(y+.5)/h,z=r*u+s*v+t
  const X=(a*u+b*v+k)/z,Y=(d*u+e*v+f)/z
  if(!(X>=0&&X<1&&Y>=0&&Y<1))continue
  const ix=clamp(X*w-.5,0,w-1),iy=clamp(Y*h-.5,0,h-1)
  const l=Math.floor(ix),m=Math.floor(iy),fx=ix-l,fy=iy-m
  let red=0,green=0,blue=0,alpha=0
  for(let i=0;i<4;i++){
   const p=4*(Math.min(m+(i>>1),h-1)*w+Math.min(l+(i&1),w-1))
   const weight=(i&1?fx:1-fx)*(i>1?fy:1-fy)*src[p+3]
   alpha+=weight;red+=weight*src[p];green+=weight*src[p+1];blue+=weight*src[p+2]
  }
  const o=4*(y*w+x)
  if(alpha){im.data[o]=red/alpha;im.data[o+1]=green/alpha;im.data[o+2]=blue/alpha;im.data[o+3]=alpha}
 }
 g.putImageData(im,0,0);return out
}
function drawWords(g:Context,s:Shape){
 const o={...typeDefaults,...s.style}
 g.font=(o.italic?'italic ':'')+(o.bold?'bold ':'')+s.width+'px '+s.font
 g.textAlign=o.align;g.letterSpacing=o.tracking+'px'
 g.strokeStyle=s.second;g.lineWidth=o.outline*2;g.lineJoin='round'
 for(const [i,line] of s.text.split('\n').entries()){
  const y=s.y+i*s.width*o.leading/100
  g.shadowColor='#0008';g.shadowBlur=o.shadow;g.shadowOffsetY=o.shadow/2
  if(o.outline){g.strokeText(line,s.x,y);g.shadowColor='transparent'}
  g.fillText(line,s.x,y)
 }
}
function transformValid(q:Quad){
 return Array.isArray(q)&&q.length===4&&q.every(pt=>Array.isArray(pt)&&pt.length===2&&pt.every(v=>Number.isFinite(v)&&Math.abs(v)<1000000))&&validQuad(q)
}
function balanceImage(c:HTMLCanvasElement,b:number[]){
 const g=pen(c),im=g.getImageData(0,0,c.width,c.height)
 for(let i=0;i<im.data.length;i+=4)for(let k=0;k<3;k++)im.data[i+k]+=b[k]
 g.putImageData(im,0,0)
}
function figurePath(s:Shape){
 const n=(s.sides||5)*(s.figure==='star'?2:1),vertices:number[][]=[]
 for(let i=0;i<n;i++){
  const a=i*2*Math.PI/n-Math.PI/2,k=s.figure==='star'&&i%2?(s.depth||45)/100:1
  vertices.push([s.x+s.w/2+Math.abs(s.w)*k*Math.cos(a)/2,s.y+s.h/2+Math.abs(s.h)*k*Math.sin(a)/2])
 }
 return 'M'+vertices.map(p=>p.join(' ')).join('L')+'Z'
}
function verifyArt(l:SavedLayer){
 if(l.balance&&(!Array.isArray(l.balance)||l.balance.length!==3||!l.balance.every(n=>Number.isInteger(n)&&Math.abs(n)<=100)))throw Error()
 const s=l.shape
 if(!s)return
 if(s.figure&&!['rect','star','polygon'].includes(s.figure))throw Error()
 for(const [k,min,max] of [['sides',3,32],['depth',5,95],['corner',0,200]] as const)if(s[k]!=null&&(!Number.isInteger(s[k])||s[k]!<min||s[k]!>max))throw Error()
}
function checkGuides(list:{axis:string;p:number}[],w:number,h:number){
 if(!Array.isArray(list)||list.length>100||!list.every(g=>g&&['x','y'].includes(g.axis)&&Number.isInteger(g.p)&&g.p>=0&&g.p<=(g.axis==='x'?w:h)))throw Error()
}
function pathLetters(g:Context,s:Shape){
 const path=document.createElementNS('http://www.w3.org/2000/svg','path')
 path.setAttribute('d',curvePath(s))
 const length=path.getTotalLength()
 g.font='bold '+(s.captionSize||36)+'px '+s.font
 g.fillStyle=s.second;g.textAlign='center'
 let offset=0
 for(const ch of Array.from(s.caption!)){
  const w=g.measureText(ch).width,mid=offset+w/2
  if(mid>length)break
  const a=path.getPointAtLength(Math.max(0,mid-1)),b=path.getPointAtLength(mid+1),pt=path.getPointAtLength(mid)
  g.save();g.translate(pt.x,pt.y);g.rotate(Math.atan2(b.y-a.y,b.x-a.x))
  g.fillText(ch,0,-(s.hideLine?0:s.width/2+2));g.restore();offset+=w
 }
}
const operations:GlobalCompositeOperation[]=['source-atop','source-over','destination-out','destination-in','xor']
function checkExtras(l:SavedLayer){
 if(l.combine&&!operations.includes(l.combine))throw Error()
 if(l.adjustment&&(!l.pixels||l.combine||l.link))throw Error()
 if(l.motion!==undefined){
  if(!Array.isArray(l.motion)||l.motion.length>100||!l.motion.every((k,i)=>k&&Number.isInteger(k.time)&&k.time>=0&&k.time<=10000&&(!i||l.motion![i-1].time<k.time)&&[k.x,k.y,k.opacity].every(v=>Number.isFinite(v)&&Math.abs(v)<1e6)&&k.opacity>=0&&k.opacity<=100))throw Error()
 }
}
function stackPaint(g:Context,list:Layer[],size:Size){
 for(let i=0;i<list.length;i++){
  const a=list[i]
  if(a.adjustment){
   if(!a.visible)continue
   const temp=surface(...size)
   composite(pen(temp),{...a,mask:null,pixels:g.canvas,x:0,y:0,opacity:100,mode:modes[0]},size)
   if(a.mask){
    const tg=pen(temp);tg.globalCompositeOperation='destination-in';tg.drawImage(a.mask,a.x,a.y)
   }
   g.save();g.globalAlpha=a.opacity/100;g.globalCompositeOperation=a.mode===modes[0]?'source-atop':a.mode
   g.drawImage(temp,0,0);g.restore()
  }else if(list[i+1]?.combine){
   const group=surface(...size),d=pen(group)
   composite(d,{...a,mode:modes[0]},size)
   while(list[i+1]?.combine){
    const top=list[++i]
    if(!top.visible)continue
    const tmp=surface(...size)
    composite(pen(tmp),{...top,mode:modes[0]},size)
    d.globalCompositeOperation=top.combine!;d.drawImage(tmp,0,0)
   }
   g.save();g.globalCompositeOperation=a.mode;g.drawImage(group,0,0);g.restore()
  }else composite(g,a,size)
 }
}
function curvePath(s:Shape){
 return 'M'+s.points![0].join(' ')+' C'+s.points!.slice(1).flat().join(' ')+(s.closed?' Z':'')
}
function adjustTone(c:HTMLCanvasElement,levels:number[]){
 const g=pen(c),im=g.getImageData(0,0,c.width,c.height),data=im.data
 const table=Uint8ClampedArray.from({length:256},(_,i)=>{
  const k=i>>6
  return levels[k]+(levels[k+1]-levels[k])*(i-64*k)/(k===3?63:64)
 })
 for(let i=0;i<data.length;i+=4)for(let j=0;j<3;j++)data[i+j]=table[data[i+j]]
 g.putImageData(im,0,0)
}

export async function paintPreview(raw:string){
 const {list,size}=await unpack(raw)
 const first=list.find(l=>l.ms&&l.visible)
 const out=surface(...size)
 stackPaint(pen(out),list.filter(l=>!l.ms||l===first),size)
 return out
}
