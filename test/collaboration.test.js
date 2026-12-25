// Changed in 2026 by the fork billchizhang/dsh-office-live
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { mkdir, mkdtemp, rm, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { Documents } from '../host/files.js'
import { History } from '../host/history.js'
import { beforeTurn, officeSkill } from '../host/strategy.js'
import { quickEdit, addresses } from '../host/quick.js'
import { api } from '../host/index.js'
import { definitions } from '../host/tools.js'
import { Templates } from '../host/templates.js'
import { say } from '../host/texts.js'

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'live-test-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const session = 'test'
  const runtime = {
    languages: [],
    start: async language => { runtime.languages.push(language); return { origin: 'http://localhost:4100', token: 'test' } },
    calls: [],
    async call(name, args) {
      runtime.calls.push([name, args])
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

test('After a restore, the content from before it is in the history, and the old tab cannot overwrite the original', async t => {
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
  await assert.rejects(store.save(doc, 'sync'), { key: 'document.reloaded' })
  const reopened = await store.open(session, root, file)
  assert.notEqual(doc.id, reopened.id)
  assert.equal((await history.list(store.get(session, reopened.id))).length, 3)
})

test('The history keeps equal versions once, separates the conversations, and finds a version that was changed', async t => {
  const { store, doc } = await fixture(t)
  for (let i=0; i<23; i++) await store.history.record(doc, Buffer.from(String(i)), 'save')
  await store.history.record(doc, Buffer.from('22'), 'save')
  const list = await store.history.list(doc)
  assert.equal(list.length, 20)
  assert.equal((await store.history.read(doc, list[19].id)).toString(), '3')
  await assert.rejects(store.history.read({ ...doc, session: 'other' }, list[0].id), { key: 'version.none' })
  await assert.rejects(store.history.read(doc, '../bad'), { key: 'version.none' })
  await writeFile(join(store.history.dir(doc), list[0].id), 'corrupt')
  await assert.rejects(store.history.read(doc, list[0].id), { key: 'version.damaged' })
})

test('A second outside change refuses the outdated request to keep the local version, and a new one keeps the outside version in the history', async t => {
  const { store, doc, file } = await fixture(t)
  await writeFile(doc.draft, 'local')
  await writeFile(file,'second')
  const old = await store.status(doc)
  assert.ok(old.conflict && old.dirty)
  await writeFile(file, 'third-party change')
  await assert.rejects(store.save(doc, 'keep', old.external), { key: 'save.conflict' })
  const current = await store.status(doc)
  await store.save(doc, 'keep', current.external)
  assert.equal(await readFile(file, 'utf8'), 'local')
  const [version] = await store.history.list(doc)
  assert.equal((await store.history.read(doc, version.id)).toString(), 'third-party change')
})

test('Manual edits are saved only in the first step of their own conversation, and in a conflict the file on the disk stays and the model is told', async t => {
  const { store, session, file, runtime } = await fixture(t)
  const next = async () => ({ kind:'enter', messages:[{ role:'user' }] })
  const turn = (id, step) => beforeTurn(store)({ agent:{session:{id}}, step }, next)
  runtime.dirty = 'manual'
  assert.equal((await turn('else', 1)).messages.length, 1)
  assert.equal((await turn(session, 2)).messages.length, 1)
  assert.equal(await readFile(file,'utf8'),'first')
  const decision = await turn(session, 1)
  assert.match(decision.messages[1].content[0].text, /样例.docx/)
  for (const text of [decision.messages[1].content[0].text, officeSkill.content]) assert.match(text, /Answer in the language of the user\. Keep the language of the document/)
  assert.equal(await readFile(file,'utf8'), 'manual')
  await writeFile(file,'changed outside')
  runtime.dirty = 'again'
  assert.match((await turn(session,1)).messages[1].content[0].text, /not saved completely\. Do not change them now: .*样例\.docx/)
  assert.equal(await readFile(file,'utf8'),'changed outside')
})

test('A quick edit in Excel finds the text by its address, skips numbers, formulas and hidden values, and writes one batch', async () => {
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
  return { runtime:{call}, target:async()=>({id:'web:5'}), status:async()=>({}), edit:(_,work)=>work(run=>run()) }
}

test('Nothing is written when the user changes the text while the model answers, or when the answer looks like a formula', async () => {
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
  await assert.rejects(run(), { key: 'quick.changed' })
  await assert.rejects(run(), { key: 'model.formula' })
  assert.equal(count,2)
})

test('A quick edit in PowerPoint changes only the selected text box and refuses a text that was cut off', async () => {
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
  await assert.rejects(run(), { key: 'quick.long' })
})

// A request of the panel, with the language of the panel in its header.
function asked(store, cwd) {
  store.templates = new Templates(join(cwd, 'private'))
  const handle = api({ sessions: { get: () => ({ header: { cwd } }) } }, store)
  return async (language, action, values, headers) => {
    const response = await handle(new Request('http://localhost/dsh-office-live/api', { method: 'POST',
      headers: { 'X-Office-Client': 'dsh', ...(language && { 'X-Office-Language': language }), ...headers },
      body: headers?.['X-Office-Template'] ? 'no template' : JSON.stringify({ session: 'test', action, ...values }) }))
    return { status: response.status, ...await response.json() }
  }
}

test('An answer is in the language of the panel that asks, and English with no language or an unknown one', async t => {
  const { store, root } = await fixture(t)
  const ask = asked(store, root)
  for (const [header, language] of [['en', 'en'], ['zh', 'zh'], ['zh-TW', 'zh'], [undefined, 'en'], ['fr', 'en'], ['constructor', 'en']]) {
    const outside = await ask(header, 'open', { path: '..' })
    assert.deepEqual(outside, { status: 400, error: say(language, 'path.outside'), key: 'path.outside' })
    assert.equal((await ask(header, 'nothing', { id: [...store.docs.keys()][0] })).error, say(language, 'request.action'))
    const upload = { 'X-Office-Session': 'test', 'X-Office-Template': encodeURIComponent('范本.docx') }
    assert.equal((await ask(header, '', {}, upload)).error, say(language, 'template.invalid'))
    // An error of the system has no key. It comes after one general sentence.
    const missing = await ask(header, 'open', { path: 'missing.docx' })
    assert.equal(missing.key, undefined)
    assert.ok(missing.error.startsWith(say(language, 'error.other', { reason: 'ENOENT' })), missing.error)
  }
  assert.notEqual(say('en', 'path.outside'), say('zh', 'path.outside'))
})

test('The language opens no way for a request from another page', async t => {
  const { store, root } = await fixture(t)
  const ask = asked(store, root)
  for (const [language, headers] of [['en', { 'X-Office-Client': '' }], ['zh', { 'Sec-Fetch-Site': 'cross-site' }]]) {
    assert.deepEqual(await ask(language, 'files', {}, headers), { status: 403, error: say(language, 'request.origin'), key: 'request.origin' })
  }
})

test('The name of a copy, the version list, the order of files and the editor follow the language of the panel', async t => {
  const { store, doc, root, file, runtime } = await fixture(t)
  const ask = asked(store, root)
  await mkdir(join(root, 'list'))
  for (const name of ['a.docx', '样例.docx']) await writeFile(join(root, 'list', name), '')
  await writeFile(doc.draft, 'second')
  await store.save(doc, 'sync', undefined, 'agent')
  for (const [language, mark, label, first] of [['en', '-copy-', 'Before an AI change', 'a.docx'], ['zh', '-副本-', 'AI 修改前', '样例.docx']]) {
    const { copy } = await ask(language, 'copy', { id: doc.id })
    assert.match(copy, RegExp('^样例' + mark + '\\d+\\.docx$'))
    assert.equal(await readFile(join(root, copy), 'utf8'), 'second')
    assert.equal((await ask(language, 'history', { id: doc.id })).versions[0].label, label)
    assert.equal((await ask(language, 'files', { path: 'list' })).rows[0].name, first)
    await ask(language, 'open', { path: file })
    assert.equal(runtime.languages.at(-1), language)
  }
})

test('A copy with a Chinese name and its older versions open and go back in both languages', async t => {
  const { store, root } = await fixture(t)
  const ask = asked(store, root)
  const name = '样例-副本-1766500000000.docx'
  await writeFile(join(root, name), 'first')
  for (const language of ['zh', 'en']) {
    const { id } = await ask(language, 'open', { path: name })
    const doc = store.get('test', id)
    store.runtime.call = async () => ({ documents: [{ id: 'web:2', path: doc.draft, kind: 'docs', dirty: false }] })
    await writeFile(doc.draft, 'second ' + language)
    await store.save(doc, 'sync')
    const { versions } = await ask(language, 'history', { id })
    assert.deepEqual(await ask(language, 'restore', { id, version: versions[0].id }), { status: 200, reopen: true })
    assert.equal(await readFile(join(root, name), 'utf8'), 'first')
  }
})

test('The author of agent changes has the same name in both languages', async t => {
  for (const language of ['en', 'zh']) {
    const { store, doc, root, runtime } = await fixture(t)
    await asked(store, root)(language, 'open', { path: '样例.docx' })
    const { call } = runtime
    runtime.call = async (name, args) => await call(name, args) ?? { review: 1, changes: [], kinds: [], single: true }
    await definitions(store).find(tool => tool.name === 'office_edit')
      .execute({ document: doc.path, tool: 'replace_blocks' }, { agent: { session: { id: 'test' } } })
    assert.equal(runtime.calls.find(([, args]) => args.tool === 'replace_blocks')[1].author, 'DSH (AI)')
  }
  assert.match(await readFile(new URL('../scripts/dsh-selection.ts', import.meta.url), 'utf8'), /^const author = 'DSH \(AI\)'$/m)
})
