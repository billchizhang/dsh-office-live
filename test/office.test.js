import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, readFile, mkdir, rm, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Documents, files, inside } from '../host/files.js'
import { definitions } from '../host/tools.js'
import { unpack } from '../host/runtime.js'
import { api } from '../host/index.js'

async function create(t) {
  const root = await mkdtemp(join(tmpdir(), 'office-test-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const cwd = join(root, 'workspace')
  await mkdir(cwd)
  const doc = join(cwd, '合同.docx')
  await writeFile(doc, 'first')
  const calls = []
  const runtime = {
    start: () => ({ origin: 'http://localhost:4010', token: 'test' }),
    call: async (name, args) => {
      calls.push([name, args])
      if (name === 'open_documents' && args.action === 'list') return {
        documents: [...store.docs.values()].map(d => ({ id: 'web:' + d.id, path: d.draft, kind: d.kind, dirty: true }))
      }
      return { ok: true }
    }
  }
  const store = new Documents(runtime, root)
  const { id } = await store.open('session', cwd, doc)
  const entry = store.get('session', id)
  const exec = (name, args, session = 'session') => definitions(store).find(x => x.name === name)
    .execute({ document: id, ...args }, { agent: { session: { id: session } } })
  return { store, doc, root, cwd, id, entry, calls, exec }
}

test('工作区只列出可编辑文件，拒绝上级路径与目录链接越界', async t => {
  const { root, cwd } = await create(t)
  for (const file of ['报告.PPTX', '预算.xlsx', '~$合同.docx', 'x.txt']) await writeFile(join(cwd, file), 'test')
  assert.equal((await files(cwd)).rows.length, 3)
  await writeFile(join(root, 'x.docx'), 'secret')
  await assert.rejects(inside(cwd, '../x.docx'), /工作区/)
  await symlink(root, join(cwd, 'escape'), 'junction')
  await assert.rejects(inside(cwd, 'escape/x.docx'), /工作区/)
})

test('工具使用当前会话的真实标签，Word 强制记录 AI 修订', async t => {
  const { id, calls, exec } = await create(t)
  assert.equal(JSON.parse(await exec('office_list'))[0].document, id)
  assert.deepEqual(JSON.parse(await exec('office_list', {}, 'other')), [])
  await assert.rejects(exec('office_read', {}, 'other'), /当前会话/)
  await exec('office_edit', { tool: 'replace_blocks', input: { html: '<p>新</p>' } })
  const [tool, args] = calls.find(([name]) => name === 'run_docx_tool')
  assert.equal(calls.at(-1)[1].action, 'save')
  assert.equal(tool, 'run_docx_tool')
  assert.equal(args.track, true)
  assert.equal(args.author, 'DSH (AI)')
  assert.equal(args.document, 'web:' + id)
})

test('外部冲突禁止写回，另存保留两个版本，重新载入废弃旧 ID', async t => {
  const { store, doc, cwd, entry, id, exec } = await create(t)
  await writeFile(entry.draft, 'local')
  await writeFile(doc, 'external')
  assert.equal((await store.status(entry)).conflict, true)
  await assert.rejects(exec('office_save'), /外部/)
  await assert.rejects(exec('office_edit', { tool: 'replace_blocks' }), /外部/)
  const { copy } = await store.save(entry, 'copy')
  assert.equal(await readFile(join(cwd, copy), 'utf8'), 'local')
  assert.equal(await readFile(doc, 'utf8'), 'external')
  await store.open('session', cwd, doc, true)
  assert.throws(() => store.get('session', id))
})

test('同一文件的两个会话只能有一个写入旧版本', async t => {
  const { store, cwd, doc, entry } = await create(t)
  const other = store.get('other', (await store.open('other', cwd, doc)).id)
  await writeFile(entry.draft, 'A')
  await writeFile(other.draft, 'B')
  const all = await Promise.allSettled([entry, other].map(x => store.save(x, 'sync')))
  assert.equal(all.filter(x => x.status === 'fulfilled').length, 1)
  assert.equal(await readFile(doc, 'utf8'), 'A')
})

test('只接收插件同站请求，支持从未加载的会话恢复工作区', async t => {
  const { cwd, store } = await create(t)
  const agent = { session: { header: { cwd } } }
  const handle = api({ sessions: { get: () => null }, sessionController: { resolveAgent: async () => ({ agent }) } }, store)
  const call = headers => handle(new Request('http://localhost/', { method: 'POST', headers, body: JSON.stringify({ session: 'demo', action: 'files' }) }))
  assert.equal((await call({})).status, 403)
  assert.equal((await call({ 'x-office-client': 'dsh', 'sec-fetch-site': 'cross-site' })).status, 403)
  assert.equal((await call({ 'x-office-client': 'dsh' })).status, 200)
})

test('MCP 跳过进度事件并保留编辑失败信息', () => {
  const result = { id: 5, result: { content: [{ type: 'text', text: '{"ok":true}' }] } }
  assert.deepEqual(unpack('data: {}\n\ndata: ' + JSON.stringify(result), 5), { ok: true })
  assert.throws(() => unpack('{"id":2,"error":{"message":"failed"}}', 2), /failed/)
})
