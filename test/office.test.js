// Changed in 2026 by the fork billchizhang/dsh-office-live
import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { copyFile, link, mkdtemp, writeFile, readFile, mkdir, rm, stat, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { Documents, files, inside } from '../host/files.js'
import { definitions } from '../host/tools.js'
import { Runtime, unpack } from '../host/runtime.js'
import { engineEnv, enginePaths } from '../host/platform.js'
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
      return args.tool === 'dsh_review' ? { review: 1, changes: [{ block: 0, old: 'a', new: 'b' }], kinds: [], single: true } : { ok: true }
    }
  }
  const store = new Documents(runtime, root)
  const { id } = await store.open('session', cwd, doc)
  const entry = store.get('session', id)
  const exec = (name, args, session = 'session') => definitions(store).find(x => x.name === name)
    .execute({ document: id, ...args }, { agent: { session: { id: session } } })
  return { store, doc, root, cwd, id, entry, calls, exec }
}

test('The workspace lists only files that can be edited, and refuses a path or a folder link that leaves it', async t => {
  const { root, cwd } = await create(t)
  for (const file of ['报告.PPTX', '预算.xlsx', '~$合同.docx', 'x.txt']) await writeFile(join(cwd, file), 'test')
  assert.equal((await files(cwd)).rows.length, 3)
  await writeFile(join(root, 'x.docx'), 'secret')
  await assert.rejects(inside(cwd, '../x.docx'), { key: 'path.outside' })
  await symlink(root, join(cwd, 'escape'), 'junction')
  await assert.rejects(inside(cwd, 'escape/x.docx'), { key: 'path.outside' })
})

test('A tool uses the real tab of its own conversation, and Word always tracks the changes of the AI', async t => {
  const { id, calls, exec } = await create(t)
  assert.equal(JSON.parse(await exec('office_list'))[0].document, id)
  assert.deepEqual(JSON.parse(await exec('office_list', {}, 'other')), [])
  // The agent hears what it can do, so that it does not look for another way to the file.
  for (const tool of ['office_read', 'office_edit', 'office_save']) await assert.rejects(exec(tool, {}, 'other'), /not open in the right sidebar.*ask the user to open it there/)
  await exec('office_edit', { tool: 'replace_blocks', input: { html: '<p>新</p>' } })
  const [tool, args] = calls.find(([, args]) => args.tool === 'replace_blocks')
  assert.equal(calls.at(-1)[1].action, 'save')
  assert.equal(tool, 'run_docx_tool')
  assert.equal(args.track, true)
  assert.equal(args.author, 'DSH (AI)')
  assert.equal(args.document, 'web:' + id)
})

test('A conflict stops the save, a copy keeps both versions, and a new load retires the old ID', async t => {
  const { store, doc, cwd, entry, id, exec } = await create(t)
  await writeFile(entry.draft, 'local')
  await writeFile(doc, 'external')
  assert.equal((await store.status(entry)).conflict, true)
  await assert.rejects(exec('office_save'), { key: 'save.conflict' })
  await assert.rejects(exec('office_edit', { tool: 'replace_blocks' }), { key: 'edit.conflict' })
  const { copy } = await store.save(entry, 'copy')
  assert.equal(await readFile(join(cwd, copy), 'utf8'), 'local')
  assert.equal(await readFile(doc, 'utf8'), 'external')
  await store.open('session', cwd, doc, true)
  assert.throws(() => store.get('session', id))
})

test('When two conversations have the same file open, only one of them can replace the old version', async t => {
  const { store, cwd, doc, entry } = await create(t)
  const other = store.get('other', (await store.open('other', cwd, doc)).id)
  await writeFile(entry.draft, 'A')
  await writeFile(other.draft, 'B')
  const all = await Promise.allSettled([entry, other].map(x => store.save(x, 'sync')))
  assert.equal(all.filter(x => x.status === 'fulfilled').length, 1)
  assert.equal(await readFile(doc, 'utf8'), 'A')
})

