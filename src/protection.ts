export const enc=new TextEncoder(),dec=new TextDecoder()
const prefix=enc.encode('THOUGHT1')
async function keyFor(password:string,salt:Uint8Array<ArrayBuffer>){
 const key=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey'])
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},key,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
export async function protect(raw:string,password:string){
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12))
 const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},await keyFor(password,salt),enc.encode(raw))
 return new Blob([prefix,salt,iv,cipher])
}
export async function decrypt(bytes:Uint8Array<ArrayBuffer>,password:string){
 const key=await keyFor(password,bytes.slice(8,24))
 return dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(24,36)},key,bytes.slice(36)))
}
