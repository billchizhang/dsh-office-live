import test from 'node:test'
import assert from 'node:assert/strict'
import { opened, panel } from './panel.js'

const chinese = /[\u3000-\u303f\u3400-\u9fff\uff00-\uffef]/
const time = Date.UTC(2026, 0, 2, 3, 4, 5)
const edit = { type: 'genoffice:ai-edit', send: true, instruction: 'shorten', selection: { isRange: true, startBlockIndex: 0, endBlockIndex: 0, text: 'text', rewrite: { key: 'k', lines: ['text'] } } }
const cells = { ...edit, selection: { sheet: 'S', range: 'A1:B2' } }

// The answers of the host part. `state` is the answer to `status`.
const host = (file, more = {}) => (action, body, options) => ({
  open: opened(file),
  files: { path: '', rows: [{ name: 'folder', folder: true, path: 'folder' }, { name: 'a.docx', path: 'a.docx' }] },
  status: { dirty: true },
  history: { versions: [{ id: 'v', time, size: 2048, label: options.headers['X-Office-Language'] === 'zh' ? '写入前' : 'Before a save' }] },
  templates: { rows: [{ name: 'letter.docx' }] },
  inspectTemplate: { name: 'letter.docx', kind: 'docx', fields: ['name'], version: '1' },
  save: { saved: 1 }, copy: { copy: 'a-copy-1.docx' },
  polish: { lines: ['new'] }, quick: { changed: 2, skipped: 1 },
  ...more
})[action]

// Goes through the views of the panel and gives all texts on the way.
async function tour(language) {
  const texts = []
  const confirm = text => { texts.push(text); return false }
  const open = async options => {
    const it = await panel({ language, confirm, ...options })
    const look = () => texts.push(...it.texts())
    look()
    return { it, async press(...keys) { for (const key of keys) { await it.click(it.locale.bind('dsh-office-live')(key)); look() } } }
  }
  const { it, press } = await open({ answer: host('a.docx') })
  await press('templates.new', 'templates.use', 'templates.back')
  texts.push(...it.tab.guide.flatMap(entry => [entry.title(), entry.description()]))
  it.stop()
  for (const more of [{ files: { path: 'folder', rows: [] }, templates: { rows: [] } }, { files: { path: '', rows: [] }, inspectTemplate: { name: 'letter.docx', kind: 'docx', fields: [] } }]) {
    const { it, press } = await open({ answer: host('a.docx', more) })
    await press('templates.new', ...(more.templates ? [] : ['templates.use']))
    it.stop()
  }
  const file = await open({ file: 'a.docx', answer: host('a.docx', { status: { conflict: true, dirty: true, external: 'x' } }) })
  await file.it.tick()
  await file.press('history.title', 'history.restore', 'conflict.keep', 'conflict.load', 'conflict.copy')
  await file.it.message({ type: 'genoffice:disconnected' })
  texts.push(...file.it.texts())
  assert.throws(() => file.it.close(), error => {
    texts.push(error.message)
    return error.message === file.it.locale.bind('dsh-office-live')('close.cancelled')
  })
  file.it.stop()
  return texts
}

test('In English, no view of the panel has a Chinese text, and in Chinese each view has some', async () => {
  const english = await tour('en')
  assert.ok(english.length > 60)
  assert.deepEqual(english.filter(text => chinese.test(text)), [])
  assert.deepEqual(english.filter(text => /^\w+\.\w+(\.\w+)?$/.test(text) && !/\.docx$/.test(text)), [], 'no key is on the screen')
  assert.deepEqual(await tour('fr'), english, 'a language with no block is English, also for the dates')
  const own = await tour('zh')
  assert.equal(own.length, english.length)
  assert.ok(own.filter(text => chinese.test(text)).length > 40)
})

test('Each request has the active language, also the upload of a template', async () => {
  for (const language of ['en', 'zh', 'fr']) {
    const it = await panel({ language, answer: host('a.docx') })
    await it.click(it.locale.bind('dsh-office-live')('templates.new'))
    await it.find('input').find(node => node.props.type === 'file').props.onChange({ target: { files: [{ name: 'b.docx', size: 5 }] } })
    await it.settle()
    assert.ok(it.calls.some(({ action }) => action === 'import'))
    assert.deepEqual([...new Set(it.calls.map(({ headers }) => headers['X-Office-Language']))], [language])
    it.stop()
  }
})

