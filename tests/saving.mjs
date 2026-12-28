// Saving, refresh, two tabs, Trash, private work, blocked and full storage. Build first with: npx vite build
import {chromium,firefox} from '../../penko-writer/node_modules/playwright/index.mjs'
import http from 'node:http';import fs from 'node:fs';import assert from 'node:assert/strict'
const app='thought',root=new URL('../dist/',import.meta.url).pathname
fs.mkdirSync('.checks',{recursive:true})
const types={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml'}
const server=http.createServer((q,r)=>{const f=root+(q.url.split('?')[0]==='/'?'index.html':q.url.slice(1).split('?')[0]);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':types[f.split('.').pop()]||'text/plain'});fs.createReadStream(f).pipe(r)}).listen(0)
await new Promise(r=>server.on('listening',r));const url='http://localhost:'+server.address().port+'/'
const click=(p,name)=>p.getByRole('button',{name,exact:true}).first().click()
const a={edit:async(p,v)=>{await click(p,'Files');await p.getByLabel('Notebook title').first().fill(v);await p.getByLabel('Notebook title').first().press('Enter');await p.locator('#drawer .row button').first().click()},read:async p=>(await p.locator('.breadcrumb button').first().textContent()),drawer:p=>click(p,'Files'),fresh:async p=>{await click(p,'New');await click(p,'Create notebook')},theme:p=>p.click('#theme'),priv:async p=>{await click(p,'Library');await click(p,'Private workspace')}},dark=a.dark||(p=>p.evaluate(()=>document.documentElement.classList.contains('dark')))
for(const engineName of ['chromium','firefox']){
const browser=await({chromium,firefox}[engineName]).launch()
const errors=[],asked=[];let step=''
async function ctx(o={},script){const c=await browser.newContext({locale:'en-US',viewport:{width:1366,height:820},...o});if(script)await c.addInitScript(script);c.on('page',p=>{p.setDefaultTimeout(6000);p.on('pageerror',e=>errors.push(step+': '+e.message));p.on('dialog',d=>{asked.push(step+':'+d.type());d.accept().catch(()=>{})})});return c}
const shell='#files'
const open=async c=>{const p=await c.newPage();await p.goto(url);await p.locator(shell).waitFor({state:'attached'});return p}
const saved=p=>p.waitForFunction(()=>document.querySelector('.saveStatus')?.textContent==='Saved in this browser')
const again=async p=>{await p.reload();await p.locator(shell).waitFor({state:'attached'})}
const sees=async(p,v)=>{for(let i=0;;i++){const got=await a.read(p);if(got===v)return;if(i>25)assert.equal(got,v,step);await p.waitForTimeout(100)}}
const rows=p=>p.locator('.savedFiles .fileRow')
// Everything readable in this browser, for finding text that should not be there.
const dump=p=>p.evaluate(async()=>{let out=JSON.stringify(localStorage)+JSON.stringify(sessionStorage);const text=async v=>{if(v instanceof Blob)return v.text();if(v instanceof ArrayBuffer||ArrayBuffer.isView(v))return new TextDecoder('latin1').decode(v);if(Array.isArray(v))return(await Promise.all(v.map(text))).join();if(v&&typeof v==='object')return(await Promise.all(Object.entries(v).map(async([k,x])=>k+await text(x)))).join();return String(v)}
 for(const {name} of await indexedDB.databases()){const db=await new Promise((ok,no)=>{const r=indexedDB.open(name);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});for(const s of db.objectStoreNames){const all=await new Promise(ok=>{const r=db.transaction(s).objectStore(s).getAll();r.onsuccess=()=>ok(r.result)});out+=name+s+await text(all)}db.close()}return out})
const tests={
 async refresh(){
  const c=await ctx(),p=await open(c);if(a.begin)await a.begin(p)
  assert.equal(await dark(p),false);await a.edit(p,'First text');await saved(p);await a.theme(p);await again(p)
  await sees(p,'First text');assert.equal(await dark(p),true)
  await a.edit(p,'Typed just before');await again(p);await sees(p,'Typed just before')
  await a.edit(p,'Closed at once');await p.close({runBeforeUnload:true});await new Promise(r=>setTimeout(r,500))
  const q=await open(c);await sees(q,'Closed at once');assert.equal(await dark(q),true)
  assert.deepEqual(asked.filter(x=>x.startsWith('refresh')),[]);await c.close()
 },
 async undo(){
  const c=await ctx(),p=await open(c);if(a.begin)await a.begin(p)
  const u=a.undoable||a,leave=()=>p.evaluate(()=>document.activeElement?.blur()),back=n=>click(p,n).then(()=>p.waitForTimeout(150)),first=await u.read(p)
  const same=async(v,m)=>{for(let i=0;;i++){const got=await u.read(p);if(got===v)return;if(i>25)assert.equal(got,v,m);await p.waitForTimeout(100)}}
  await u.edit(p,'Step one');await leave();await saved(p);const one=await u.read(p);await u.edit(p,'Step two');await leave();const two=await u.read(p);assert.notEqual(one,two)
  // Undo and redo go on working after a refresh, even right after an edit.
  await again(p);await same(two,'refresh');await back('Undo');await same(one,'undo');await again(p);await same(one,'refresh after undo')
  await back('Undo');await same(first,'undo again');await back('Redo');await back('Redo');await same(two,'redo');await saved(p);await c.close()
 },
 async tabs(){
  const c=await ctx(),p=await open(c);if(a.begin)await a.begin(p);await a.edit(p,'Base');await saved(p)
  const q=await open(c);await sees(q,'Base');await a.edit(p,'From A');await p.waitForTimeout(700);await saved(p)
  await a.edit(q,'From B');await q.locator('.saveNotice').waitFor();await saved(q)
  await p.waitForTimeout(300);await again(p);await sees(p,'From A');await again(q);await sees(q,'From B')
  await a.drawer(q);await rows(q).first().waitFor();assert.equal(await rows(q).count(),2,await q.locator('.savedFiles').innerText())
  // A quiet tab follows the other one.
  const r=await open(c),v=await a.read(r);assert.equal(v,'From B');await again(q);await a.edit(q,'From B again');await q.waitForTimeout(700);await saved(q)
  await r.evaluate(()=>dispatchEvent(new Event('focus')));await sees(r,'From B again');await c.close()
 },
 async files(){
  const c=await ctx(),p=await open(c);if(a.begin)await a.begin(p);await a.edit(p,'Keep me');await a.fresh(p)
  if(app!=='pdf'){await p.waitForTimeout(250);const blank=await a.read(p);assert.notEqual(blank,'Keep me');await p.waitForTimeout(700);await again(p);await sees(p,blank)}
  else await p.locator('.hero').waitFor()
  await a.drawer(p);await p.locator('.fileRow',{hasText:'Keep me'}).locator('.fileName').click();await sees(p,'Keep me')
  await a.drawer(p);await rows(p).first().waitFor();assert.equal(await rows(p).count(),1,'scraps are gone')
  await p.screenshot({path:'.checks/saving-'+engineName+'.png'})
  await p.locator('.fileRow .fileAction').click();await p.waitForTimeout(600)
  if(!await p.locator('.savedFiles').isVisible())await a.drawer(p)
  await click(p,'Trash');await click(p,'Restore');await p.getByText('Trash is empty.').waitFor();await click(p,'All')
  await p.locator('.fileRow:not(:has([aria-current])) .fileAction').first().click();await click(p,'Trash')
  await p.locator('.fileRow .fileAction',{hasText:'Delete'}).click();await click(p,'Delete forever?');await p.getByText('Trash is empty.').waitFor()
  assert.ok(!(await dump(p)).includes('Keep me'),'deleted text is still stored');await c.close()
 },
 async private(){
  if(!a.priv)return
  const c=await ctx(),p=await open(c);if(a.begin)await a.begin(p);await a.edit(p,'SECRETONE');await saved(p);assert.ok((await dump(p)).includes('SECRETONE'))
  await a.priv(p);await click(p,'Start private workspace');await p.getByLabel('Workspace password',{exact:true}).fill('test private pass');await p.getByLabel('Repeat password').fill('test private pass');await click(p,'Encrypt this document')
  await p.locator('.privatePanel').waitFor({state:'hidden'});await p.waitForTimeout(600);let d=await dump(p);assert.ok(!d.includes('SECRETONE'),'private text readable')
  await a.edit(p,'SECRETTWO');await p.waitForTimeout(1200);assert.ok(!(await dump(p)).includes('SECRETTWO'))
  await again(p);await p.waitForTimeout(300);d=await dump(p);assert.ok(!d.includes('SECRETONE')&&!d.includes('SECRETTWO'))
  if(app!=='pdf')assert.ok(!(await a.read(p)).startsWith('SECRET'))
  await a.priv(p);await click(p,'Open private copy');await p.getByLabel('Workspace password',{exact:true}).fill('test private pass');await click(p,'Unlock and replace')
  await p.locator('.privatePanel').waitFor({state:'hidden'});await p.waitForTimeout(1000);assert.ok(!(await dump(p)).includes('SECRET'),'reopened private text readable')
  if(app!=='calc')assert.ok((await a.read(p)).startsWith('SECRET'));await c.close()
 },
 async blocked(){
  const c=await ctx({},()=>{Object.defineProperty(window,'indexedDB',{get(){throw new DOMException('no','SecurityError')}})}),p=await open(c);if(a.begin)await a.begin(p)
  await a.edit(p,'No storage');await sees(p,'No storage');await p.reload();assert.ok(asked.some(x=>x.startsWith('blocked')),'should warn before leaving');await c.close()
 },
 async full(){
  const c=await ctx({},()=>{const put=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(...x){if(window.full)throw new DOMException('full','QuotaExceededError');return put.apply(this,x)}}),p=await open(c);if(a.begin)await a.begin(p)
  await a.edit(p,'One');await saved(p);await p.evaluate(()=>{window.full=true});await a.edit(p,'Two');await p.locator('.saveNotice').waitFor();assert.match(await p.locator('.saveStatus').textContent(),/Not saved/)
  await p.evaluate(()=>{window.full=false});await a.edit(p,'Three');await saved(p);assert.equal(await p.locator('.saveNotice').count(),0);await again(p);await sees(p,'Three');await c.close()
 },
 async phone(){
  const c=await ctx({viewport:{width:390,height:780}}),p=await open(c)
  await p.evaluate(()=>0);await p.screenshot({path:'.checks/saving-phone-'+engineName+'.png'});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await c.close()
 }
}
const only=process.argv[2],result=await Promise.all((only?[only]:Object.keys(tests)).map(x=>x).reduce((w,n,i)=>{(w[0]??=[]).push(n);return w},[]).map(async list=>{const out=[];for(const n of list){step=n;try{await tests[n]();out.push('ok '+n)}catch(e){out.push('FAIL '+n+': '+String(e.message).split('\n').slice(0,6).join(' | ').slice(0,420)+' '+(e.stack.match(/saving\.mjs:\d+/g)||[]).slice(0,2))}}return out}))
console.log('== '+app+' '+engineName+'\n '+result.flat().join('\n ')+(errors.length?'\n ERRORS '+[...new Set(errors)].slice(0,5).join('\n  '):''))
await browser.close()
if(errors.length||result.flat().some(r=>r.startsWith('FAIL')))process.exitCode=1
}
server.close()
