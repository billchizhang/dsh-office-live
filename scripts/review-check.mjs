// Checks the review of agent changes in the real editor: npm run check:review. It needs the editor of `npm run setup`,
// and no DeepSeek Harness, model, or account. All documents are made up, and the test profile goes away at the end.
//
// The own page of the editor opens only blank documents, so the check needs a browser. The program of the editor is
// one: it starts this file a second time, as a hidden window that Node.js drives over the channel between them.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { say } from '../host/texts.js'
import { explainFaults, language } from './language.mjs'

// Electron starts only after this file is loaded, so nothing here may wait for it.
if (process.versions.electron) browser(await import('electron'))
else {
  explainFaults()
  await check()
}

async function browser({ app, BrowserWindow }) {
  app.commandLine.appendSwitch('force-color-profile', 'srgb')
  app.dock?.hide()
  await app.whenReady()
  const window = new BrowserWindow({ show: false, webPreferences: { backgroundThrottling: false } })
  await window.loadURL('about:blank')
  const tools = window.webContents.debugger
  tools.attach('1.3')
  tools.on('message', (_, method, params) => process.send({ method, params }))
  process.on('message', ({ id, method, params }) => tools.sendCommand(method, params)
    .then(result => process.send({ id, result }), error => process.send({ id, error: error.message })))
  process.on('disconnect', () => app.exit())
  process.send({ ready: true })
}