test('A change of the language changes the open panel at once and does not touch the editor', async () => {
  const it = await panel({ file: 'a.docx', language: 'zh', answer: host('a.docx') })
  await it.tick()
  await it.click('历史版本')
  await it.message({ type: 'genoffice:disconnected' })
  await it.message({ ...edit, selection: { ...edit.selection, rewriteError: 'selection.large' } })
  const before = it.texts()
  for (const text of ['未保存', '编辑器连接已断开，请重新连接。', '请分段选择，每次最多 4000 字、40 段。', '写入前 · 2 KB']) assert.ok(before.includes(text), text)
  const [frame] = it.find('iframe')
  it.locale.set('en')
  await it.settle()
  const after = it.texts()
  assert.deepEqual(after.filter(text => chinese.test(text)), [])
  for (const text of ['Not saved', 'The connection to the editor was lost. Connect again.', 'Before a save · 2 KB']) assert.ok(after.includes(text), text)
  assert.equal(it.find('iframe')[0].props.src, frame.props.src)
  assert.equal(it.calls.filter(({ action }) => action === 'open').length, 1, 'the file is not opened again')
  assert.equal(it.calls.filter(({ action }) => action === 'save').length, 0)
  it.stop()
  assert.equal(it.locale.names.size, 0, 'the texts are gone with the plugin')
})

test('A key from the editor is a sentence in the panel', async () => {
  for (const [language, large, failed] of [['en', /^Select a smaller part\./, /cannot be applied/], ['zh', /^请分段选择/, /无法应用修订/]]) {
    const it = await panel({ file: 'a.docx', language, answer: host('a.docx') })
    await it.message({ ...edit, selection: { ...edit.selection, rewriteError: 'selection.large' } })
    assert.ok(it.texts().some(text => large.test(text)))
    await it.message(edit)
    await it.message({ type: 'dsh:polished', key: 'k', error: 'selection.failed' })
    assert.ok(it.texts().some(text => failed.test(text)))
    assert.ok(!it.calls.some(({ action }) => action === 'save'))
    it.stop()
  }
})

test('The result of a quick edit is right for one and for many', async () => {
  for (const [language, result, text] of [
    ['en', { changed: 1, skipped: 0 }, 'Changed 1 cell and saved the file.'],
    ['en', { changed: 2, skipped: 1 }, 'Changed 2 cells and saved the file, 1 item was skipped.'],
    ['en', { changed: 1, skipped: 3 }, 'Changed 1 cell and saved the file, 3 items were skipped.'],
    ['zh', { changed: 1, skipped: 2 }, '已修改 1 个单元格并保存，跳过 2 项。'],
    ['zh', { changed: 0, skipped: 2 }, '选区文字无需修改。']
  ]) {
    const it = await panel({ file: 'a.xlsx', language, answer: host('a.xlsx', { quick: result }) })
    await it.message(cells)
    assert.ok(it.texts().includes(text), text)
    it.stop()
  }
})

test('A request for the conversation is in the language of the panel, and the content stays as it is', async () => {
  const selection = { sheet: '预算 {range}', range: 'A1:B2', text: '{file} $& 原文' }
  for (const [language, text] of [
    ['en', 'explain\nUse the Office tools to change "表格.xlsx" in the right sidebar directly. Worksheet 预算 {range}, range A1:B2.\nText of the selection: "{file} $& 原文"'],
    ['zh', 'explain\n请用 Office 工具直接修改右栏中的「表格.xlsx」。工作表 预算 {range}，区域 A1:B2。\n选区原文 "{file} $& 原文"']
  ]) {
    const it = await panel({ file: '表格.xlsx', language, answer: host('表格.xlsx') })
    await it.message({ ...edit, instruction: 'explain', selection })
    assert.deepEqual(it.input.sent, [text])
    it.stop()
  }
})

test('A message from another page is ignored', async () => {
  const it = await panel({ file: 'a.docx', answer: host('a.docx') })
  await it.message({ type: 'genoffice:disconnected' }, 'http://127.0.0.1:9')
  await it.message(edit, 'http://127.0.0.1:9')
  assert.ok(!it.texts().some(text => /connection/.test(text)))
  assert.ok(!it.calls.some(({ action }) => action === 'polish'))
  it.stop()
})