test('Only requests of the plugin from the same site are accepted, and the workspace of a conversation that is not loaded is found', async t => {
  const { cwd, store } = await create(t)
  const agent = { session: { header: { cwd } } }
  const handle = api({ sessions: { get: () => null }, sessionController: { resolveAgent: async () => ({ agent }) } }, store)
  const call = headers => handle(new Request('http://localhost/', { method: 'POST', headers, body: JSON.stringify({ session: 'demo', action: 'files' }) }))
  assert.equal((await call({})).status, 403)
  assert.equal((await call({ 'x-office-client': 'dsh', 'sec-fetch-site': 'cross-site' })).status, 403)
  assert.equal((await call({ 'x-office-client': 'dsh' })).status, 200)
})

test('The answer of the editor is found after a progress event, and the message of a failed edit is kept', () => {
  const result = { id: 5, result: { content: [{ type: 'text', text: '{"ok":true}' }] } }
  assert.deepEqual(unpack('data: {}\n\ndata: ' + JSON.stringify(result), 5), { ok: true })
  assert.throws(() => unpack('{"id":2,"error":{"message":"failed"}}', 2), /failed/)
})

// Node.js stands at the place of the editor program and answers like the two servers of the editor.
const standIn = `
const { createServer } = require('node:http')
const { createHash } = require('node:crypto')
const { readFileSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')
const { TEMP, TMP, TMPDIR, GENOFFICE_USER_DATA: data, GENOFFICE_WEB_HOST: host, GENOFFICE_WEB_PORT: port, GENOFFICE_LANG: language } = process.env
const { mcpPort, authorName } = JSON.parse(readFileSync(join(data, 'app-settings.json'), 'utf8'))
writeFileSync(join(data, 'seen.json'), JSON.stringify({ args: process.argv.slice(2), language, authorName, temp: { TEMP, TMP, TMPDIR } }))
let answer = '{"t":"reply","id":1,"ok":true}'
const web = createServer((_, res) => res.writeHead(302).end()).listen(port, host)
web.on('upgrade', (req, socket) => {
  const key = createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')
  socket.on('error', () => {})
  socket.write(['HTTP/1.1 101 Switching Protocols', 'Upgrade: websocket', 'Connection: Upgrade', 'Sec-WebSocket-Accept: ' + key, '', ''].join('\\r\\n'))
  // One short text frame, with its mask in the bytes 2 to 5.
  socket.once('data', frame => {
    const text = Buffer.from(frame.subarray(6, 6 + (frame[1] & 127)).map((x, i) => x ^ frame[2 + i % 4])).toString()
    writeFileSync(join(data, 'message.json'), JSON.stringify({ url: req.url, text: JSON.parse(text) }))
    socket.write(Buffer.concat([Buffer.from([0x81, answer.length]), Buffer.from(answer)]))
  })
})
createServer((_, res) => res.writeHead(202, { 'mcp-session-id': 'test' }).end()).listen(mcpPort, host)
`

async function engine(t, more = '', language) {
  const root = await mkdtemp(join(tmpdir(), 'office-engine-'))
  let end = async () => {}
  // The program ends before its folder goes: Windows does not remove the folder of a program that runs, and after a hook
  // that fails, the next ones do not run.
  t.after(async () => {
    await end()
    t.mock.timers.reset() // The next tries of `rm` need the real clock.
    await rm(root, { recursive: true, force: true, maxRetries: 6, retryDelay: 300 })
  })
  const { program, shell } = enginePaths(root)
  await mkdir(dirname(program), { recursive: true })
  await symlink(process.execPath, program)
    .catch(() => link(process.execPath, program))
    .catch(() => copyFile(process.execPath, program))
  await mkdir(join(shell, 'out/main'), { recursive: true })
  await writeFile(join(shell, 'package.json'), '{"main":"out/main/index.js"}')
  await writeFile(join(shell, 'out/main/index.js'), standIn + more)
  const runtime = new Runtime(root, join(root, 'data'))
  await runtime.start(language)
  const { child } = runtime
  const kill = child.kill.bind(child)
  end = async () => {
    if (child.exitCode !== null || child.signalCode !== null) return
    kill('SIGKILL')
    await once(child, 'exit')
  }
  const signals = []
  child.kill = signal => { signals.push(signal || 'normal'); return kill(signal) }
  // The fake clock cannot stop a real timer. The connection of `fetch` has one, and in Node.js 22 it fails when it ends after the connection.
  const { clearTimeout: stop } = globalThis
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { clearTimeout: stopFake } = globalThis
  globalThis.clearTimeout = timer => { stop(timer); stopFake(timer) }
  return { runtime, child, signals, tick: ms => t.mock.timers.tick(ms), profile: join(root, 'data', 'engine-' + process.pid) }
}

