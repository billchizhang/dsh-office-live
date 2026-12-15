import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { mkdtemp, rm, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { Documents } from '../host/files.js'
import { History } from '../host/history.js'
import { beforeTurn } from '../host/strategy.js'
import { quickEdit, addresses } from '../host/quick.js'

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'live-test-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const session = 'test'
  const runtime = {
    start: async () => ({ origin: 'http://localhost:4100', token: 'test' }),
    async call(name, args) {
      if (name === 'open_documents' && args.action === 'list') return { documents: [
        { id: 'web:1', path: doc.draft, kind: 'docs', dirty: !!runtime.dirty }
      ] }
      if (args.action === 'save') {
        if (runtime.dirty) await writeFile(doc.draft, runtime.dirty)
        runtime.dirty = null
        return { saved: true }
      }
    }
  }
  const store = new Documents(runtime, root)
  const file = join(root, '样例.docx')
  await writeFile(file, 'first')
  const { id } = await store.open(session, root, file)
  const doc = store.get(session, id)
  return { root, doc, runtime, store, file, session }
}

test('回退后能恢复回退前内容，旧标签不能覆盖原件', async t => {
  const { store, doc, root, file, session, runtime } = await fixture(t)
  await writeFile(doc.draft, 'second')
  await store.save(doc, 'sync')
  const [v] = await store.history.list(doc)
  runtime.dirty = 'unsaved'
  await store.changeVersion(doc, 'restore', { version: v.id })
  assert.equal(await readFile(file, 'utf8'), 'first')
  const history = new History(root)
  const all = await history.list(doc)
  assert.deepEqual(await Promise.all(all.map(async row => (await history.read(doc, row.id)).toString())), ['unsaved', 'second', 'first'])
  await assert.rejects(store.save(doc, 'sync'), /重新载入/)
  const reopened = await store.open(session, root, file)
  assert.notEqual(doc.id, reopened.id)
  assert.equal((await history.list(store.get(session, reopened.id))).length, 3)
})

test('版本留存去重、隔离会话并检测篡改', async t => {
  const { store, doc } = await fixture(t)
  for (let i=0; i<23; i++) await store.history.record(doc, Buffer.from(String(i)), 'save')
  await store.history.record(doc, Buffer.from('22'), 'save')
  const list = await store.history.list(doc)
  assert.equal(list.length, 20)
  assert.equal((await store.history.read(doc, list[19].id)).toString(), '3')
  await assert.rejects(store.history.read({ ...doc, session: 'other' }, list[0].id), /没有/)
  await assert.rejects(store.history.read(doc, '../bad'), /没有/)
  await writeFile(join(store.history.dir(doc), list[0].id), 'corrupt')
  await assert.rejects(store.history.read(doc, list[0].id), /校验失败/)
})

test('外部二次变更拒绝过期的保留请求，重新确认后留存外部版本', async t => {
  const { store, doc, file } = await fixture(t)
  await writeFile(doc.draft, 'local')
  await writeFile(file,'second')
  const old = await store.status(doc)
  assert.ok(old.conflict && old.dirty)
  await writeFile(file, 'third-party change')
  await assert.rejects(store.save(doc, 'keep', old.external), /外部更改/)
  const current = await store.status(doc)
  await store.save(doc, 'keep', current.external)
  assert.equal(await readFile(file, 'utf8'), 'local')
  const [version] = await store.history.list(doc)
  assert.equal((await store.history.read(doc, version.id)).toString(), 'third-party change')
})

test('只在本会话的第一步保存手动编辑，冲突时保留磁盘内容并告知模型', async t => {
  const { store, session, file, runtime } = await fixture(t)
  const next = async () => ({ kind:'enter', messages:[{ role:'user' }] })
  const turn = (id, step) => beforeTurn(store)({ agent:{session:{id}}, step }, next)
  runtime.dirty = 'manual'
  assert.equal((await turn('else', 1)).messages.length, 1)
  assert.equal((await turn(session, 2)).messages.length, 1)
  assert.equal(await readFile(file,'utf8'),'first')
  const decision = await turn(session, 1)
  assert.match(decision.messages[1].content[0].text, /样例.docx/)
  assert.equal(await readFile(file,'utf8'), 'manual')
  await writeFile(file,'changed outside')
  runtime.dirty = 'again'
  assert.match((await turn(session,1)).messages[1].content[0].text, /暂勿修改/)
  assert.equal(await readFile(file,'utf8'),'changed outside')
})

test('Excel 快改按地址选取文本，并跳过数字、公式、隐藏值，使用一次批处理', async () => {
  assert.deepEqual(addresses('$Z$1:AA2'), ['Z1','AA1','Z2','AA2'])
  assert.throws(() => addresses('A1:XFD1048576'))
  assert.throws(() => addresses('A0:B1'))
  const ops = []
  const store = quickStore((name, args) => {
    if (name === 'read_sheet') return { cells: {
      A1:{value:'  预算  '}, B1:{value:123}, C1:{formula:'=A1',value:'x'}, D1:{value:'{{hidden}}'}
    }}
    ops.push(args.ops)
  })
  const result = await quickEdit({}, store, {kind:'sheets'}, {sheet:'表1',range:'A1:D1'}, '去除首尾空格')
  assert.equal(result.skipped,3)
  assert.deepEqual(ops,[[{op:'set_cell',sheet:'表1',address:'A1',value:'预算'}]])
})

function quickStore(call) {
  return { runtime:{call}, target:async()=>({id:'web:5'}), status:async()=>({}), edit:(_,apply)=>apply() }
}

test('模型生成期间若用户改动文字则不落笔，公式形式的返回值也不会写入', async () => {
  let current = '原文', count = 0
  const store = quickStore(name => {
    assert.equal(name, 'read_sheet')
    return { cells:{A1:{value:current}} }
  })
  const ctx = { sessionController:{resolveAgent:async()=>({agent:{model:{current:()=>({provider:'p',model:'m'})}}})},
    llm:{prepareCall:async()=>({config:{},stream:async function*(){
      count++
      if(count===1) current='用户修改'
      yield {type:'text-delta',index:0,text: count===1?'["新文"]':'["=1+2"]'}
      yield {type:'finish',reason:{kind:'stop'}}
    }})} }
  const run = () => quickEdit(ctx,store,{kind:'sheets'}, {sheet:'表1',range:'A1'}, '润色')
  await assert.rejects(run(),/等待期间/)
  await assert.rejects(run(),/疑似公式/)
  assert.equal(count,2)
})

test('PPT 仅修改选中的文本框，拒绝被截断的文本', async () => {
  let truncated=false
  const ops=[]
  const store = quickStore((name,args)=>{
    if(name==='read_deck') return {slides:[{id:'s_1',index:0,elements:[
      {type:'text',id:'e_1',text:'abc',textTruncated:truncated},
      {type:'text',id:'e_2',text:'def'}
    ]}]}
    ops.push(...args.ops)
  })
  const run=()=>quickEdit({},store,{kind:'slides'},{slide:0,elements:[{id:'e_1'}]},'转为大写')
  await run()
  assert.deepEqual(ops,[{op:'setText',target:{slide:'s_1',el:'e_1'},paragraphs:[{runs:[{text:'ABC'}]}]}])
  truncated=true
  await assert.rejects(run(),/避免截断/)
})
