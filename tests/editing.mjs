import {chromium,firefox} from '../../penko-writer/node_modules/playwright/index.mjs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
// Writing in Markdown, reading it back, and moving whole folders of notes in and out.
fs.mkdirSync('.checks/vault/Trips',{recursive:true})
const only=process.argv[2],png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==','base64')
fs.writeFileSync('.checks/vault/Trips/Café.md','---\ntags: [travel, food]\nrating: 5\n---\nSee [[Home#Rooms|my home]] and ![a map](img/map%201.png)')
fs.writeFileSync('.checks/vault/Home.md','# Rooms\n\nBack to [[Trips/Café]]');fs.writeFileSync('.checks/vault/map 1.png',png)
for(const engine of [chromium,firefox]){
 if(only&&engine.name()!==only)continue
 const b=await engine.launch(),p=await b.newPage({offline:true,locale:'en-US',viewport:{width:1366,height:820}}),errors=[]
 try{
  p.setDefaultTimeout(5000);p.on('pageerror',e=>errors.push(e.message))
  await p.goto(pathToFileURL('dist/Penko-Thought.html').href)
  const press=k=>p.keyboard.press(k),type=s=>p.keyboard.type(s),click=name=>p.getByRole('button',{name,exact:true}).first().click(),editor=p.locator('#editor')
  const is=async(f,v,name)=>{let got;for(let i=0;i<40;i++){got=await f();if(JSON.stringify(got)===JSON.stringify(v))return;await p.waitForTimeout(50)}assert.deepEqual(got,v,name)}
  const text=(v,name)=>is(()=>editor.inputValue(),v,name),start=async(s='')=>{await editor.fill(s);await editor.press('Control+End')}
  const select=(a,z)=>editor.evaluate((n,[a,z])=>{n.focus();n.setSelectionRange(a,z)},[a,z])
  await click('New');await p.getByLabel('Notebook title').fill('Test');await click('Create notebook');await click('Write')

  // Lists go on by themselves, end when empty, and move in and out.
  await start();await type('1. one');await press('Enter');await type('two');await press('Enter');await text('1. one\n2. two\n3. ','numbered')
  await press('Enter');await text('1. one\n2. two\n','ended')
  await start();await type('- [x] a');await press('Enter');await type('b');await press('Tab');await text('- [x] a\n  - [ ] b','task');await press('Shift+Tab');await text('- [x] a\n- [ ] b')
  await press('Control+Enter');await text('- [x] a\n- [x] b','ticked')
  // Marks go on and off, and undo takes one step at a time.
  await start('some words');await select(5,10);await press('Control+b');await text('some **words**');await press('Control+i');await text('some ***words***');await press('Control+i');await text('some **words**');await press('Control+b');await text('some words','unmarked')
  await press('Control+z');await text('some **words**','undo');await press('Control+z');await text('some ***words***')
  await start('one\ntwo');await select(0,7);await click('1.');await text('1. one\n2. two');await click('1.');await text('one\ntwo');await click('H2');await text('## one\n## two');await click('H1');await text('# one\n# two')
  // An address pasted over words links them, and a picture stays where it is pasted.
  await p.evaluate(()=>{const n=document.createElement('textarea');n.id='from';n.value='https://example.org/a';document.body.append(n);n.select()})
  await p.focus('#from');await press('Control+c');await p.evaluate(()=>document.getElementById('from').remove())
  await start('go here');await select(3,7);await press('Control+v');await text('go [here](https://example.org/a)','link')
  await start('Look: ');await editor.evaluate((n,data)=>{
   const d=new DataTransfer();d.items.add(new File([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],'a.png',{type:'image/png'}));const e=new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true})
   if(!e.clipboardData?.files.length)Object.defineProperty(e,'clipboardData',{value:d});n.dispatchEvent(e)
  },png.toString('base64'));await text('Look: ![[Picture 1]]','picture')
  await click('Read');await p.locator('article .embed img').waitFor();assert.equal(await p.locator('figure').count(),0);await click('Write')
  // Two brackets offer the pages, and a new title makes its page.
  await start();await type('See [[New idea');await p.getByRole('option',{name:'New page: New idea'}).waitFor();await press('Enter');await text('See [[New idea]]');await is(()=>p.evaluate(()=>book.pages.length),2,'page made')
  await type(' [[new');await p.getByRole('option',{name:'New idea',exact:true}).waitFor();await press('Escape');assert.equal(await p.locator('#pageList').count(),0);assert.ok(await editor.isVisible());await press('Backspace');await type('w');await press('Tab');await text('See [[New idea]] [[New idea]]')

  // Reading.
  await start('# Top\n\n1. first\n2. second\n   - inner\n\n| Name | Total |\n|---|--:|\n| **Ana** | 5 |\n\n```\n# raw *text*\n```\n\n---\n\nVisit https://example.org/x. Or [mail](mailto:a@example.org), [bad](javascript:alert(1)), [[Nowhere]] and **bold *both***')
  await click('Read')
  assert.equal(await p.locator('article ul li').count(),3);assert.equal(await p.locator('article td strong').textContent(),'Ana');assert.equal(await p.locator('article pre').textContent(),'# raw *text*');assert.equal(await p.locator('article hr').count(),1)
  assert.deepEqual(await p.locator('article a').evaluateAll(l=>l.map(a=>a.getAttribute('href'))),['https://example.org/x','mailto:a@example.org']);assert.equal(await p.locator('article strong em').textContent(),'both')
  await click('Links');await p.locator('aside').getByRole('button',{name:'Top'}).click();await p.locator('article h2.active').waitFor()
  await p.evaluate(()=>{window.print=()=>{window.printed=!!document.querySelector('article')&&!document.querySelector('#editor')}});await click('Write');await press('Control+p');assert.equal(await p.evaluate(()=>printed),true);await editor.waitFor()
  await click('Read');await click('Nowhere');await is(()=>p.evaluate(()=>page().title),'Nowhere','made from a link')

  // A folder of notes comes in with its links, tags and pictures, and goes out again.
  await p.locator('#file').setInputFiles(['.checks/vault/Trips/Café.md','.checks/vault/Home.md','.checks/vault/map 1.png'])
  await is(()=>p.evaluate(()=>page().title),'Café','imported');await p.locator('article .embed img').waitFor()
  assert.deepEqual(await p.evaluate(()=>page().tags),['travel','food']);assert.match(await p.locator('article pre').textContent(),/rating: 5/)
  await click('my home');await is(()=>p.evaluate(()=>page().title),'Home');await p.locator('article .inline').click();await is(()=>p.evaluate(()=>page().title),'Café','folder link')
  await click('Save');const d=p.waitForEvent('download');await click('All pages as Markdown · ZIP');const zip='.checks/notes-'+engine.name()+'.zip';await (await d).saveAs(zip)
  const names=execFileSync('python3',['-c','import zipfile,sys\nz=zipfile.ZipFile(sys.argv[1])\nassert z.testzip() is None\nprint("\\n".join(z.namelist()))\nassert "![[map 1.png]]" in z.read("Café.md").decode()',zip],{encoding:'utf8'})
  assert.match(names,/Café\.md/);assert.match(names,/Pictures\/map 1\.png/)
  // Text pasted on a board becomes a card.
  await press('Control+Alt+n');await p.getByLabel('Page type',{exact:true}).last().selectOption('board');await click('Create page');await is(()=>p.evaluate(()=>page().kind),'board')
  await p.evaluate(()=>{document.activeElement.blur();const d=new DataTransfer();d.setData('text/plain','Card text');const e=new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true});if(!e.clipboardData?.getData('text/plain'))Object.defineProperty(e,'clipboardData',{value:d});document.body.dispatchEvent(e)})
  await p.locator('.card',{hasText:'Card text'}).waitFor()
  assert.deepEqual(errors,[]);console.log('ok',engine.name())
 }finally{await b.close()}
}
