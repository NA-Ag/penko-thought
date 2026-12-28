// Opening the website without internet, and getting the newest version again. Build first with: npx vite build
import {chromium,firefox} from '../../penko-writer/node_modules/playwright/index.mjs'
import http from 'node:http';import fs from 'node:fs';import assert from 'node:assert/strict'
const root=new URL('../dist/',import.meta.url).pathname
let mark='first',mode='on'
const server=http.createServer((q,r)=>{
 if(mode==='off')return q.socket.destroy()
 if(mode==='stuck')return
 if(mode==='broken'){r.writeHead(503);return r.end('down')}
 const path=q.url.split('?')[0],file=root+(path==='/'?'index.html':path.slice(1))
 if(!fs.existsSync(file)){r.writeHead(404);return r.end()}
 r.writeHead(200,{'content-type':file.endsWith('.js')?'text/javascript':'text/html','cache-control':'no-store'})
 r.end(file.endsWith('.html')?fs.readFileSync(file,'utf8').replace('<html lang','<html data-mark="'+mark+'" lang'):fs.readFileSync(file))
}).listen(0)
await new Promise(r=>server.on('listening',r));const url='http://localhost:'+server.address().port+'/'
for(const engine of [chromium,firefox]){
 mark='first';mode='on'
 const browser=await engine.launch(),context=await browser.newContext({locale:'en-US'}),errors=[]
 let p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(/Content.Security|worker/i.test(m.text()))errors.push(m.text())})
 const works=async want=>{await p.locator('button:visible').first().waitFor({timeout:12000});assert.equal(await p.evaluate(()=>document.documentElement.dataset.mark),want)}
 await p.goto(url);await works('first')
 await p.waitForFunction(()=>navigator.serviceWorker.controller)
 mode='off';await p.reload();await works('first')
 await p.close();p=await context.newPage();await p.goto(url+'?again=1');await works('first')
 mode='broken';await p.reload();await works('first')
 mode='stuck';await p.reload();await works('first')
 mode='on';mark='second';await p.reload();await works('second')
 await p.waitForTimeout(600);mode='off';await p.reload();await works('second')
 assert.deepEqual(errors,[]);await browser.close();console.log(engine.name(),'offline ok')
}
server.closeAllConnections();server.close()
