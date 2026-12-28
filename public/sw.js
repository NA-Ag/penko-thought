// Keeps the last page that loaded well. With internet you get the newest version; without it, the kept one.
const kept='offline-page',home=new URL('./',location).pathname
self.oninstall=e=>{self.skipWaiting();e.waitUntil(caches.open(kept).then(c=>c.add('./')))}
self.onactivate=e=>e.waitUntil(clients.claim())
async function page(e){
 const cache=await caches.open(kept),copy=await cache.match('./')
 if(!copy)return fetch(e.request)
 // A connection that never answers should not keep the app closed.
 const wait=new AbortController(),timer=setTimeout(()=>wait.abort(),5000)
 try{
  const response=await fetch(e.request,{signal:wait.signal})
  if(!response.ok)return copy
  const fresh=response.clone();e.waitUntil(cache.put('./',fresh).catch(()=>{}))
  return response
 }catch{return copy}
 finally{clearTimeout(timer)}
}
self.onfetch=e=>{
 const path=new URL(e.request.url).pathname
 if(e.request.mode==='navigate'&&(path===home||path===home+'index.html'))e.respondWith(page(e))
}