test('The editor starts with the program and the temporary folder of the system, and a normal stop sends one signal', async t => {
  const { runtime, child, signals, tick, profile } = await engine(t)
  const { args, temp, language, authorName } = JSON.parse(await readFile(join(profile, 'seen.json'), 'utf8'))
  assert.deepEqual([args, language, authorName], [['--web-only', '--lang=en-US'], 'en', 'Me'])
  const { TEMP, TMP, TMPDIR } = process.env
  assert.deepEqual(temp, JSON.parse(JSON.stringify({ TEMP, TMP, TMPDIR, ...engineEnv(profile) })))
  for (const folder of Object.values(engineEnv(profile))) assert.ok((await stat(folder)).isDirectory())
  runtime.stop()
  await once(child, 'exit', { signal: AbortSignal.timeout(5000) })
  tick(10000)
  assert.deepEqual(signals, ['normal'])
})

test('An editor that ignores the stop signal is stopped by force after 3 seconds', async t => {
  const { runtime, child, signals, tick } = await engine(t, "process.on('SIGTERM', () => {})")
  runtime.stop()
  runtime.stop()
  tick(2999)
  assert.deepEqual(signals, ['normal'])
  tick(1)
  assert.deepEqual(signals, ['normal', 'SIGKILL'])
  await once(child, 'exit', { signal: AbortSignal.timeout(5000) })
  assert.throws(() => process.kill(child.pid, 0), { code: 'ESRCH' })
})

test('The editor starts in the language of the panel, and a file from a panel in another language changes it', async t => {
  const { runtime, profile } = await engine(t, '', 'zh')
  const { args, language, authorName } = JSON.parse(await readFile(join(profile, 'seen.json'), 'utf8'))
  assert.deepEqual([args, language, authorName], [['--web-only', '--lang=zh-CN'], 'zh', '我'])
  const message = join(profile, 'message.json')
  const { token } = await runtime.start()
  await runtime.start('zh')
  await assert.rejects(stat(message), 'the same language and a call of the agent send nothing')
  await runtime.start('en')
  assert.deepEqual(JSON.parse(await readFile(message, 'utf8')),
    { url: '/?token=' + token, text: { t: 'invoke', id: 1, channel: 'home:set-language', args: ['en'] } })
  await rm(message)
  await runtime.start('en')
  await assert.rejects(stat(message), 'one message is enough')
  assert.equal(runtime.language, 'en', 'a new start of the editor uses the last language')
})

test('An editor that cannot change its language still opens the file, and the next opening tries again', async t => {
  for (const fault of [`answer = '{"t":"reply","id":1,"ok":false,"error":"no"}'`, "answer = 'no JSON'", "web.removeAllListeners('upgrade')"]) {
    await t.test(fault, async t => {
      const { runtime } = await engine(t, fault, 'zh')
      const state = await runtime.start()
      assert.equal(await runtime.start('en'), state)
      assert.equal(runtime.language, 'zh')
    })
  }
  await t.test('no reply in 3 seconds', async t => {
    const { runtime, tick } = await engine(t, `answer = '{"t":"event"}'`, 'zh')
    let open = false
    const opening = runtime.start('en').then(() => { open = true })
    const turn = () => new Promise(setImmediate)
    await turn()
    tick(2999)
    await turn()
    assert.equal(open, false)
    tick(1)
    await turn()
    assert.equal(open, true)
    await opening
    assert.equal(runtime.language, 'zh')
  })
})
