export function saveBlob(blob:Blob,name:string){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(blob);a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
export function chooseFile(accept:string,action:(file:File)=>void){
 const input=document.createElement('input')
 input.type='file';input.accept=accept
 input.onchange=()=>{if(input.files?.[0])action(input.files[0])}
 input.click()
}
/** Turns embedded Base64 text back into bytes. */
export const fromBase64=(text:string)=>Uint8Array.from(atob(text),ch=>ch.charCodeAt(0))
