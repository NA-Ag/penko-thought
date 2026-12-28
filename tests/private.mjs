import {chromium,firefox} from '../../penko-writer/node_modules/playwright/index.mjs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
for(const engine of [chromium,firefox]){
 const browser=await engine.launch()
 try{
  const p=await browser.newPage({offline:true,locale:'en-US',viewport:{width:1400,height:900}})
  p.setDefaultTimeout(5000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  await p.clock.install()
  await p.goto(pathToFileURL('dist/Penko-Thought.html').href)
  const click=name=>p.getByRole('button',{name,exact:true}).first().click()
  const pass=value=>p.getByLabel('Workspace password',{exact:true}).fill(value)
  const key='test private pass'
  async function menu(){await click('Library');await click('Private workspace')}
  await menu();await click('Start private workspace');await pass(key)
  await p.getByLabel('Repeat password').fill(key)
  await click('Encrypt this document')
  await click('Private · Lock');await p.keyboard.press('Escape')
  await pass('wrong password');await click('Unlock workspace')
  await p.locator('.privatePanel [role=alert]').waitFor()
  await pass(key);await click('Unlock workspace')
  await menu()
  const transfer=p.waitForEvent('download')
  await click('Encrypted backup')
  const file='.checks/'+engine.name()+'.pprivate'
  await (await transfer).saveAs(file)
  await click('Save encrypted snapshot')
  await p.locator('.privatePanel section div').nth(1).waitFor()
  await p.reload()
  await menu();await click('Open private copy');await pass(key);await click('Unlock and replace')
  await p.locator('.privateBadge').waitFor()
  await menu();await click('Delete copy');await pass(key);await click('Confirm deletion')
  await p.locator('.privatePanel section div').nth(1).waitFor()
  assert.equal(await p.locator('.privatePanel section div').count(),2)
  await p.locator('.privatePanel input[type=file]').setInputFiles(file)
  await pass(key);await click('Unlock and replace')
  await p.locator('.privatePanel').waitFor({state:'hidden'})
  await p.clock.fastForward(306000)
  await p.locator('.curtain[open]').waitFor()
  await pass(key);await click('Unlock workspace')
  await p.locator('.curtain[open]').waitFor({state:'detached'})
  assert.deepEqual(errors,[])
  console.log(engine.name(),'private passed')
 }finally{await browser.close()}
}