async function check() {
  const { Documents } = await import('../host/files.js')
  const { enginePaths } = await import('../host/platform.js')
  const { Runtime, engineRoot } = await import('../host/runtime.js')
  const { checkEngineFiles } = await import('./engine-files.mjs')

  const engine = engineRoot()
  // With an editor that has only one of the two review parts, the first check of the other one says so.
  await checkEngineFiles(engine).catch(fault => { if (fault.key !== 'engine.review') throw fault })
  const root = await mkdtemp(join(tmpdir(), 'office-review-check-'))
  const work = join(root, 'work')
  const runtime = new Runtime(engine, join(root, 'data'))
  const store = new Documents(runtime, join(root, 'data'))
  // The panel is a page with the editor in a frame, as in DeepSeek Harness.
  let page = ''
  const server = createServer((_, response) => response.writeHead(200, { 'content-type': 'text/html' }).end(page)).listen(0, '127.0.0.1')
  const window = spawn(enginePaths(engine).program, [fileURLToPath(import.meta.url), '--user-data-dir=' + join(root, 'browser')],
    { stdio: ['ignore', 'ignore', 'inherit', 'ipc'], windowsHide: true })
  const answers = new Map()
  let count = 0
  const send = (method, params) => new Promise((resolve, reject) => {
    answers.set(++count, message => message.error ? reject(Error(message.error)) : resolve(message.result))
    window.send({ id: count, method, params })
  })
  const results = []
  async function rule(name, run) {
    let fault = ''
    try { await run() } catch (error) { fault = error.message }
    results.push(!fault)
    console.log((fault ? 'FAIL  ' : 'ok    ') + name + (fault && ': ' + fault))
  }

  // Runs code in the page of the panel, or in the frame with the editor.
  let frames = []
  async function look(code, editor = true) {
    const frame = frames.findLast(frame => frame.auxData?.isDefault && frame.origin.endsWith(':' + server.address().port) !== editor)
    const { result, exceptionDetails: fault } = await send('Runtime.evaluate', { expression: code, contextId: frame?.id, returnByValue: true })
    if (fault) throw Error(fault.exception?.description ?? fault.text)
    return result.value
  }
  // Waits until the code gives this value. Some things need a new picture first.
  async function expect(what, value, code, editor) {
    let now
    for (let tries = 0; tries < 50; tries++) {
      if (isDeepStrictEqual(now = await look(code, editor), value)) return
      await wait(100)
    }
    equal(what, now, value)
  }
  async function click(code) {
    const [x, y] = await look(`(() => { const r = ${code}.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] })()`)
    for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 })
  }
  async function press(key, windowsVirtualKeyCode, modifiers = 0) {
    for (const type of ['rawKeyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key, code: key.length === 1 ? 'Key' + key.toUpperCase() : key, windowsVirtualKeyCode, modifiers })
  }

  // Opens a file as the panel does, and waits until the editor lists it.
  async function show(name) {
    const { id, url } = await store.open('check', work, name)
    const address = new URL(url)
    address.searchParams.set('host', 'http://127.0.0.1:' + server.address().port)
    page = `<style>body{margin:0}iframe{border:0;width:100vw;height:100vh}</style><script>got = []; onmessage = ({ data }) => { if (/^dsh:review/.test(data?.type)) got.push(data) }</script><iframe src="${address.href.replaceAll('&', '&amp;')}"></iframe>`
    await send('Page.navigate', { url: address.searchParams.get('host') })
    const doc = store.get('check', id)
    for (let tries = 0; ; tries++) {
      try { await store.target(doc); return doc }
      catch (error) { if (tries === 200) throw error }
      await wait(100)
    }
  }
  const tool = async (doc, name, input) => runtime.call(doc.kind === 'docs' ? 'run_docx_tool' : 'run_xlsx_tool',
    { tool: name, input, document: (await store.target(doc)).id })
  const review = (doc, action, more) => tool(doc, 'dsh_review', { action, ...more })

  // Opens a copy of a made-up file, with other content when there is a function for its parts.
  const copy = async (name, type, adapt) => {
    const parts = await texts(await readFile(join(work, 'review' + type)))
    adapt?.(parts)
    await writeFile(join(work, name + type), await zip(parts))
    return show(name + type)
  }
  const excel = (name, adapt) => copy(name, '.xlsx', adapt)
  const word = (name, adapt) => copy(name, '.docx', adapt)
  const saved = async doc => cells(await store.flush(doc, await store.target(doc)))
  // Outside of `begin` and `end`, an operation counts as an edit of the user.
  const edit = async (doc, ops) => runtime.call('apply_sheet_ops', { ops: ops.map(op => ({ sheet: 'Data', ...op })), document: (await store.target(doc)).id })
  // One call of the agent, and its marks as the host part shows them.
  async function call(doc, ops) {
    await review(doc, 'begin')
    await edit(doc, ops)
    const end = await review(doc, 'end')
    const changes = end.changes.map((change, i) => ({ id: '1.' + i, ...change }))
    await review(doc, 'show', { changes })
    return { ...end, changes }
  }
  const marks = async doc => (await review(doc, 'list')).changes.map(({ cell, gone, edited }) => gone ? 'gone' : cell + (edited ? ' edited' : ''))
  // One call of the agent in Word. The host part saves after it, so each next step works on the file.
  async function write(doc, name, input) {
    const document = (await store.target(doc)).id
    await runtime.call('read_document', { document })
    await review(doc, 'begin')
    await runtime.call('run_docx_tool', { tool: name, input, document, track: true, author: 'DSH (AI)' })
    const end = await review(doc, 'end')
    const changes = end.changes.map((change, i) => ({ id: name + i, ...change }))
    await review(doc, 'show', { changes })
    await file(doc)
    return { ...end, changes }
  }
  const replace = (find, text) => ({ ops: [{ op: 'findReplace', find, replace: text }] })
  // All parts of the file after a save.
  const file = async doc => {
    const parts = await texts(await store.flush(doc, await store.target(doc)))
    // After a rejection the editor leaves empty properties. They say nothing.
    doc.text = parts['word/document.xml'] = parts['word/document.xml'].replaceAll('<w:pPr></w:pPr>', '')
    return parts
  }
  const listed = async doc => (await review(doc, 'list')).changes.map(({ old, new: now, gone, edited }) => gone ? 'gone' : [old, now, ...(edited ? ['edited'] : [])].join('>'))
  const set = (address, value) => ({ op: typeof value === 'string' && value.startsWith('=') ? 'set_formula' : 'set_cell', address, [typeof value === 'string' && value.startsWith('=') ? 'formula' : 'value']: value })

  // One call of the agent, and one action of the panel, through the host part. A call of Excel can have more than one operation.
  const agent = (doc, ...calls) => store.edit(doc, async change => {
    const document = (await store.target(doc)).id, [[name, input]] = calls
    if (doc.kind === 'docs') await runtime.call('read_document', { document })
    return change(() => doc.kind === 'docs' ? runtime.call('run_docx_tool', { tool: name, input, document, track: true, author: 'DSH (AI)' })
      : runtime.call('apply_sheet_ops', { ops: calls.map(([op, input]) => ({ op, sheet: 'Data', ...input })), document }), calls.map(([name]) => name))
  })
  const panel = (doc, action, input = {}) => store.alone(doc, () => store.reviews[action](doc, input))
  // One batch of each kind, one after the other. `found` is what the change writes into the file. The single change comes first, because
  // without an earlier change, Discard opens the original and not the copy from before the call.
  async function batches(app, single, open, list) {
    const all = async data => {
      const text = Object.values(await texts(data)).join('\n')
      return list.filter(([, , found]) => found.test(text)).map(([kind]) => kind)
    }
    const lines = async doc => (await panel(doc, 'review')).changes
    const kinds = list.map(([kind]) => kind)
    let doc, original, before
    await rule(app + ': the draft for the batches has none of their changes', async () => {
      doc = await open('batches')
      original = await readFile(doc.file)
      equal('single change', (await agent(doc, single)).review, { open: 1, batch: false })
      before = await readFile(doc.draft)
      equal('draft', await all(before), [])
    })
    for (const [i, [kind, call]] of list.entries()) {
      await rule(`${app}: a batch of the kind "${kind}" is in the list and in the draft`, async () => {
        equal('answer', (await agent(doc, call)).review, { open: i + 2, batch: true })
        equal('list', (await lines(doc)).slice(1).map(line => line.kinds.join()), kinds.slice(0, i + 1))
        equal('draft', (await all(await readFile(doc.draft))).includes(kind), true)
      })
    }
    await rule(app + ': Discard of the first batch takes all of them out of the editor and the draft', async () => {
      const decide = async confirmed => panel(doc, 'decide', { decision: 'discard', changes: [(await lines(doc))[1]], confirmed })
      const { confirm } = await decide()
      equal('question', confirm, { edits: false, changes: list.length - 1, decisions: 0 })
      equal('Discard', (await decide(confirm)).reopen, true)
      doc = await show(doc.path)
      equal('list', (await lines(doc)).filter(line => line.state === 'open').map(line => !!line.batch), [false])
      equal('draft', before.equals(await readFile(doc.draft)), true)
      equal('editor', await all(await store.flush(doc, await store.target(doc))), [])
    })
    await rule(app + ': Keep of the same batches leaves all of them in the original', async () => {
      const calls = list.map(([, call]) => call)
      // Excel: two calls with many operations. A call that also changes rows or sheets does not name `rich` and `formula`.
      for (const group of doc.kind === 'sheets' ? [calls.slice(0, 2), calls.slice(2)] : calls.map(call => [call])) await agent(doc, ...group)
      equal('list', [...new Set((await lines(doc)).filter(line => line.state === 'open').flatMap(line => line.kinds ?? []))].sort(), [...kinds].sort())
      equal('original before Keep', original.equals(await readFile(doc.file)), true)
      equal('Keep', (await panel(doc, 'decide', { decision: 'keep', all: true, version: doc.version })).saved, true)
      const now = await readFile(doc.file)
      equal('original', await all(now), kinds)
      equal('marks', /<w:(ins|del|\w+Change)\b[^>]*DSH \(AI\)/.test((await texts(now))['word/document.xml']), false)
    })
  }

  try {
    await mkdir(work)
    await makeFiles(work)
    await Promise.race([once(window, 'message', { signal: AbortSignal.timeout(30000) }), once(window, 'exit').then(() => { throw Error('The hidden window did not start.') })])
    window.on('message', message => {
      answers.get(message.id)?.(message)
      answers.delete(message.id)
      if (message.method === 'Runtime.executionContextCreated') frames.push(message.params.context)
      if (message.method === 'Runtime.executionContextsCleared') frames = []
    })
    await send('Runtime.enable')
    await send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 800, deviceScaleFactor: 1, mobile: false })
    for (const name of ['review.xlsx', 'review.docx']) {
      await rule(name + ' opens, and its editor has a review part', async () => {
        const { review: version } = await review(await show(name), 'hello')
        if (version !== 1) throw Error('version ' + version)
      })
    }

    const ops = [set('A2', 45000), set('B2', 5), set('C3', 'text'), set('D2', 7), set('D3', '=B3*C3*2'), set('F1', 'new')]
    await rule('Excel: a call gives one change for each cell, and none for a cell that only calculates again', async () => {
      const doc = await excel('call')
      // The editor calculates about one second after a file opens. Before that, the old formula has no result yet.
      for (let tries = 0; !(await runtime.call('read_sheet', { document: (await store.target(doc)).id, sheet: 'Data', addresses: ['D2'] })).cells.D2.display; tries++) {
        if (tries === 100) throw Error('D2 has no result')
        await wait(100)
      }
      const { changes, kinds, single, calculated } = await call(doc, [...ops, set('B4', 10)])
      equal('cells', changes.map(change => change.cell).sort(), ['A2', 'B2', 'B4', 'C3', 'D2', 'D3', 'F1'])
      equal('answer', { kinds, single, calculated }, { kinds: [], single: true, calculated: true })
      equal('old formula', changes.find(change => change.cell === 'D2').old, { text: '$4,002.00', formula: '=B2*C2' })
    })
    await rule('Excel: Discard gives back value, type, formula, and format, also in the file, and Keep leaves the new content', async () => {
      const doc = await excel('decide')
      const before = await saved(doc)
      const { changes } = await call(doc, ops)
      const kept = changes.filter(change => change.cell === 'C3')
      equal('Keep', (await review(doc, 'keep', { changes: kept })).done, true)
      equal('Discard', (await review(doc, 'discard', { changes: changes.filter(change => !kept.includes(change)) })).done, true)
      equal('marks', await marks(doc), [])
      // D3 depends on the cell that stays.
      const [[c, , kept3], ...rest] = differ(before, await saved(doc))
      equal('kept cell', [c, kept3.text, rest.map(([name]) => name)], ['C3', 'text', ['D3']])
    })
    await rule('Excel: a format that the user gives to a marked cell stays after Discard', async () => {
      const doc = await excel('own format')
      const before = await saved(doc)
      const { changes } = await call(doc, [set('B2', 5), set('F1', 'new')])
      await edit(doc, ['B2', 'F1'].map(range => ({ op: 'format_range', range, format: { fillColor: '#ff0000' } })))
      equal('marks', (await marks(doc)).sort(), ['B2', 'F1'])
      equal('Discard', (await review(doc, 'discard', { changes })).done, true)
      const after = differ(before, await saved(doc))
      equal('cells', after.map(([name, a, b]) => [name, (a?.text ?? '') === (b.text ?? ''), /rgb="FFFF0000"/.test(b.format[1])]), [['B2', true, true], ['F1', true, true]])
    })
    await rule('Excel: a decision on another content than the one in the cell changes nothing', async () => {
      const doc = await excel('refuse')
      const { changes } = await call(doc, ops)
      await edit(doc, [set('B2', 6)])
      for (const action of ['keep', 'discard']) {
        equal(action, (await review(doc, action, { changes })).done, false)
        equal(action + ' of an unknown one', (await review(doc, action, { changes: [{ id: 'none' }] })).done, false)
      }
      equal('marks', (await marks(doc)).sort(), ['A2', 'B2 edited', 'C3', 'D2', 'D3', 'F1'])
    })
    await rule('Excel: marks and box are not in the file', async () => {
      const doc = await excel('trace')
      const parts = Object.keys(await unzip(await readFile(doc.draft)))
      const before = await saved(doc)
      await call(doc, [set('B2', 5)])
      await review(doc, 'reveal', { id: '1.0' })
      await expect('box', true, "!!document.querySelector('#dsh-review-box')")
      const after = await saved(doc)
      equal('cells', differ(before, after).map(([name, a, b]) => [name, isDeepStrictEqual(a.format, b.format)]), [['B2', true], ['D2', true]])
      equal('parts', Object.keys(await unzip(await readFile(doc.draft))).filter(part => !parts.includes(part) && /drawing|media|comment/i.test(part)), [])
    })
    await rule('Excel: marks move with new and deleted rows, and an undo gives them back', async () => {
      const doc = await excel('rows')
      const before = await saved(doc)
      const { changes } = await call(doc, [set('B2', 5), set('D4', '=B4+C4')])
      const undo = async () => {
        await look("document.querySelector('iframe').focus()", false)
        await look("document.querySelector('canvas').focus()")
        // Ctrl+Z is for Windows and Command+Z for the Mac. The other one does nothing.
        for (const modifier of [2, 4]) await press('z', 90, modifier)
        await wait(500)
      }
      await edit(doc, [{ op: 'insert_rows', row: 1, count: 2 }])
      equal('after two new rows', await marks(doc), ['B4', 'D6'])
      await undo()
      equal('after the undo', await marks(doc), ['B2', 'D4'])
      await edit(doc, [{ op: 'delete_rows', row: 2, count: 1 }])
      equal('after a deleted row', await marks(doc), ['gone', 'D3'])
      await undo()
      equal('after the second undo', await marks(doc), ['B2', 'D4'])
      equal('Discard', (await review(doc, 'discard', { changes })).done, true)
      // Also without a review, the pinned editor saves no result for the formula of a row that an undo brought back.
      const written = ([, was, now]) => !now?.formula || now.formula !== was?.formula || !isDeepStrictEqual(now.format, was.format)
      equal('file', differ(before, await saved(doc)).filter(written), [])
    })
    await rule('Excel: the box at a cell shows the old content, and a press only sends one message', async () => {
      const doc = await excel('box')
      await call(doc, [set('B2', 5)])
      await review(doc, 'reveal', { id: '1.0' })
      await expect('text', 'Was $2,001.00KeepDiscard', "document.querySelector('#dsh-review-box')?.textContent")
      await look('got.length = 0', false)
      const button = "document.querySelector('[data-review=discard]')"
      // A new page can lose a press while it still draws.
      for (let i = 0; i < 20 && !await look('got.length', false); i++) {
        await click(button)
        await wait(100)
      }
      await click(button)
      await expect('message', [{ type: 'dsh:review-decide', id: '1.0', decision: 'discard' }], 'got', false)
      equal('marks', await marks(doc), ['B2'])
      await look("document.querySelector('iframe').focus()", false)
      await press('Escape', 27)
      await expect('box after Escape', false, "!!document.querySelector('#dsh-review-box')")
    })
    await rule('Excel: the box is next to its cell, also after a scroll and a zoom', async () => {
      const doc = await excel('place')
      await call(doc, [set('B12', 5)])
      await review(doc, 'reveal', { id: '1.0' })
      const box = "document.querySelector('#dsh-review-box')"
      let was = ''
      for (const [what, modifiers, deltaY] of [['start', 0, 0], ['scroll', 0, 20], ['zoom', 2, -100]]) {
        if (deltaY) await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 700, y: 500, deltaX: 0, deltaY, modifiers })
        await expect('box moved after ' + what, true, `!!${box} && JSON.stringify(${box}.getBoundingClientRect()) !== ${JSON.stringify(was)}`)
        await wait(300)
        was = await look(`JSON.stringify(${box}.getBoundingClientRect())`)
        // A press on the cell under this point must leave the same cell selected, and so the box.
        const { x, y } = JSON.parse(was)
        for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: x - 10, y: y + 8, button: 'left', clickCount: 1 })
        await wait(200)
        equal('cell next to the box after ' + what, await look("[...document.querySelectorAll('input')].map(input => input.value).find(value => /^[A-Z]+\\d+$/.test(value))"), 'B12')
        equal('box after ' + what, await look('!!' + box), true)
      }
      await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 700, y: 500, deltaX: 0, deltaY: 300 })
      await expect('box of a cell out of view', false, '!!' + box)
    })
    // The next key in the list is a decision, and in the message field it is a text. In the grid, it would write over the cell.
    await rule('Excel: the page takes the focus only when the user goes to it', async () => {
      const doc = await excel('focus')
      const { changes } = await call(doc, [set('B2', 5), set('B4', 10)])
      await expect('page', true, "!!document.querySelector('canvas')")
      await wait(500)
      await look("document.body.prepend(Object.assign(document.createElement('button'), { id: 'list' })); document.querySelector('#list').focus()", false)
      const stays = async (what, run) => {
        await run()
        await wait(300)
        equal('focus after ' + what, await look('document.activeElement.id', false), 'list')
      }
      for (const change of changes) await stays('the place of ' + change.cell, () => review(doc, 'reveal', change))
      await stays('Discard', () => review(doc, 'discard', { changes: [changes[1]] }))
      await stays('a change of the agent', () => call(doc, [set('B4', 11), set('F5', 1)]))
      await stays('a save', async () => store.flush(doc, await store.target(doc)))
      await click("[...document.querySelectorAll('canvas')].sort((a, b) => b.height - a.height)[0]")
      equal('focus after a click', await look('document.activeElement.tagName', false), 'IFRAME')
      await send('Input.insertText', { text: '4242' })
      await press('Enter', 13)
      await wait(300)
      equal('text in the grid', Object.values(await saved(doc)).filter(cell => cell.text === '4242').length, 1)
    })
    await rule('Excel: 1,000 cells: the list and a place in 1 second, Keep of all in 10 seconds', async () => {
      const doc = await excel('many')
      const answer = await agent(doc, ...[0, 1].map(part => ['set_range', { start: `H${part * 500 + 1}`, values: Array.from({ length: 500 }, (_, i) => [part * 500 + i]) }]))
      equal('changes', answer.review, { open: 1000, batch: false })
      // The save of the call loads the workbook again, and the first list waits for that: about 1 second, also with one cell.
      await panel(doc, 'review')
      const time = async (what, limit, run) => {
        const start = Date.now()
        await run()
        if (Date.now() - start > limit) throw Error(`${what}: ${Date.now() - start} ms`)
      }
      let line
      await time('list', 1000, async () => { line = (await panel(doc, 'review')).changes[900] })
      await time('place', 1000, async () => equal('place', await panel(doc, 'reveal', { change: line.id }), { shown: true }))
      await expect('box at the place', true, "!!document.querySelector('#dsh-review-box')")
      await time('Keep', 10000, async () => equal('Keep', (await panel(doc, 'decide', { decision: 'keep', all: true, version: doc.version })).saved, true))
      equal('last cell in the original', (await cells(await readFile(doc.file))).H1000.text, '999')
    })
    await rule('Excel: a formula has its new result in the file, also directly after a save', async () => {
      const doc = await excel('late')
      await edit(doc, [set('F1', 1)])
      await saved(doc)
      equal('calculated', (await call(doc, [set('B4', 10)])).calculated, true)
      equal('D4', (await saved(doc)).D4.text, '40')
    })

    // An array formula cannot be put back alone.
    const array = parts => { parts['xl/worksheets/sheet1.xml'] = parts['xl/worksheets/sheet1.xml'].replace('</sheetData>', '<row r="9"><c r="A9"><f t="array" ref="A9">SUM({1,2}*2)</f><v>6</v></c></row></sheetData>') }
    await batches('Excel', ['set_cell', { address: 'H20', value: 1 }], name => excel(name, array), [
      ['rich', ['set_cell', { address: 'A7', value: 'plain' }], />plain</],
      ['formula', ['set_cell', { address: 'A9', value: 77 }], /<v>77</],
      ['sort', ['sort_range', { range: 'A1:C5', byColumn: 'C', order: 'desc' }], /r="C1"[^>]*><v>5</],
      ['cells', ['fill_range', { source: 'C1', target: 'F1:F3' }], /r="F3"/],
      ['format', ['merge_cells', { range: 'F5:G5' }], /<mergeCell /],
      ['filter', ['set_filter', { range: 'A1:C5' }], /<autoFilter/],
      ['page', ['set_page_setup', { orientation: 'landscape' }], /orientation="landscape"/],
      ['comment', ['set_note', { address: 'B2', text: 'A note.' }], /A note\./],
      ['table', ['add_table', { range: 'J1:K3', name: 'Own' }], /displayName="Own"/],
      ['chart', ['add_chart', { chartType: 'column', dataRange: 'B1:C5' }], /barChart/],
      ['sheet', ['add_sheet', { sheet: undefined, name: 'Second' }], /name="Second"/],
      ['other', ['set_freeze', { rows: 1, columns: 0 }], /<pane /],
      ['rows', ['insert_rows', { row: 6, count: 1 }], /r="A8"/]
    ])

    await rule('Word: Discard gives back the same file, and Keep gives normal text', async () => {
      const doc = await word('decide')
      const before = await file(doc)
      equal('no change', (({ changes, kinds, single }) => ({ changes, kinds, single }))(await write(doc, 'apply_ops', replace('not there', 'x'))), { changes: [], kinds: [], single: true })
      const { changes, kinds, single } = await write(doc, 'apply_ops', replace('paragraph', 'part'))
      equal('answer', [changes.map(change => [change.block, change.old, change.new]), kinds, single], [[[0, 'paragraph', 'part'], [2, 'paragraph', 'part']], [], true])
      equal('another text', (await review(doc, 'discard', { changes: [changes[0], { ...changes[1], new: 'x' }] })).done, false)
      equal('list', await listed(doc), ['paragraph>part', 'paragraph>part'])
      equal('Discard', (await review(doc, 'discard', { changes })).done, true)
      equal('file after Discard', await file(doc), before)
      const next = await write(doc, 'apply_ops', replace('bold words', 'strong terms'))
      equal('Keep', (await review(doc, 'keep', next)).done, true)
      const text = (await file(doc))['word/document.xml']
      equal('text after Keep', [text.includes('DSH (AI)'), text.includes('<w:rPr><w:b/></w:rPr><w:t xml:space="preserve">strong terms'), /<w:(ins|del)\b[^>]*Reviewer One/.test(text)], [false, true, true])
      equal('list after Keep', await listed(doc), [])
    })
    await rule('Word: the cuts and the notes that Word puts into a text do not make a change a batch, and a lost bookmark does', async () => {
      const doc = await word('session', parts => { parts['word/document.xml'] = parts['word/document.xml'].replace('<w:sectPr>', '<w:p w:rsidR="00AB12CD"><w:r><w:t>Session</w:t></w:r><w:proofErr w:type="spellStart"/>' +
        '<w:r w:rsidRPr="00AB12CD"><w:t xml:space="preserve"> text.</w:t></w:r></w:p><w:p><w:bookmarkStart w:id="0" w:name="Own"/><w:r><w:t>Marked text.</w:t></w:r><w:bookmarkEnd w:id="0"/></w:p><w:sectPr>') })
      for (const [find, expected] of [['Session', true], ['Marked', false]]) {
        const { changes, single } = await write(doc, 'apply_ops', replace(find, 'Other'))
        equal(find, [changes.length, single], [1, expected])
        equal('Discard', (await review(doc, 'discard', { changes })).done, true)
      }
    })
    await rule('Word: a file of Word 2007 or in the Strict format gives single changes, also with its first change', async () => {
      const adapt = {
        'Word 2007': xml => xml.replace('<w:document ', '<w:document xmlns:ve="http://schemas.openxmlformats.org/markup-compatibility/2006" '),
        Strict: xml => xml.replaceAll('http://schemas.openxmlformats.org/wordprocessingml/2006/main', 'http://purl.oclc.org/ooxml/wordprocessingml/main')
      }
      for (const [name, change] of Object.entries(adapt)) {
        const doc = await word(name, parts => { for (const part in parts) parts[part] = change(parts[part]) })
        const { changes, single, kinds } = await write(doc, 'replace_blocks', { startBlockIndex: 2, endBlockIndex: 2, html: '<p>New paragraph.</p>' })
        equal(name, [changes.map(change => [change.old, change.new]), single, kinds], [[['Last paragraph.', 'New paragraph.']], true, []])
        equal(name + ', Discard', (await review(doc, 'discard', { changes })).done, true)
        equal(name + ', text', /New paragraph|DSH \(AI\)/.test((await file(doc))['word/document.xml']), false)
      }
    })
    await rule('Word: older marks of the agent and marks of other persons are no change, and stay', async () => {
      const marks = [['DSH (AI)', 2025], ['DSH (AI)', 2099], ['Reviewer Two', 2025]].map(([author, year], i) => `<w:ins w:id="${50 + i}" w:author="${author}" w:date="${year}-01-05T10:00:00Z"><w:r><w:t xml:space="preserve">old${i}</w:t></w:r></w:ins>`)
      const doc = await word('marks', parts => { parts['word/document.xml'] = parts['word/document.xml'].replace('</w:p><w:sectPr>', marks.join('') + '</w:p><w:sectPr>') })
      const before = await file(doc)
      const { changes } = await write(doc, 'apply_ops', replace('Last', 'Final'))
      equal('changes', changes.map(change => [change.old, change.new]), [['Last', 'Final']])
      equal('Keep', (await review(doc, 'keep', { changes: [{ id: 'all', batch: true, since: changes[0].mark.date, until: changes[0].mark.date }] })).done, true)
      const text = (await file(doc))['word/document.xml']
      equal('marks', marks.filter(mark => !text.includes(mark.slice(20, 60))), [])
      const joined = text => text.replaceAll('</w:t></w:r><w:r><w:t xml:space="preserve">', '').replace(/ w:id="\d+"/g, '')
      equal('file', joined(text.replace('Final', 'Last')), joined(before['word/document.xml']))
      // The user can also type with tracked changes on while the agent works, so a mark in the time of a call can be theirs.
      const theirs = text => (text.match(/<w:(?:ins|del) [^>]*w:author="Reviewer/g) ?? []).length
      equal('Keep of all times', (await review(doc, 'keep', { changes: [{ id: 'all', batch: true, since: '2000-01-01T00:00:00Z', until: '2100-01-01T00:00:00Z' }] })).done, true)
      const last = (await file(doc))['word/document.xml']
      equal('marks of other persons', [theirs(last), last.includes('DSH (AI)')], [theirs(text), false])
    })
    await batches('Word', ['apply_ops', replace('Last', 'Final')], word, [
      ['page', ['set_page_setup', { orientation: 'landscape' }], /w:orient="landscape"/],
      ['header', ['set_header_footer', { kind: 'header', text: 'New header' }], /New header/],
      ['watermark', ['set_watermark', { text: 'DRAFT' }], /DRAFT/],
      ['style', ['define_style', { styleId: 'Own', name: 'Own', type: 'paragraph', run: { bold: true } }], /w:styleId="Own"/],
      ['comment', ['add_comment', { blockIndex: 0, comment: 'A comment.' }], /A comment\./],
      ['footnote', ['insert_footnote', { blockIndex: 0, text: 'A note.' }], /A note\./],
      ['endnote', ['insert_endnote', { blockIndex: 0, text: 'An end note.' }], /An end note\./],
      ['paragraph', ['apply_ops', { ops: [{ op: 'setParagraphFormat', target: { blockIndexes: [2] }, align: 'center' }] }], /<w:jc w:val="center"/],
      ['other', ['insert_chart', { kind: 'bar', title: 'Sales', categories: ['a', 'b'], series: [{ name: 's', values: [1, 2] }], afterBlockIndex: 0 }], /barChart/]
    ])
    await rule('Word: each change in a protected file is a batch, and Keep leaves its marks', async () => {
      const doc = await word('locked', parts => { parts['word/settings.xml'] = parts['word/settings.xml'].replace('/>', '><w:documentProtection w:edit="trackedChanges" w:enforcement="1"/></w:settings>') })
      const original = await readFile(doc.file)
      equal('answer', (await agent(doc, ['apply_ops', replace('Last', 'Final')])).review, { open: 1, batch: true })
      const lines = (await panel(doc, 'review')).changes
      equal('kinds', lines.map(line => line.kinds), [['protected']])
      equal('Keep', (await panel(doc, 'decide', { decision: 'keep', changes: lines })).saved, true)
      equal('original', [original.equals(await readFile(doc.file)), /DSH \(AI\)/.test((await texts(await readFile(doc.file)))['word/document.xml'])], [false, true])
    })
    // Without scripts/word-blocks.patch, the editor writes the marks of these rules wrong (research.md, R14).
    await rule('Word: a deleted paragraph is a single change, and Discard gives back the same file', async () => {
      for (const [name, op] of [['delete', { op: 'deleteBlocks', target: { blockIndexes: [0] } }], ['delete two', { op: 'deleteBlocks', target: { blockIndexes: [1, 2] } }]]) {
        const doc = await word(name)
        const before = await file(doc)
        const { changes, single } = await write(doc, 'apply_ops', { ops: [op] })
        equal(name, [changes.length > 0, single], [true, true])
        await review(doc, 'discard', { changes })
        equal(name, await file(doc), before)
      }
    })
    // Blocks 3 to 7: Twin, Middle, Twin, a table, End.
    const long = parts => {
      const line = text => `<w:p><w:r><w:t xml:space="preserve">${text}</w:t></w:r></w:p>`
      parts['word/document.xml'] = parts['word/document.xml'].replace('<w:sectPr>', line('Twin.') + line('Middle.') + line('Twin.') +
        `<w:tbl><w:tblPr><w:tblW w:w="3000" w:type="dxa"/></w:tblPr><w:tblGrid><w:gridCol w:w="3000"/></w:tblGrid><w:tr><w:tc><w:tcPr><w:tcW w:w="3000" w:type="dxa"/></w:tcPr>${line('Cell.')}</w:tc></w:tr></w:tbl>` + line('End.') + '<w:sectPr>')
    }
    const move = (from, after) => ({ op: 'moveBlocks', blockIndexes: [from].flat(), afterBlockIndex: after })
    // The text of each paragraph in the file.
    const lines = async doc => (await file(doc))['word/document.xml'].match(/<w:p[ >].*?<\/w:p>/g).map(text => text.replace(/<[^>]*>/g, ''))
    const first = 'First paragraph with bold words.'
    const all = [first, 'Text of another one person.', 'Last paragraph.', 'Twin.', 'Middle.', 'Twin.', 'Cell.', 'End.']
    await rule('Word: a moved paragraph is one change, and Keep and Discard act on both places', async () => {
      const doc = await word('move-one', long)
      const before = await file(doc)
      const { changes, single } = await write(doc, 'apply_ops', { ops: [move(0, 2)] })
      equal('change', [single, changes.map(({ block, from, moved, old, new: now }) => ({ block, from, moved, old, now }))], [true, [{ block: 3, from: 0, moved: true, old: first, now: first }]])
      equal('Discard', (await review(doc, 'discard', { changes })).done, true)
      equal('file after Discard', await file(doc), before)
      equal('Keep', (await review(doc, 'keep', await write(doc, 'apply_ops', { ops: [move(0, 2)] }))).done, true)
      equal('text after Keep', await lines(doc), [...all.slice(1, 3), first, ...all.slice(3)])
      equal('marks and format', [/DSH \(AI\)/, /<w:b\/><\/w:rPr><w:t[^>]*>bold words/].map(part => part.test(before['word/document.xml']) === part.test(doc.text)), [true, true])
    })
    await rule('Word: several moves in one call, also of equal texts and a table, never lose or double a text', async () => {
      for (const kept of [[0], [1, 2]]) {
        const doc = await word('move-many' + kept.join(''), long)
        const { changes, single } = await write(doc, 'apply_ops', { ops: [move([3, 5], 7), move(4, 0)] })
        equal('changes', [single, changes.map(change => [change.moved, change.new]).sort()], [true, [[true, 'Cell.'], [true, 'Twin.'], [true, 'Twin.']]])
        for (const [i, change] of changes.entries()) equal('decision', (await review(doc, kept.includes(i) ? 'keep' : 'discard', { changes: [change] })).done, true)
        equal('texts, ' + kept + ' kept', (await lines(doc)).sort(), [...all].sort())
        equal('marks', /DSH \(AI\)/.test(doc.text), false)
      }
    })
    await rule('Word: a move whose places cannot be matched for sure is a batch', async () => {
      const bold = parts => { long(parts); parts['word/document.xml'] = parts['word/document.xml'].replace(/<w:r>(?=<w:t [^>]*>Twin\.)/, '<w:r><w:rPr><w:b/></w:rPr>') }
      for (const [name, adapt, ops] of [
        ['the text changes in the same call', long, [move(0, 2), ...replace('bold words', 'strong terms').ops]],
        ['an equal text goes away', long, [move(3, 7), { op: 'deleteBlocks', target: { blockIndexes: [4] } }]],
        ['two equal texts have different formats', bold, [move([3, 5], 7)]]
      ]) {
        const { kinds, single } = await write(await word(name, adapt), 'apply_ops', { ops })
        equal(name, { kinds, single }, { kinds: ['other'], single: false })
      }
    })
    await rule('Word: a typed text in a moved paragraph is a part of the move, and a half that the user decided leaves the other half', async () => {
      const doc = await word('move-edit', long)
      const before = await file(doc)
      const { changes: [change] } = await write(doc, 'apply_ops', { ops: [move(4, 7)] })
      await review(doc, 'reveal', change)
      await look("document.querySelector('.ProseMirror').focus(); getSelection().modify('move', 'left', 'character'); getSelection().modify('move', 'right', 'word')")
      await send('Input.insertText', { text: 'st' })
      await wait(500)
      const now = async () => (await review(doc, 'list')).changes.map(({ old, new: now, moved = false, edited = false, gone = false }) => ({ old, now, moved, edited, gone }))
      equal('list', await now(), [{ old: 'Middle.', now: 'Middlest.', moved: true, edited: true, gone: false }])
      equal('old text', (await review(doc, 'discard', { changes: [change] })).done, false)
      equal('Discard', (await review(doc, 'discard', { changes: [{ ...change, new: 'Middlest.' }] })).done, true)
      equal('file', await file(doc), before)
      const next = await write(doc, 'apply_ops', { ops: [move(4, 7)] })
      await runtime.call('read_document', { document: (await store.target(doc)).id })
      await tool(doc, 'accept_changes', { blockIndex: 4 })
      equal('list after one half', await now(), [{ old: '', now: 'Middle.', moved: false, edited: true, gone: false }])
      const [half] = (await review(doc, 'list')).changes
      equal('the whole move', (await review(doc, 'keep', next)).done, false)
      equal('Keep of the other half', (await review(doc, 'keep', { changes: [half] })).done, true)
      equal('texts', (await lines(doc)).sort(), [...all].sort())
    })
    await rule('Word: the move of another person stays as it is, and so does their mark in a table that the agent moves', async () => {
      const mark = id => `w:id="${id}" w:author="Reviewer Two" w:date="2026-01-05T10:00:00Z"`
      const half = (kind, id) => `<w:p><w:pPr><w:rPr><w:${kind} ${mark(id)}/></w:rPr></w:pPr><w:${kind}RangeStart ${mark(id + 1)} w:name="move1"/><w:${kind} ${mark(id + 2)}><w:r><w:t xml:space="preserve">Their text.</w:t></w:r></w:${kind}><w:${kind}RangeEnd w:id="${id + 1}"/></w:p>`
      const adapt = parts => { long(parts); parts['word/document.xml'] = parts['word/document.xml'].replace('<w:sectPr>', half('moveFrom', 70) + '<w:p><w:r><w:t>Between.</w:t></w:r></w:p>' + half('moveTo', 80) + '<w:sectPr>') }
      const theirs = text => (text.match(/<w:(?:moveFrom|moveTo) [^>]*Reviewer Two/g) ?? []).length
      for (const [name, ops] of [['another paragraph', [move(0, 2)]], ['their paragraph', [move(10, 2)]], ['their text', replace('Their', 'Our').ops]]) {
        const doc = await word('move of ' + name, adapt)
        const before = await file(doc)
        const { changes, kinds, single } = await write(doc, 'apply_ops', { ops })
        if (!single) { equal(name + ' is reported', kinds.length > 0, true); continue }
        equal('Discard of ' + name, (await review(doc, 'discard', { changes })).done, true)
        equal(name, await file(doc), before)
        equal('Keep of ' + name, (await review(doc, 'keep', await write(doc, 'apply_ops', { ops }))).done, true)
        equal(name + ': their marks', [theirs((await file(doc))['word/document.xml']), /DSH \(AI\)/.test(doc.text)], [theirs(before['word/document.xml']), false])
      }
      const doc = await word('their table', parts => { long(parts); parts['word/document.xml'] = parts['word/document.xml'].replace('Cell.</w:t></w:r>', `Cell.</w:t></w:r><w:ins ${mark(90)}><w:r><w:t>More.</w:t></w:r></w:ins>`) })
      const { since, until } = await write(doc, 'apply_ops', { ops: [move(6, 0)] })
      equal('Keep of the table', (await review(doc, 'keep', { changes: [{ id: 'table', batch: true, since, until }] })).done, true)
      await file(doc)
      equal('marks in the table', [...doc.text.matchAll(/<w:(?:ins|del) [^>]*w:author="([^"]*)"/g)].map(([, author]) => author).sort(), ['Reviewer One', 'Reviewer One', 'Reviewer Two'])
    })
    await rule('Word: a new page of a long document knows a change near the end, also while it still loads', async () => {
      const doc = await word('long', parts => {
        const lines = Array.from({ length: 500 }, (_, i) => `<w:p><w:r><w:t>Line ${i}.</w:t></w:r></w:p>`).join('')
        parts['word/document.xml'] = parts['word/document.xml'].replace('<w:body>', '<w:body>' + lines)
      })
      const { changes } = await write(doc, 'apply_ops', replace('Last paragraph', 'Final part'))
      await send('Page.navigate', { url: 'http://127.0.0.1:' + server.address().port })
      for (let tries = 0; ; tries++) {
        try { await review(doc, 'show', { changes }); break }
        catch (error) { if (tries === 200) throw error }
        await wait(20)
      }
      equal('list', await listed(doc), ['Last paragraph>Final part'])
      equal('Discard', (await review(doc, 'discard', { changes })).done, true)
      equal('text', /Last paragraph/.test((await file(doc))['word/document.xml']), true)
    })
    await rule('Word: a selected change and a typed text in it send a message, and the text counts as a part of the change', async () => {
      const doc = await word('typing')
      const before = await file(doc)
      const { changes: [change] } = await write(doc, 'insert_content', { html: '<p>New text.</p>', afterBlockIndex: 0 })
      await look('got.length = 0', false)
      await review(doc, 'reveal', change)
      await expect('message', [{ type: 'dsh:review-focus', id: change.id }], 'got', false)
      await look("document.querySelector('.ProseMirror').focus(); getSelection().modify('move', 'left', 'character'); getSelection().modify('move', 'right', 'word')")
      await send('Input.insertText', { text: 'er' })
      await expect('message of the text', true, "got.some(({ type }) => type === 'dsh:review-changed')", false)
      equal('list', await listed(doc), ['>Newer text.>edited'])
      equal('old text', (await review(doc, 'discard', { changes: [change] })).done, false)
      equal('Discard', (await review(doc, 'discard', { changes: [{ ...change, new: 'Newer text.' }] })).done, true)
      equal('file', await file(doc), before)
    })
    await rule('Word: with the host part, the original stays the same until the last decision, also with a quick edit and a new page', async () => {
      const doc = await word('host')
      const original = await readFile(doc.file)
      const same = async what => equal(what + ': original', original.equals(await readFile(doc.file)), true)
      const ask = (action, input = {}) => store.alone(doc, () => store.reviews[action](doc, input))
      const agent = input => store.edit(doc, async change => {
        const document = (await store.target(doc)).id
        await runtime.call('read_document', { document })
        return change(() => runtime.call('run_docx_tool', { tool: 'apply_ops', input, document, track: true, author: 'DSH (AI)' }), ['findReplace'])
      })
      equal('first change', (await agent(replace('bold words', 'strong terms'))).review, { open: 1, batch: false })
      equal('second change', (await agent(replace('Text of', 'Words of'))).review, { open: 2, batch: false })
      // The quick edit of the panel: the page has the selection and applies the text itself.
      await look(`picked = null; addEventListener('message', ({ data }) => { if (data?.type === 'dsh:selection-result') picked = data.selection })`, false)
      await look(`{ const p = [...document.querySelectorAll('.ProseMirror p')].find(p => p.textContent.startsWith('Last')); document.querySelector('.ProseMirror').focus(); getSelection().selectAllChildren(p) }`)
      await wait(300)
      const post = data => look(`document.querySelector('iframe').contentWindow.postMessage(${JSON.stringify(data)}, '*')`, false)
      await post({ type: 'dsh:selection-request', requestId: 'one' })
      await expect('selection', ['Last paragraph.'], 'picked?.rewrite?.lines', false)
      const key = await look('picked.rewrite.key', false)
      equal('quick edit', await store.rewrite(doc, key), { waits: true })
      await post({ type: 'dsh:polish', key, lines: ['Final part.'] })
      await wait(500)
      equal('quick edit', (await store.rewritten(doc, { key })).review, { open: 3, batch: false })
      await same('three changes')
      const list = async () => (await ask('review')).changes.map(({ state, old, new: now }) => [state, old, now].join())
      const all = await list()
      await send('Page.navigate', { url: 'http://127.0.0.1:' + server.address().port })
      await wait(1000)
      for (let tries = 0; tries < 200 && !(await store.target(doc).catch(() => null)); tries++) await wait(100)
      equal('list of a new page', await list(), all)
      const decide = async (decision, i) => ask('decide', { decision, changes: [(await ask('review')).changes[i]] })
      equal('Discard', (await decide('discard', 0)).open, 2)
      equal('Keep', (await decide('keep', 1)).open, 1)
      await same('two decisions')
      equal('last decision', !!(await decide('keep', 2)).saved, true)
      const before = (await texts(original))['word/document.xml'], now = (await texts(await readFile(doc.file)))['word/document.xml']
      const has = (text, ...parts) => parts.map(part => part.test(text))
      equal('texts', has(now, /<w:b\/><\/w:rPr><w:t[^>]*>bold words/, /Words of/, /Final part\./, /Text of|Last paragraph|DSH \(AI\)/), [true, true, true, false])
      equal('marks of other persons', (now.match(/w:author="Reviewer[^"]*"/g) ?? []).length, (before.match(/w:author="Reviewer[^"]*"/g) ?? []).length)
      equal('older version', original.equals(await store.history.read(doc, (await store.history.list(doc))[0].id)), true)
    })
    for (const [app, open, call, typed] of [
      ['Excel', excel, ['set_cell', { address: 'C2', value: 77 }], doc => edit(doc, [set('B3', 4321)])],
      ['Word', word, ['apply_ops', replace('bold words', 'strong terms')], async doc => {
        await runtime.call('read_document', { document: (await store.target(doc)).id })
        await tool(doc, 'apply_ops', replace('Last', '4321'))
      }]
    ]) await rule(app + ': a quit directly after an edit of the user keeps this edit in the draft', async () => {
      const doc = await open('quit')
      equal('answer', (await agent(doc, call)).review, { open: 1, batch: false })
      const kept = async () => /4321/.test(Object.values(await texts(await store.reviews.draft(doc, await store.reviews.load(doc)))).join())
      await typed(doc)
      // The page tells of an edit some milliseconds later.
      for (let tries = 0; tries < 50 && !(await store.target(doc)).dirty; tries++) await wait(20)
      equal('before', await kept(), false)
      await store.close()
      equal('after', await kept(), true)
    })
  } finally {
    if (window.connected) window.disconnect()
    const child = runtime.child
    runtime.stop()
    await Promise.all([window, child].map(process => process && process.exitCode === null && process.signalCode === null && once(process, 'exit')))
    server.close()
    await rm(root, { recursive: true, force: true, maxRetries: 5 })
  }
  const failed = results.filter(ok => !ok).length
  console.log(say(language, 'review.checked', { count: results.length, failed }))
  process.exitCode = failed ? 1 : 0
}

function equal(what, now, right) {
  if (!isDeepStrictEqual(now, right)) throw Error(`${what}: ${JSON.stringify(now)}, and not ${JSON.stringify(right)}`)
}

// The cells that are not the same in both files.
function differ(a, b) {
  return Object.keys({ ...a, ...b }).filter(name => !isDeepStrictEqual(a[name], b[name])).map(name => [name, a[name], b[name]])
}

async function unzip(data) {
  const { unzipSync } = await import('fflate')
  return unzipSync(new Uint8Array(data))
}

// The parts of a Word file as text. The made-up file has no part that is not text.
async function texts(data) {
  return Object.fromEntries(Object.entries(await unzip(data)).map(([name, part]) => [name, new TextDecoder().decode(part)]))
}

async function zip(parts) {
  const { strToU8, zipSync } = await import('fflate')
  return zipSync(Object.fromEntries(Object.entries(parts).map(([name, text]) => [name, strToU8(text)])))
}

// The cells of a saved workbook, with the format in full, because the numbers of the formats change with a save.
async function cells(data) {
  const { DOMParser } = await import('@xmldom/xmldom')
  const zip = await unzip(data)
  const all = (node, tag) => Array.from(node.getElementsByTagName(tag))
  const part = name => new DOMParser().parseFromString(new TextDecoder().decode(zip[name] ?? new TextEncoder().encode('<none/>')), 'text/xml')
  const styles = part('xl/styles.xml')
  const texts = all(part('xl/sharedStrings.xml'), 'si').map(text => text.textContent)
  const child = (tag, i) => String(Array.from(all(styles, tag)[0].childNodes).filter(node => node.nodeType === 1)[i])
  const formats = all(all(styles, 'cellXfs')[0], 'xf').map(xf => {
    const [number, fill, border] = ['numFmtId', 'fillId', 'borderId'].map(name => Number(xf.getAttribute(name)))
    return [all(styles, 'numFmt').find(node => Number(node.getAttribute('numFmtId')) === number)?.getAttribute('formatCode') ?? number, child('fills', fill), child('borders', border)]
  })
  return Object.fromEntries(all(part('xl/worksheets/sheet1.xml'), 'c').flatMap(cell => {
    const name = cell.getAttribute('r'), type = cell.getAttribute('t') || 'n', value = all(cell, 'v')[0]?.textContent
    const formula = all(cell, 'f')[0], text = type === 's' ? texts[value] : value ?? all(cell, 'is')[0]?.textContent ?? ''
    if (!formula && text === '' && !Number(cell.getAttribute('s'))) return []
    // A cell of the shared formula can have no text of its own: it is B*C of its row.
    return [[name, { type, text, format: formats[Number(cell.getAttribute('s'))], ...(formula && { formula: formula.textContent || name.replace(/D(\d+)/, 'B$1*C$1') }) }]]
  }))
}

// Excel: a date, a currency, rich text, and a shared formula. Word: a format in a paragraph, and a tracked change of another person.
async function makeFiles(folder) {
  const { strToU8, zipSync } = await import('fflate')
  const base = 'http://schemas.openxmlformats.org/'
  const links = base + 'officeDocument/2006/relationships'
  const xml = text => strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + text)
  const rels = list => xml(`<Relationships xmlns="${base}package/2006/relationships">` +
    list.map(([type, target], i) => `<Relationship Id="r${i + 1}" Type="${links}/${type}" Target="${target}"/>`).join('') + '</Relationships>')
  const types = list => xml(`<Types xmlns="${base}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    list.map(([part, type]) => `<Override PartName="/${part}" ContentType="application/vnd.openxmlformats-officedocument.${type}+xml"/>`).join('') + '</Types>')

  const s = `xmlns="${base}spreadsheetml/2006/main"`
  const row = n => `<row r="${n}"><c r="A${n}" s="1"><v>${45290 + n}</v></c><c r="B${n}" s="2"><v>${1000.5 * n}</v></c><c r="C${n}"><v>${n}</v></c>` +
    `<c r="D${n}" s="2"><f t="shared"${n === 1 ? ' ref="D1:D5"' : ''} si="0">${n === 1 ? 'B1*C1' : ''}</f><v>${1000.5 * n * n}</v></c></row>`
  await writeFile(join(folder, 'review.xlsx'), zipSync({
    '[Content_Types].xml': types([['xl/workbook.xml', 'spreadsheetml.sheet.main'], ['xl/worksheets/sheet1.xml', 'spreadsheetml.worksheet'], ['xl/styles.xml', 'spreadsheetml.styles']]),
    '_rels/.rels': rels([['officeDocument', 'xl/workbook.xml']]),
    'xl/_rels/workbook.xml.rels': rels([['worksheet', 'worksheets/sheet1.xml'], ['styles', 'styles.xml']]),
    'xl/workbook.xml': xml(`<workbook ${s} xmlns:r="${links}"><sheets><sheet name="Data" sheetId="1" r:id="r1"/></sheets></workbook>`),
    'xl/styles.xml': xml(`<styleSheet ${s}><numFmts count="2"><numFmt numFmtId="170" formatCode="yyyy\\-mm\\-dd"/><numFmt numFmtId="171" formatCode="&quot;$&quot;#,##0.00"/></numFmts>` +
      '<fonts count="1"><font><sz val="11"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
      '<borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf numFmtId="170" applyNumberFormat="1"/><xf numFmtId="171" applyNumberFormat="1"/></cellXfs></styleSheet>'),
    'xl/worksheets/sheet1.xml': xml(`<worksheet ${s}><sheetData>${[1, 2, 3, 4, 5].map(row).join('')}<row r="7"><c r="A7" t="inlineStr"><is>` +
      '<r><t xml:space="preserve">Plain </t></r><r><rPr><b/><color rgb="FFFF0000"/></rPr><t>bold red</t></r></is></c></row></sheetData></worksheet>')
  }))

  const run = (text, format = '') => `<w:r>${format && `<w:rPr>${format}</w:rPr>`}<w:t xml:space="preserve">${text}</w:t></w:r>`
  const w = `xmlns:w="${base}wordprocessingml/2006/main"`
  const other = 'w:author="Reviewer One" w:date="2026-01-05T10:00:00Z"'
  await writeFile(join(folder, 'review.docx'), zipSync({
    '[Content_Types].xml': types([['word/document.xml', 'wordprocessingml.document.main'], ['word/settings.xml', 'wordprocessingml.settings'], ['word/styles.xml', 'wordprocessingml.styles']]),
    '_rels/.rels': rels([['officeDocument', 'word/document.xml']]),
    'word/_rels/document.xml.rels': rels([['settings', 'settings.xml'], ['styles', 'styles.xml']]),
    'word/settings.xml': xml(`<w:settings ${w}/>`),
    'word/styles.xml': xml(`<w:styles ${w}><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`),
    'word/document.xml': xml(`<w:document ${w} xmlns:r="${links}" xmlns:wp="${base}drawingml/2006/wordprocessingDrawing"><w:body><w:p>${run('First paragraph with ')}${run('bold words', '<w:b/>')}${run('.')}</w:p>` +
      `<w:p>${run('Text of ')}<w:ins w:id="1" ${other}>${run('another ')}</w:ins><w:del w:id="2" ${other}><w:r><w:delText xml:space="preserve">one </w:delText></w:r></w:del>${run('person.')}</w:p>` +
      `<w:p>${run('Last paragraph.')}</w:p><w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr></w:body></w:document>`)
  }))
}
