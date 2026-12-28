import {chromium,firefox} from '../../penko-writer/node_modules/playwright/index.mjs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
for(const engine of [chromium,firefox]){
 const browser=await engine.launch()
 try{
  const p=await browser.newPage({offline:true,locale:'en-US',viewport:{width:1366,height:800}})
  const errors=[]
  p.on('pageerror',e=>{console.log(e.message,e.stack?.slice(0,280));errors.push(e.message)})
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  p.setDefaultTimeout(4500)
  await p.goto(pathToFileURL('dist/Penko-Thought.html').href)
  const click=name=>p.getByRole('button',{name,exact:true}).first().click()
  await p.locator('#files').waitFor()
  await p.keyboard.press('Control+/')
  const find=p.getByLabel('Find a tool',{exact:true})
  await find.fill('streaks')
  await p.keyboard.press('ArrowDown')
  await p.keyboard.press('Enter')
  await p.getByLabel('New daily habit').waitFor()
  await click('Close')
  await click('Tools')
  await find.fill('recovery');await find.press('Enter')
  await p.locator('.privatePanel[open]').waitFor()
  await click('Cancel')
  await p.locator('aside .pageBtn').nth(1).click()
  for(const spanish of [false,true]){
   if(spanish){
    await p.setViewportSize({width:1366,height:800})
    await click('Settings');await click('Español')
   }
   for(const width of [768,390,320]){
    await p.setViewportSize({width,height:740})
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
    const issues=await p.evaluate(()=>{
     const bad=[]
     for(const selector of ['.breadcrumb','.local','#tools','body']){
      const n=document.querySelector(selector)
      if(n.scrollWidth>n.clientWidth+1)bad.push(selector)
     }
     const desk=document.querySelector('#desk').getBoundingClientRect()
     for(const c of document.querySelectorAll('.card')){
      const r=c.getBoundingClientRect()
      if(r.left<desk.left-1||r.right>desk.right+1||r.top<desk.top-1||r.bottom>desk.bottom+1)bad.push('card')
     }
     return bad
    })
    assert.deepEqual(issues,[],width+' '+spanish+' '+issues)
    if(width===320)await p.screenshot({path:'.checks/compact-'+engine.name()+'-'+spanish+'.png'})
   }
   await click(spanish?'Herramientas':'Tools')
   const field=p.locator('.toolList').locator('..').locator('input[type=search]')
   await field.fill(spanish?'resumen':'overview');await field.press('Enter')
   await p.getByLabel(spanish?'Buscar tarjeta':'Find card').waitFor()
   await click(spanish?'Cancelar':'Cancel')
   await click(spanish?'Concentración':'Focus')
   await click(spanish?'Salir del enfoque':'Exit focus')
  }
  assert.deepEqual(errors,[])
  console.log(engine.name(),'navigation passed')
 }finally{await browser.close()}
}
for(const engine of [chromium,firefox]){
 const browser=await engine.launch()
 try{
  const p=await browser.newPage({offline:true,hasTouch:true,locale:'en-US',viewport:{width:375,height:780}})
  p.setDefaultTimeout(4000)
  await p.goto(pathToFileURL('dist/Penko-Thought.html').href)
  await p.tap('#pages')
  await p.locator('aside .pageBtn').nth(1).tap()
  await p.locator('.card').first().tap()
  assert.ok((await p.locator('.card').first().boundingBox()).width>200)
  assert.equal(await p.locator('dialog[open]').count(),0)
  await p.getByRole('button',{name:'Fit',exact:true}).tap()
  assert.ok((await p.locator('.card').first().boundingBox()).width<200)
  console.log(engine.name(),'touch passed')
 }finally{await browser.close()}
}
