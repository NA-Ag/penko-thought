export interface Version{id:string;book:string;title:string;date:number;sealed?:boolean}

let database:IDBDatabase|undefined
/** Browser library. Version details and notebook contents are kept in separate stores. */
export async function store<T=undefined>(mode:IDBTransactionMode,action:(versions:IDBObjectStore,data:IDBObjectStore)=>IDBRequest<T>|void):Promise<T>{
 const db=database??=await new Promise<IDBDatabase>((resolve,reject)=>{
  const req=indexedDB.open('penko-thought',1)
  req.onupgradeneeded=()=>{req.result.createObjectStore('versions',{keyPath:'id'});req.result.createObjectStore('data')}
  req.onerror=()=>reject(req.error);req.onsuccess=()=>resolve(req.result)
 })
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(['versions','data'],mode)
  tx.onabort=()=>reject(tx.error)
  const request=action(tx.objectStore('versions'),tx.objectStore('data'))
  tx.oncomplete=()=>resolve(request?.result as T)
 })
}
export const listVersions=()=>store<Version[]>('readonly',v=>v.getAll())
export const readVersion=<T extends string|Blob>(id:string)=>store<T>('readonly',(_,d)=>d.get(id))
export const addVersion=(version:Version,data:string|Blob)=>store('readwrite',(v,d)=>{v.add(version);d.add(data,version.id)})
export const deleteVersions=(rows:Version[])=>store('readwrite',(v,d)=>{for(const row of rows){v.delete(row.id);d.delete(row.id)}})
