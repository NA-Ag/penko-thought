import {dec,enc} from './protection'

type Bytes=Uint8Array<ArrayBuffer>
const view=(b:Bytes)=>new DataView(b.buffer,b.byteOffset,b.length)
const crcTable=Uint32Array.from({length:256},(_,v)=>{
 for(let n=0;n<8;n++)v=(v>>>1)^((v&1)?0xedb88320:0)
 return v
})
function crc(bytes:Bytes){
 let v=-1
 for(const byte of bytes)v=(v>>>8)^crcTable[(v^byte)&255]
 return (~v)>>>0
}
export function zip(parts:Record<string,string|Bytes>):Blob{
 const chunks:Bytes[]=[],index:Bytes[]=[]
 let pos=0
 for(const [path,xml] of Object.entries(parts)){
  if(typeof xml==="string"&&/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ud800-\udfff\ufffe\uffff]/u.test(xml))throw Error('#XML!')
  const name=enc.encode(path),data=xml instanceof Uint8Array?xml:enc.encode(xml.replaceAll('\r','&#13;'))
  const h=new Uint8Array(30),v=view(h)
  v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(12,33,true)
  // Names with accents are marked as UTF-8.
  if(name.length!==path.length)v.setUint16(6,0x800,true)
  v.setUint32(14,crc(data),true)
  for(const offset of [18,22])v.setUint32(offset,data.length,true)
  v.setUint16(26,name.length,true)
  const c=new Uint8Array(46),d=view(c)
  d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true)
  c.set(h.slice(4),6);d.setUint32(42,pos,true)
  chunks.push(h,name,data);index.push(c,name)
  pos+=30+name.length+data.length
 }
 const end=new Uint8Array(22),d=view(end)
 d.setUint32(0,0x06054b50,true)
 for(const off of [8,10])d.setUint16(off,index.length/2,true)
 d.setUint32(12,index.reduce((s,a)=>s+a.length,0),true);d.setUint32(16,pos,true)
 return new Blob([...chunks,...index,end])
}
export function guard(ok:unknown):asserts ok{if(!ok)throw Error()}
/** Reads one entry at a time and limits the total size after decompression. */
export async function archive(b:Bytes):Promise<(name:string)=>Promise<Bytes>>{
 const v=view(b),u=(i:number)=>v.getUint16(i,true),l=(i:number)=>v.getUint32(i,true)
 let end=b.length-22
 while(end>=0&&l(end)!==0x06054b50)end--
 guard(end>=0&&u(end+10)<4000)
 let p=l(end+16),left=96*1024*1024
 const map=new Map<string,{start:number;len:number;size:number;method:number;check:number}>()
 for(let n=0;n<u(end+10);n++){
  guard(l(p)===0x02014b50&&!(u(p+8)&1))
  const name=dec.decode(b.slice(p+46,p+46+u(p+28))),off=l(p+42)
  const start=off+30+u(off+26)+u(off+28)
  guard(!map.has(name)&&start+l(p+20)<=b.length&&l(off)===0x04034b50)
  map.set(name,{start,len:l(p+20),size:l(p+24),method:u(p+10),check:l(p+16)})
  p+=46+u(p+28)+u(p+30)+u(p+32)
 }
 return async name=>{
  const item=map.get(name);guard(item&&[0,8].includes(item.method)&&(left-=item.size)>=0)
  guard(item.len<=96000000&&((item.method===0&&item.len===item.size)||typeof DecompressionStream==="function"))
  let data=b.slice(item.start,item.start+item.len)
  if(item.method===8){
   const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
   data=new Uint8Array(item.size)
   let i=0
   while(true){
    const {value,done}=await reader.read();if(done)break
    if(i+value.length>data.length){await reader.cancel();guard(false)}
    data.set(value,i);i+=value.length
   }
   guard(i===item.size)
  }
  guard(data.length===item.size&&crc(data)===item.check)
  return data
 }
}
