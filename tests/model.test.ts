import assert from 'node:assert/strict'
import {beforeAll,test} from 'vitest'
import {setSpanish} from '../src/language'
import {blankPage,demo,lineChanges,linksOf,newBook,notebookTasks,parseBook,removePage,schedule,taskState,updateTask,type FieldType,type Repeat} from '../src/model'
import {decrypt,protect} from '../src/protection'
import {linkTarget,renameLinks} from '../src/notebook'
import {readBlocks,safeLink,tableCells,type Block} from '../src/reading'

beforeAll(()=>setSpanish(false))
const copy=(value:unknown)=>parseBook(JSON.stringify(value))

test('round trip and linked page deletion',()=>{
 const b=copy(demo()),id=b.pages[0].id
 assert.ok(linksOf(b.pages[1]).includes(id))
 removePage(b,id)
 assert.ok(!linksOf(b.pages[0]).includes(id));copy(b)
})
test('reject broken or oversized content',()=>{
 const b=demo()
 b.pages[1].items[0].x=Infinity
 assert.throws(()=>copy(b))
 assert.throws(()=>parseBook('{"format":"thought1","pages":[]}'))
})
test('study intervals',()=>{
 const i={days:0,due:0}
 schedule(i,0,10);assert.equal(i.due,60010)
 schedule(i,2,10);assert.equal(i.days,3)
 schedule(i,2,10);assert.equal(i.days,8)
})
test('password file opens only with matching password',async()=>{
 const text=JSON.stringify(demo())
 const b=new Uint8Array(await (await protect(text,'orchard-test')).arrayBuffer())
 assert.equal(await decrypt(b,'orchard-test'),text)
 await assert.rejects(decrypt(b,'other-test'))
})
test('original notebooks need no conversion',()=>{
 const b=copy(demo())
 assert.equal(b.format,'thought1')
 assert.equal(b.pages[3].items[0].text,'Choose plants')
})
test('pictures must be embedded and table columns must have valid types',()=>{
 const b=demo()
 b.pages[0].art=[{caption:'Link',data:'https://example.invalid/no.png'}]
 assert.throws(()=>copy(b))
 delete b.pages[0].art
 b.pages[3].fields=[{id:'x',title:'Invalid',type:'script' as FieldType}]
 assert.throws(()=>copy(b))
})
test('planner preserves in-progress state, links and task text when rescheduling',()=>{
 const b=demo(),items=notebookTasks(b.pages)
 assert.equal(items.length,6)
 const task=items.find(q=>q.i?.state===1)!
 task.i!.target=b.pages[0].id
 updateTask(task,'2027-02-28',false)
 assert.equal(task.i!.state,1)
 assert.equal(task.i!.target,b.pages[0].id)
 const note=items[0]
 updateTask(note,'2028-02-29',true)
 const restored=notebookTasks(copy(b).pages)[0]
 assert.equal(restored.text,note.text)
 assert.equal(restored.date,'2028-02-29')
 assert.equal(restored.done,true)
 updateTask(restored,'',false)
 assert.equal(notebookTasks([restored.p])[0].date,'')
})
test('monthly schedules return to the original day after leap February',()=>{
 const task:Parameters<typeof taskState>[0]={repeat:'monthly',start:'2028-01-29',date:'2028-01-31',state:0}
 taskState(task,2)
 assert.equal(task.date,'2028-02-29')
 assert.equal(task.start,'2028-02-27')
 taskState(task,2)
 assert.equal(task.date,'2028-03-31')
 assert.equal(task.completed,2)
 assert.equal(task.state,0)
 task.repeat='weekly' satisfies Repeat
 taskState(task,2)
 assert.equal(task.date,'2028-04-07')
})
test('line comparison isolates edits and handles duplicate lines',()=>{
 const diff=lineChanges('one\ntwo\ntwo\nend','one\nnew\ntwo\nend')
 assert.equal(diff.length,2)
 assert.equal(diff[0][2],'two')
 assert.equal(diff[1][2],'new')
 assert.equal(lineChanges('a','a').length,0)
})
test('habit dates are validated and saved within notebooks',()=>{
 const b=demo()
 b.habits=[{name:'Read',days:['2028-02-29']}]
 assert.equal(copy(b).habits![0].name,'Read')
 b.habits[0].days=['2027-02-29']
 assert.throws(()=>copy(b))
})
test('notes are read in blocks and tables keep page links whole',()=>{
 const lines=['# A','','- one','  1. two','- [ ] task','```js','# not a title','```','| A | B |','|:-:|--:|','| [[X|y]] | 2 \\| 3 |','***','a | b'],blocks=readBlocks(lines)
 assert.deepEqual(blocks.map(b=>[b.kind,b.at]),[['line',0],['list',2],['line',4],['code',5],['table',8],['rule',11],['line',12]])
 const table=blocks[4] as Extract<Block,{kind:'table'}>
 assert.deepEqual([table.align,table.rows[0].cells],[['center','right'],['[[X|y]]','2 | 3']])
 assert.deepEqual(tableCells('| a |  | c |'),['a','','c'])
 assert.equal(safeLink('javascript:alert(1)'),'');assert.equal(safeLink('https://example.org/a?b=1'),'https://example.org/a?b=1')
})
test('links follow a new title and find pages by other names',()=>{
 assert.equal(renameLinks('[[A.b]] [[A.b|x]] [[A.b#c]] ![[A.b]] [[Axb]]','A.b','$1'),'[[$1]] [[$1|x]] [[$1#c]] ![[A.b]] [[Axb]]')
 const q=blankPage('note','Plan'),book=newBook('B',q)
 for(const link of ['Plan','Plan|the plan','Plan#Today','Work/Plan'])assert.equal(linkTarget(book,link),q)
 assert.equal(linkTarget(book,'Other'),undefined)
})
