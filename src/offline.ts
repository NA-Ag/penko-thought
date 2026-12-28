/** Asks the browser to keep a copy of the website, so it opens without internet after the first visit. The file opened from disk needs no copy. */
export function keepOffline(){
 if(!import.meta.env.PROD||!location.protocol.startsWith('http')||!('serviceWorker' in navigator))return
 // Private windows and strict settings can refuse. The app still works while connected.
 navigator.serviceWorker.register('./sw.js').catch(()=>{})
}
