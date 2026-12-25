import test from 'node:test'
import assert from 'node:assert/strict'
import { opened, panel } from './panel.js'

const files = ['a.docx', 'a.xlsx', 'a.pptx']
const open = { state: 'open', open: 2, version: 3 }
const none = { state: 'none', open: 0, version: 0 }
const decided = { state: 'decided', open: 0, version: 4 }
const versions = [{ id: 'v', time: Date.UTC(2026, 0, 2, 3, 4, 5), size: 2048, label: 'Before a save' }]

const line = (id, more) => ({ id, call: 1, state: 'open', seen: 'seen-' + id, ...more })
const excel = [
  line('1.0', { sheet: 'Sheet1', cell: 'C2', old: { text: '$6,500', value: '6500' }, new: { text: '$7', value: '7' } }),
  line('1.1', { sheet: 'Sheet1', cell: 'C3', old: { text: '1', formula: '=A1' }, new: { text: '0', formula: '=SUM(A1:B1)' } }),
  line('1.2', { sheet: 'Second sheet', cell: 'C4', old: { text: '' }, new: { text: 'new' } })
]
const slide = (place, more) => ({ id: 255 + place, place, index: place - 1, state: 'changed', elements: [], gone: [], notes: false, slide: false, ...more })
const slideLine = (id, slides, more) => line(id, { call: Number.parseInt(id), batch: true, slides, order: false, shared: [], other: [], ...more })
const deck = [slideLine('1.0', [slide(2, { elements: ['e_a', 'e_b'] }), slide(5, { elements: ['e_c'] })]), slideLine('2.0', [slide(3, { elements: ['e_d'] })])]
const word = [line('1.0', { block: 0, old: 'First', new: 'Changed' }), line('1.1', { block: 4, old: '', new: 'Added' })]

// The panel with a file that is open. `answers` are the answers of the host part, as values or functions, and `it.asked` has the
// questions to the user. `lines` are the changes of the review.
async function show(file, review, { language, yes = true, status, lines = [], ...answers } = {}) {
  const asked = []
  const all = { open: { ...opened(file), review }, status: { dirty: false, conflict: false, review, ...status },
    review: { ...review, changes: lines, edited: false }, reveal: { shown: true },
    history: { versions }, save: { held: true }, sync: { held: true }, copy: { copy: 'a-copy.docx' }, ...answers }
  const it = await panel({
    file, language, confirm: text => { asked.push(text); return yes },
    answer: (action, body) => typeof all[action] === 'function' ? all[action](body) : all[action]
  })
  const sees = text => it.texts().some(x => text.test ? text.test(x) : x.includes(text))
  const items = () => it.find('li')
  const selected = () => items().findIndex(node => node.props['aria-current'])
  return Object.assign(it, { asked, sees, items, selected, answers: all, sent: action => it.calls.filter(call => call.action === action) })
}

test('With an open review, the panel says that the original has no change, and how many changes are open', async () => {
  for (const file of files) for (const [language, head, many, one, waits] of [
    ['en', 'Review open. Original file: no change', '2 open changes', '1 open change', 'In review'],
    ['zh', '审阅中。原文件未更改', '2 处修改待处理', '1 处修改待处理', '等待审阅']
  ]) {
    const it = await show(file, open, { language })
    assert.ok(it.sees(head) && it.sees(many), 'at once, before the first status')
    await it.tick()
    assert.ok(it.sees(head) && it.sees(many) && it.sees(waits))
    it.stop()
    const single = await show(file, { ...open, open: 1 }, { language })
    assert.ok(single.sees(one) && !single.sees('open changes'))
    single.stop()
    const without = await show(file, none, { language })
    await without.tick()
    assert.ok(!without.sees(head) && !without.sees(waits))
    without.stop()
  }
})

test('A save in a review says that the file waits, and never that it is saved', async () => {
  for (const file of files) for (const [language, button, text, saved, waits] of [
    ['en', 'Save', 'The original file waits for the review', /^Saved$/, 'In review'],
    ['zh', '保存', '原文件将在审阅完成后更新', /^已保存$/, '等待审阅']
  ]) {
    const it = await show(file, open, { language })
    await it.tick()
    await it.message({ type: 'genoffice:saved' })
    assert.equal(it.sent('sync').length, 1)
    assert.ok(!it.sees(text), 'the automatic save shows no message')
    await it.click(button)
    assert.ok(it.sees(text) && !it.sees(saved))
    assert.ok(it.sees(waits), 'the review is still there, before the next status')
    it.stop()
  }
})

test('A save after the review shows that the file is saved', async () => {
  const it = await show('a.xlsx', decided, { save: { saved: 1 } })
  assert.ok(it.sees('The original file is not saved yet'))
  await it.click('Save')
  assert.ok(it.sees(/^Saved$/) && !it.sees('The original file is not saved yet'))
  it.stop()
})

test('Before a copy, the panel says that the copy has the open changes', async () => {
  for (const file of files) for (const yes of [true, false]) {
    const it = await show(file, open, { yes, status: { conflict: true, external: 'x' } })
    await it.tick()
    await it.click('Save a copy')
    assert.match(it.asked[0], /The copy also has the 2 changes that you have not decided/)
    assert.equal(it.sent('copy').length, yes ? 1 : 0)
    it.stop()
  }
  const it = await show('a.docx', none, { status: { conflict: true, dirty: true, external: 'x' } })
  await it.tick()
  await it.click('Save a copy')
  assert.deepEqual([it.asked, it.sent('copy').length], [[], 1])
  it.stop()
})

test('An outside change in a review: the user can keep the version only after the last decision', async () => {
  for (const file of files) {
    const status = { conflict: true, dirty: true, external: 'x' }
    const it = await show(file, open, { status })
    await it.tick()
    assert.ok(!it.sees('Original file: no change') && it.sees('2 open changes'))
    assert.ok(!it.sees('Keep my version') && it.sees('Finish the review first'))
    it.stop()
    const after = await show(file, decided, { status })
    await after.tick()
    assert.ok(after.sees('Keep my version') && !after.sees('Press Save'))
    after.stop()
  }
})

test('An older version and the version of the disk end the review only after a question', async () => {
  for (const file of files) for (const yes of [true, false]) {
    const it = await show(file, open, { yes, status: { conflict: true, external: 'x' }, reload: { reopen: true } })
    await it.tick()
    await it.click('Load the version on the disk')
    assert.match(it.asked[0], /The review ends/)
    assert.deepEqual(it.sent('reload').map(call => [call.expected, call.endReview]), yes ? [['x', true]] : [])
    it.stop()
    const other = await show(file, open, { yes, restore: { reopen: true } })
    await other.tick()
    await other.click('Versions')
    await other.click('Restore')
    assert.match(other.asked[0], /The review ends/)
    assert.deepEqual(other.sent('restore').map(call => [call.version, call.endReview]), yes ? [['v', true]] : [])
    other.stop()
  }
  const it = await show('a.docx', none, { restore: { reopen: true } })
  await it.tick()
  await it.click('Versions')
  await it.click('Restore')
  assert.doesNotMatch(it.asked[0], /review/i)
  assert.equal(it.sent('restore')[0].endReview, undefined)
  it.stop()
})

test('The panel loads an outside change by itself only when there is no review', async () => {
  for (const file of files) for (const [review, count] of [[none, 1], [open, 0], [decided, 0]]) {
    const it = await show(file, review, { status: { conflict: true, external: 'x' }, refresh: { skipped: true } })
    await it.tick()
    assert.equal(it.sent('refresh').length, count, review.state)
    if (!count) assert.ok(it.sees('changed outside'))
    it.stop()
  }
})

test('At a close, the panel says that the review stays, and the user can cancel', async () => {
  for (const file of files) for (const review of [open, decided]) for (const dirty of [false, true]) {
    const it = await show(file, review, { status: { dirty } })
    await it.tick()
    it.close()
    assert.match(it.asked[0], /The review stays, and the original file has not changed/)
    assert.equal(/latest edits/.test(it.asked[0]), dirty)
    it.stop()
    const other = await show(file, review, { yes: false })
    assert.throws(() => other.close(), /stays open/)
    other.stop()
  }
  const it = await show('a.docx', none)
  await it.tick()
  it.close()
  assert.deepEqual(it.asked, [])
  it.stop()
})

test('A quick edit that waits for the review does not say that the file is saved', async () => {
  const cells = { type: 'genoffice:ai-edit', send: true, instruction: 'shorten', selection: { sheet: 'S', range: 'A1:B2' } }
  for (const [language, result, text] of [
    ['en', { changed: 1, skipped: 0 }, 'Changed 1 cell. The original file waits for the review.'],
    ['en', { changed: 2, skipped: 1 }, 'Changed 2 cells, 1 item was skipped. The original file waits for the review.'],
    ['zh', { changed: 2, skipped: 1 }, '已修改 2 个单元格，跳过 1 项。原文件将在审阅完成后更新。'],
    ['en', { changed: 1, skipped: 0 }, 'Changed 1 text box. The original file waits for the review.'],
    ['en', { changed: 2, skipped: 1 }, 'Changed 2 text boxes, 1 item was skipped. The original file waits for the review.'],
    ['zh', { changed: 2, skipped: 1 }, '已修改 2 个文本框，跳过 1 项。原文件将在审阅完成后更新。']
  ]) {
    const boxes = /text box|文本框/.test(text)
    const it = await show(boxes ? 'a.pptx' : 'a.xlsx', open, { language, quick: { ...result, held: true } })
    await it.message(boxes ? { ...cells, selection: { slide: 0, elements: [{ id: 'e_2' }] } } : cells)
    assert.ok(it.sees(text), it.texts().join('\n'))
    it.stop()
  }
})

test('A rewrite in Word that meets a new review does not say that the file is saved', async () => {
  const it = await show('a.docx', none, { polish: { lines: ['new'] } })
  await it.message({ type: 'genoffice:ai-edit', send: true, instruction: 'shorten',
    selection: { isRange: true, startBlockIndex: 0, endBlockIndex: 0, text: 'text', rewrite: { key: 'k', lines: ['text'] } } })
  await it.message({ type: 'dsh:polished', key: 'k' })
  assert.equal(it.sent('save').length, 1)
  assert.ok(it.sees('The original file waits for the review') && !it.sees('rewritten and saved'))
  it.stop()
})

test('Each change of Word says what it is: a move, a format, a picture, an empty row, and text of the user', async () => {
  const lines = [
    line('1.0', { block: 3, from: 0, moved: true, old: 'Same text', new: 'Same text' }), line('1.1', { block: 4, old: 'Bold now', new: 'Bold now' }),
    line('1.2', { block: 5, old: '\ufffc', new: 'Text \ufffc' }), line('1.3', { block: 6, old: '', new: '\n\n' }),
    line('1.4', { block: 7, from: 1, moved: true, old: 'Moved', new: 'Moved and mine', edited: true }), line('1.5', { block: 8, old: 'Before', new: 'After' })
  ]
  for (const [language, texts] of [
    ['en', ['Content block 4, moved from 1|Now|Same text', 'Content block 5|Format|Bold now', 'Content block 6|Was|[picture or object]|Now|Text [picture or object]',
      'Content block 7|Was|empty|Now|empty paragraph or row', 'Content block 8, moved from 2|Was|Moved|Now|Moved and mine|Has text that you typed',
      'Content block 9|Was|Before|Now|After']],
    ['zh', ['第 4 个内容块，原为第 1 个|新|Same text', '第 5 个内容块|格式|Bold now', '第 6 个内容块|原|[图片或对象]|新|Text [图片或对象]',
      '第 7 个内容块|原|空|新|空段落或空行', '第 8 个内容块，原为第 2 个|原|Moved|新|Moved and mine|含有你输入的内容', '第 9 个内容块|原|Before|新|After']]
  ]) {
    const it = await list('a.docx', { language, lines })
    const words = node => typeof node === 'string' ? [node] : node.type === 'button' ? [] : node.children.flatMap(words)
    assert.deepEqual(it.items().map(node => words(node).filter(Boolean).join('|')), texts)
    it.stop()
  }
})

test('The cursor in a change of Word selects its line', async () => {
  const it = await list('a.docx')
  await it.message({ type: 'dsh:review-focus', id: '1.1' })
  assert.equal(it.selected(), 1)
  it.stop()
})

test('Before a Discard of a change with text of the user, the panel asks, and "no" changes nothing', async () => {
  for (const [language, one, more] of [['en', 'What you typed in 1 change', 'What you typed in 2 changes'], ['zh', '1 处修改中输入的内容', '2 处修改中输入的内容']]) {
    for (const [texts, text] of [[1, one], [2, more]]) for (const yes of [true, false]) {
      const open = { state: 'open', open: 2, version: 3 }
      const it = await list('a.docx', { language, yes, decide: body => body.confirmed ? { ...open, open: 1, version: 4 } : { ...open, confirm: { texts } } })
      await press(it, 0, { en: 'Discard', zh: '放弃' }[language])
      assert.equal(it.asked.length, 1)
      assert.ok(it.asked[0].includes(text) && /Versions|历史版本/.test(it.asked[0]), it.asked[0])
      assert.deepEqual(it.sent('decide').map(call => call.confirmed), yes ? [undefined, { texts }] : [undefined])
      it.stop()
    }
  }
})

test('A rewrite in Word goes through the review, and the panel tells the host if the page applied it', async () => {
  const ask = { type: 'genoffice:ai-edit', send: true, instruction: 'shorten',
    selection: { isRange: true, startBlockIndex: 0, endBlockIndex: 0, text: 'text', rewrite: { key: 'k', lines: ['text'] } } }
  for (const [error, text] of [[undefined, 'The original file waits for the review'], ['selection.changed', 'changed in the meantime']]) {
    const it = await show('a.docx', none, { polish: { lines: ['new'], waits: true }, rewritten: { review: { open: 1, batch: false } } })
    await it.message(ask)
    assert.equal(it.sent('polish')[0].key, 'k')
    assert.ok(it.posts.some(data => data.type === 'dsh:polish' && data.key === 'k'))
    await it.message({ type: 'dsh:polished', key: 'k', error })
    assert.deepEqual(it.sent('rewritten').map(({ key, error }) => [key, error]), [['k', error && true]])
    assert.equal(it.sent('save').length, 0)
    assert.ok(it.sees(text), it.texts().join('\n'))
    it.stop()
  }
  const it = await show('a.docx', none, { polish: { lines: ['new'], waits: true } })
  it.answers.rewritten = () => { throw Error('The change was not taken over.') }
  await it.message(ask)
  await it.message({ type: 'dsh:polished', key: 'k' })
  assert.ok(it.sees('The change was not taken over.') && !it.sees('The original file waits for the review'))
  it.stop()
})

// The list with the decisions (T019).

// The panel with a list of open changes that is there.
async function list(file = 'a.xlsx', { lines = { docx: word, xlsx: excel, pptx: deck }[file.split('.').pop()], ...more } = {}) {
  const it = await show(file, { state: 'open', open: lines.filter(x => x.state === 'open').length, version: 3 }, { lines, ...more })
  await it.tick()
  return it
}
const press = async (it, i, text) => {
  const find = nodes => nodes.flatMap(node => typeof node === 'string' ? [] : [node, ...find(node.children)])
  find([it.items()[i]]).find(node => node.type === 'button' && it.shown(node).includes(text)).props.onClick()
  await it.settle()
}

test('The list has one line for each change, with formulas as formulas, and says each state in words', async () => {
  for (const [language, title, texts, states] of [
    ['en', '3 agent changes', ['Was', 'Now', 'empty', 'Keep all', 'Discard all'], ['Kept', 'Discarded', 'Changed by you']],
    ['zh', 'AI 修改了 3 处', ['原', '新', '空', '全部保留', '全部放弃'], ['已保留', '已放弃', '你已修改']]
  ]) {
    const it = await list('a.xlsx', { language })
    assert.ok(it.sees(title))
    for (const text of texts) assert.ok(it.sees(text), text)
    const lines = it.items().map(it.shown)
    for (const [i, parts] of [['C2', 'Sheet1', '$6,500', '$7'], ['C3', '=A1', '=SUM(A1:B1)'], ['C4', 'Second sheet', 'new']].entries()) {
      for (const part of parts) assert.ok(lines[i].includes(part), lines[i])
    }
    it.stop()
    const other = await list('a.xlsx', { language, lines: [...excel, ...['kept', 'discarded', 'edited'].map((state, i) => ({ ...excel[0], id: 'x' + i, state }))] })
    const own = other.items().map(other.shown)
    for (const [i, state] of states.entries()) {
      assert.ok(own[i + 3].includes(state), own[i + 3])
      assert.equal(own.slice(0, 3).some(text => text.includes(state)), false)
    }
    assert.equal(other.items().slice(3).some(item => JSON.stringify(item.children).includes('"button"')), false, 'no button after the decision')
    other.stop()
  }
})

test('The list of a Word file has the place, the deleted, and the inserted text', async () => {
  const it = await list('a.docx')
  const lines = it.items().map(it.shown)
  for (const [i, parts] of [['Content block 1', 'First', 'Changed'], ['Content block 5', 'empty', 'Added']].entries()) {
    for (const part of parts) assert.ok(lines[i].includes(part), lines[i])
  }
  it.stop()
})

test('A decision goes to the host with what the user sees, from the buttons and from the keys', async () => {
  for (const file of files) {
    const it = await list(file, { decide: { state: 'open', open: 1, version: 3 } })
    const [first, second] = it.answers.review.changes.map(({ id, seen }) => [{ id, seen }])
    await press(it, 1, 'Keep')
    await press(it, 0, 'Discard')
    await it.key('ArrowDown')
    assert.equal(it.selected(), 1)
    assert.ok(await it.key('k'))
    await it.key('ArrowUp')
    await it.key('D')
    assert.deepEqual(it.sent('decide').map(({ decision, changes }) => [decision, changes]), [
      ['keep', second], ['discard', first], ['keep', second], ['discard', first]
    ])
    // A key that stays down, and a shortcut of the system, decide nothing.
    assert.equal(await it.key('k', { repeat: true }), true)
    for (const more of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }]) assert.equal(await it.key('d', more), false)
    assert.equal(await it.key('x'), false)
    assert.equal(it.sent('decide').length, 4)
    it.stop()
  }
})

test('Only one decision runs at a time, and the next open line has the focus after it', async () => {
  let answer
  const it = await list('a.xlsx', { decide: () => new Promise(done => { answer = done }) })
  await it.key('ArrowDown')
  await press(it, 0, 'Keep')
  await press(it, 1, 'Keep')
  await it.key('d')
  assert.equal(it.sent('decide').length, 1)
  const lines = [{ ...excel[0], state: 'kept' }, excel[1], excel[2]]
  Object.assign(it.answers.review, { open: 2, version: 4, changes: lines })
  answer({ state: 'open', open: 2, version: 4 })
  await it.settle()
  await it.settle()
  assert.ok(it.sees('Kept') && it.sees('2 open changes'))
  assert.equal(it.selected(), 1)
  assert.equal(it.focused().props['aria-current'], 'true')
  await press(it, 1, 'Discard')
  assert.equal(it.sent('decide').length, 2)
  it.stop()
})

test('"Keep all" and "Discard all" name the version of the list on the screen', async () => {
  for (const file of files) for (const [text, decision] of [['Keep all', 'keep'], ['Discard all', 'discard']]) {
    const it = await list(file, { decide: { state: 'open', open: 2, version: 9, changed: true } })
    // The host has a newer list, and the panel has not loaded it yet.
    it.answers.review.version = 9
    await it.click(text)
    assert.deepEqual(it.sent('decide').map(({ decision, all, version, changes }) => [decision, all, version, changes]), [[decision, true, 3, undefined]])
    assert.ok(it.sees('The list has changed'), 'nothing was decided, and the panel says so')
    it.stop()
  }
})

test('Up and down show the place, one at a time, and a slow answer does not hold up the last one', async () => {
  const waiting = []
  const it = await list('a.xlsx', { reveal: () => new Promise(done => waiting.push(done)) })
  for (const key of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowDown']) assert.ok(await it.key(key))
  assert.equal(it.selected(), 2)
  assert.deepEqual(it.sent('reveal').map(call => call.change), ['1.1'])
  // The editor says that a place has the selection now. It is the answer to an older step.
  await it.message({ type: 'dsh:review-focus', id: '1.1' })
  assert.equal(it.selected(), 2)
  waiting.shift()({ shown: true })
  await it.settle()
  assert.deepEqual(it.sent('reveal').map(call => call.change), ['1.1', '1.2'])
  waiting.shift()({ shown: true })
  await it.settle()
  assert.equal(it.sent('decide').length, 0)
  it.stop()
})

test('A selected cell selects its line, and does not send the editor to it again', async () => {
  const it = await list()
  await it.message({ type: 'dsh:review-focus', id: '1.2' })
  assert.equal(it.selected(), 2)
  await it.message({ type: 'dsh:review-focus', id: 'none' })
  assert.equal(it.selected(), 2)
  assert.equal(it.sent('reveal').length, 0)
  assert.equal(it.focused(), undefined, 'the user stays in the cell')
  it.stop()
})

test('The box at a cell decides as its line does, and nothing else can', async () => {
  const it = await list('a.xlsx', { decide: { state: 'open', open: 2, version: 3 } })
  const box = { type: 'dsh:review-decide', id: '1.1', decision: 'keep' }
  await it.message(box, 'http://127.0.0.1:4200')
  await it.message(box, undefined, {})
  await it.message({ ...box, id: 'none' })
  await it.message({ ...box, id: undefined })
  for (const decision of ['accept', '', undefined, 'constructor', 'toString']) await it.message({ ...box, decision })
  assert.equal(it.sent('decide').length, 0)
  await it.message(box)
  await it.message({ ...box, id: '1.0', decision: 'discard' })
  assert.deepEqual(it.sent('decide').map(({ decision, changes }) => [decision, changes]),
    [['keep', [{ id: '1.1', seen: 'seen-1.1' }]], ['discard', [{ id: '1.0', seen: 'seen-1.0' }]]])
  it.stop()
  const old = await list('a.xlsx', { lines: [{ ...excel[0], state: 'kept' }, excel[1]] })
  await old.message({ ...box, id: '1.0' })
  assert.equal(old.sent('decide').length, 0, 'the line is decided already')
  old.stop()
})

test('The editor gets the texts of its box when it is ready, and again in a new language', async () => {
  const it = await list('a.xlsx', { language: 'zh' })
  const texts = () => it.posts.filter(data => data.type === 'dsh:review-texts')
  await it.message({ type: 'genoffice:ready' })
  assert.deepEqual(texts().at(-1), { type: 'dsh:review-texts', was: '原', empty: '空', keep: '保留', discard: '放弃' })
  const count = texts().length
  it.locale.set('en')
  await it.settle()
  assert.equal(texts().length, count + 1)
  assert.deepEqual(texts().at(-1), { type: 'dsh:review-texts', was: 'Was', empty: 'empty', keep: 'Keep', discard: 'Discard' })
  for (const text of Object.values(texts().at(-1)).slice(1)) assert.ok(text.length <= 40)
  it.stop()
})

test('An edit in a marked cell loads the list, and the last one ends the review and says so', async () => {
  const it = await list()
  const count = it.sent('review').length
  Object.assign(it.answers.review, { open: 2, version: 4, changes: [{ ...excel[0], state: 'edited' }, excel[1], excel[2]] })
  await it.message({ type: 'dsh:review-changed' })
  assert.equal(it.sent('review').length, count + 1)
  assert.ok(it.sees('Changed by you') && it.sees('2 open changes'))
  assert.equal(it.sent('sync').length, 0)
  Object.assign(it.answers.review, { state: 'decided', open: 0, version: 5 })
  it.answers.sync = { saved: 1 }
  await it.message({ type: 'dsh:review-changed' })
  await it.settle()
  assert.equal(it.sent('sync').length, 1)
  assert.ok(it.sees('The review is finished, and the file is saved'))
  assert.ok(!it.sees('Review open') && !it.items().length)
  it.stop()
})

test('The message about a finished review goes away when the next review starts, and another message stays', async () => {
  for (const file of files) {
    const it = await list(file, { decide: { state: 'none', open: 0, version: 4, saved: true } })
    await it.click('Keep all')
    assert.ok(it.sees('The review is finished, and the file is saved'))
    it.answers.status = { ...it.answers.status, review: { ...open, version: 9 } }
    await it.tick()
    assert.ok(it.sees('Review open') && !it.sees('The review is finished'))
    it.stop()
  }
  const it = await list('a.docx', { decide: { state: 'none', open: 0, version: 4, saved: true } })
  await it.click('Keep all')
  await it.message({ type: 'genoffice:ai-edit', send: true, instruction: 'Polish this', selection: { rewriteError: 'selection.empty' } })
  const other = 'Select body text that is not deleted'
  assert.ok(it.sees(other))
  it.answers.status = { ...it.answers.status, review: { ...open, version: 9 } }
  await it.tick()
  assert.ok(it.sees('Review open') && it.sees(other))
  it.stop()
})

test('After the last decision, the panel says what happened to the file', async () => {
  for (const file of files) {
    const saved = await list(file, { decide: { state: 'none', open: 0, version: 4, saved: true } })
    await saved.click('Keep all')
    assert.ok(saved.sees('The review is finished, and the file is saved') && saved.sees(/^Saved$/))
    assert.ok(!saved.sees('Review open') && !saved.items().length)
    saved.stop()

    const discarded = await list(file, { decide: { state: 'none', open: 0, version: 4, unchanged: true } })
    discarded.answers.open = { ...opened(file), id: 'e', review: none }
    await discarded.click('Discard all')
    assert.equal(discarded.sent('open').length, 2, 'the original opens again')
    assert.ok(discarded.sees('All changes were discarded. The original file is the same as before'))
    assert.ok(!discarded.sees('the file is saved'))
    discarded.stop()

    const conflict = await list(file, { decide: { state: 'decided', open: 0, version: 4, conflict: true } })
    await conflict.click('Keep all')
    assert.ok(conflict.sees('changed outside') && conflict.sees('Keep my version') && !conflict.sees('Finish the review first'))
    conflict.stop()

    const fault = await list(file, { decide: () => { throw Error('The disk is full') } })
    fault.answers.status = { ...fault.answers.status, review: decided }
    await fault.click('Keep all')
    assert.ok(fault.sees('The disk is full') && !fault.sees('the file is saved'))
    await fault.tick()
    assert.ok(fault.sees('The disk is full') && fault.sees('The original file is not saved yet'))
    fault.stop()
  }
})

test('A message about an earlier state of the file goes away when the next review starts', async () => {
  const next = async (it, message) => {
    assert.ok(it.sees(message), message)
    const review = { ...open, version: 9 }
    it.answers.status = { ...it.answers.status, review }
    it.answers.review = { ...review, changes: [], edited: false }
    await it.tick()
    assert.ok(it.sees('Review open') && !it.sees(message), message)
    it.stop()
  }
  for (const file of files) {
    const discarded = await list(file, { decide: { state: 'none', open: 0, version: 4, unchanged: true } })
    discarded.answers.open = { ...opened(file), id: 'e', review: none }
    await discarded.click('Discard all')
    await next(discarded, 'All changes were discarded')

    // After a Discard that loads the file again, and that ends the review.
    const ended = await list(file, { decide: { state: 'none', open: 0, version: 4, reopen: true, rest: [], saved: true } })
    ended.answers.open = { ...opened(file), id: 'e', review: none }
    ended.answers.review = { ...none, changes: [], edited: false }
    await ended.click('Discard')
    await next(ended, 'The review is finished, and the file is saved')

    const restored = await show(file, none, { restore: { reopen: true } })
    await restored.click('Versions')
    await restored.click('Restore')
    await next(restored, 'The version was restored')

    const loaded = await show(file, none, { status: { conflict: true, dirty: true }, reload: { reopen: true } })
    await loaded.tick()
    loaded.answers.status = { dirty: false, conflict: false, review: none }
    await loaded.click('Load the version on the disk')
    await next(loaded, 'The latest version on the disk was loaded')
  }
})

test('Before the panel changes the file, the page of the editor can pass on what the user typed last', async () => {
  const order = (it, action) => it.calls.map(call => call.action).filter(name => name === 'blur' || name === action)
  for (const file of files) {
    for (const text of ['Keep', 'Discard', 'Keep all', 'Discard all']) {
      const it = await list(file, { decide: { state: 'open', open: 1, version: 3 } })
      it.enter()
      await it.click(text)
      assert.deepEqual(order(it, 'decide'), ['blur', 'decide'], text)
      it.stop()
    }
    const it = await show(file, none, { restore: { reopen: true } })
    await it.click('Versions')
    it.enter()
    await it.click('Restore')
    assert.deepEqual(order(it, 'restore'), ['blur', 'restore'])
    it.enter()
    await it.click('Save')
    assert.deepEqual(order(it, 'save').slice(-2), ['blur', 'save'])
    // A save of the editor itself comes while the user types.
    it.enter()
    await it.message({ type: 'genoffice:saved' })
    assert.deepEqual(order(it, 'sync'), ['blur', 'blur', 'sync'])
    it.stop()
  }
})

test('A message to the user stays when the file opens again by itself', async () => {
  const it = await list('a.xlsx', { decide: () => { throw Error('discard failed') } })
  await press(it, 0, 'Discard')
  it.answers.status = { reopen: true }
  await it.tick()
  assert.equal(it.sent('open').length, 2)
  assert.ok(it.sees('discard failed'))
  it.stop()
})

test('A review that cannot be read has a way out, with a question first', async () => {
  for (const file of files) for (const key of ['review.broken', 'review.newer']) for (const yes of [true, false]) {
    let ends
    const it = await show(file, none, { yes, open: ({ endReview }) => {
      if (endReview !== true) throw Object.assign(Error('The review of this file cannot be read.'), { key })
      ends = true
      return { ...opened(file), review: none, draft: true }
    } })
    assert.ok(it.sees('cannot be read'))
    await it.click('Open the original file')
    assert.match(it.asked[0], /The review ends/)
    assert.equal(ends, yes || undefined)
    assert.equal(it.sees('The draft of the review is under "Versions"'), yes)
    assert.equal(it.sees('cannot be read'), !yes)
    it.stop()
  }
  const it = await show('a.xlsx', none, { open: ({ endReview }) => {
    if (!endReview) throw Object.assign(Error('cannot be read'), { key: 'review.broken' })
    return { ...opened('a.xlsx'), review: none, draft: false }
  } })
  await it.click('Open the original file')
  assert.ok(it.sees('No draft of the review was found'))
  // Only this one opening has the consent.
  it.answers.status = { reopen: true }
  it.answers.open = { ...opened('a.xlsx'), review: none }
  await it.tick()
  assert.deepEqual(it.sent('open').map(call => call.endReview), [undefined, true, undefined])
  it.stop()
})

// Batches (T030).

const batch = (id, kinds, more) => line(id, { batch: true, kinds, count: 0, earlier: 0, ...more })

test('A batch is one line with its kind in words, and the panel says what Word does not mark', async () => {
  const kinds = {
    sort: ['Sort', '排序'], rows: ['Rows or columns', '行或列'], cells: ['Filled, copied, or moved cells', '填充、复制或移动的单元格'], format: ['Format', '格式'],
    rich: ['Text with several formats', '含多种格式的文字'], formula: ['Special formulas', '特殊公式'], sheet: ['Sheets', '工作表'], page: ['Page setup', '页面设置'],
    header: ['Header or footer', '页眉或页脚'], watermark: ['Watermark', '水印'], style: ['Styles', '样式'], paragraph: ['Paragraph format', '段落格式'],
    comment: ['Comments', '批注'], footnote: ['Footnotes', '脚注'], endnote: ['Endnotes', '尾注'], chart: ['Chart or picture', '图表或图片'], table: ['Table', '表格'],
    filter: ['Filter', '筛选'], protected: ['Change in a protected document', '受保护文档中的修改'], glow: ['Other change', '其他修改']
  }
  const marked = { protected: ['Keep leaves the marks of Word in the file', '保留后，Word 的修订标记仍留在文件中'] }
  for (const file of ['a.docx', 'a.xlsx']) for (const [i, language] of ['en', 'zh'].entries()) {
    const it = await list(file, { language, lines: Object.keys(kinds).map((kind, n) => batch('b' + n, [kind])) })
    const items = it.items().map(it.shown)
    for (const [n, [kind, words]] of Object.entries(kinds).entries()) {
      assert.ok(items[n].includes(words[i]), kind + ': ' + items[n])
      assert.ok(items[n].includes(['Keep', '保留'][i]) && items[n].includes(['Discard', '放弃'][i]))
      const note = marked[kind] ?? ['Word shows no mark for this change', 'Word 中不会标出这处修改']
      assert.equal(items[n].includes(note[i]), file === 'a.docx', kind)
      assert.doesNotMatch(items[n], /Was|empty|undefined|NaN|kind\./)
    }
    it.stop()
  }
})

test('A batch says how many cells and earlier changes it has, what Word marks, and what Keep does in a protected file', async () => {
  const excel = await list('a.xlsx', { lines: [batch('2.0', ['rows', 'format'], { count: 12, earlier: 1 }), batch('3.0', ['sort'], { count: 1 }), batch('4.0', ['page'], { state: 'discarded' })] })
  const [first, second, third] = excel.items().map(excel.shown)
  assert.match(first, /Rows or columns; Format.*12 cells.*Also has 1 earlier change/)
  assert.match(second, /1 cell\b/)
  assert.ok(third.includes('Discarded') && !third.includes('Keep') && !third.includes('0 cells'))
  assert.ok(excel.sees('3 agent changes'))
  excel.stop()
  const docx = await list('a.docx', { lines: [batch('2.0', ['page'], { count: 3 }), batch('3.0', ['other']), batch('4.0', ['protected'], { count: 1 })] })
  const items = docx.items().map(docx.shown)
  assert.ok(items[0].includes('Word does not mark all of this change') && !items[0].includes('3 '))
  assert.ok(items[1].includes('Other change, for example a chart or a picture'))
  assert.ok(items[2].includes('Keep leaves the marks of Word in the file'))
  docx.stop()
})

test('A batch with no place is selected and stays, and the list does not load again and again', async () => {
  const it = await list('a.xlsx', { lines: [batch('2.0', ['page'])], reveal: { shown: false } })
  const before = it.sent('review').length
  it.items()[0].props.onClick()
  await it.settle()
  assert.deepEqual([it.selected(), it.sent('reveal').length, it.sent('review').length], [0, 1, before])
  it.stop()
})

test('Before a Discard that removes more, the panel names it, and without a yes nothing happens', async () => {
  for (const [confirm, texts, not] of [
    [{ edits: true, changes: 0, decisions: 0 }, [/What you typed after it/], /later agent change|Your decision/],
    [{ edits: false, changes: 1, decisions: 2 }, [/1 later agent change\b/, /Your decisions on 2 changes/], /typed/],
    [{ edits: true, changes: 3, decisions: 1 }, [/typed/, /3 later agent changes/, /Your decision on 1 change\b/], /Your decisions/]
  ]) for (const yes of [true, false]) for (const press of ['Discard', 'Discard all']) {
    const it = await list('a.xlsx', { yes, lines: [batch('2.0', ['sort'])],
      decide: body => body.confirmed ? { reopen: true, rest: [] } : { ...open, confirm } })
    await it.click(press)
    assert.equal(it.asked.length, 1)
    for (const text of texts) assert.match(it.asked[0], text)
    assert.doesNotMatch(it.asked[0], not)
    assert.match(it.asked[0], /kept under "Versions"/)
    const sent = it.sent('decide')
    assert.deepEqual(sent.map(call => call.confirmed), yes ? [undefined, confirm] : [undefined])
    if (yes) assert.deepEqual([sent[1].changes, sent[1].all, sent[1].version], [sent[0].changes, sent[0].all, sent[0].version])
    assert.equal(it.sent('open').length, yes ? 2 : 1)
    assert.equal(it.sees('The file has the content from before it'), yes)
    assert.ok(it.sees('Review open'))
    it.stop()
  }
})

test('When something else came while the question was on the screen, the panel asks again', async () => {
  const [first, second] = [{ edits: false, changes: 1, decisions: 0 }, { edits: false, changes: 2, decisions: 0 }]
  const it = await list('a.docx', { lines: [batch('2.0', ['page'])],
    decide: body => body.confirmed?.changes === 2 ? { state: 'none', open: 0, version: 1, unchanged: true } : { ...open, confirm: body.confirmed ? second : first } })
  it.answers.open = { ...it.answers.open, review: none }
  await it.click('Discard')
  assert.equal(it.asked.length, 2)
  assert.match(it.asked[1], /2 later agent changes/)
  assert.ok(it.sees('All changes were discarded'))
  it.stop()
})

test('The lines that stay discarded are sent when the file is open again, and until then nothing can be decided', async () => {
  const rest = [{ id: '1.0', seen: 'then' }]
  const it = await list('a.xlsx', { decide: { reopen: true, rest } })
  await it.click('Discard all')
  assert.equal(it.sent('decide').length, 1, 'the page is not there yet')
  it.answers.decide = { state: 'none', open: 0, version: 2, saved: true }
  // The list can come before the page is connected. A "Keep" would then count for the lines that the user discarded.
  await it.message({ type: 'genoffice:ready' })
  const buttons = it.find('button').filter(node => /^(Keep|Discard)( all)?$/.test(it.shown(node)))
  assert.ok(buttons.length > 2)
  assert.ok(buttons.every(node => node.props.disabled))
  await it.key('k')
  await it.message({ type: 'dsh:review-decide', id: '1.1', decision: 'keep' })
  assert.equal(it.sent('decide').length, 1, 'nothing else is decided first')
  await it.tick()
  const [, second] = it.sent('decide')
  assert.deepEqual([it.sent('decide').length, second.decision, second.changes, second.all], [2, 'discard', rest, undefined])
  assert.ok(it.sees('The review is finished, and the file is saved'))
  await it.tick()
  assert.equal(it.sent('decide').length, 2)
  it.stop()
})

// Restart (T034).

test('After an opening, the panel says what a stop took away and where another review is', async () => {
  for (const [more, texts] of [
    [{ recovered: true }, ['was not finished, so it was removed']],
    [{ aside: true }, ['Some of your last edits are not in the file']],
    [{ elsewhere: { session: 'other', count: 2 } }, ['This file has a review with 2 open changes in the conversation "Plan 2026"']],
    [{ elsewhere: { session: 'unknown', count: 1 } }, ['This file has a review with 1 open change in another conversation']],
    [{ recovered: true, elsewhere: { session: 'other', count: 2 } }, ['was not finished', 'the conversation "Plan 2026"']]
  ]) {
    const it = await show('a.docx', open, { open: { ...opened('a.docx'), review: open, ...more } })
    for (const text of texts) assert.ok(it.sees(text), text)
    // The other review is named one time and not with each new opening.
    it.answers.status = { reopen: true }
    it.answers.open = { ...it.answers.open, recovered: undefined, aside: undefined }
    await it.click('OK')
    await it.tick()
    assert.equal(it.sent('open').length, 2)
    assert.ok(!it.sees('Plan 2026') && !it.sees('another conversation'))
    it.stop()
  }
  const it = await show('a.docx', open)
  assert.ok(!it.sees('was not finished') && !it.sees('another conversation') && !it.sees('last edits'))
  it.stop()
})

test('When the original was moved or deleted, the panel says so and offers a copy', async () => {
  for (const [review, inReview] of [[open, true], [decided, false], [none, false]]) {
    const it = await show('a.xlsx', review, { status: { missing: true, dirty: true } })
    await it.tick()
    assert.ok(it.sees('The original file was moved or deleted') && !it.sees('Original file: no change') && !it.sees('Press Save'))
    assert.equal(it.find('button').find(node => it.shown(node) === 'Save').props.disabled, !inReview)
    await it.click('Save a copy')
    assert.deepEqual([it.asked.length, it.sent('copy').length], [inReview ? 1 : 0, 1])
    it.stop()
  }
})

test('A file that did not open is not shown as connecting', async () => {
  for (const [language, text, not] of [['en', 'Not open', 'Connecting'], ['zh', '未打开', '正在连接']]) {
    const it = await show('a.xlsx', none, { language, open: () => { throw Object.assign(Error('broken'), { key: 'review.broken' }) } })
    assert.ok(it.sees(text) && !it.sees(not))
    it.stop()
  }
})

// The switch (T039).

const box = it => it.find('input').find(node => node.props.type === 'checkbox')

test('The switch shows the setting of the host, and a click changes it for all files', async () => {
  for (const file of files) for (const [language, text] of [['en', 'Review agent changes before saving'], ['zh', '保存前审阅 AI 的修改']]) {
    let on = true
    const settings = ({ review }) => ({ review: on = review ?? on })
    const it = await show(file, none, { language, settings })
    assert.ok(it.sees(text))
    assert.equal(box(it).props.checked, true)
    box(it).props.onChange({ target: { checked: false } })
    await it.settle()
    assert.deepEqual([on, box(it).props.checked], [false, false])
    assert.deepEqual(it.sent('settings').map(call => call.review), [undefined, false])
    it.stop()
    const other = await show(file, none, { language, settings })
    assert.equal(box(other).props.checked, false)
    other.stop()
  }
})

test('The switch stays as it was when the host cannot save it', async () => {
  const it = await show('a.xlsx', none, { settings: ({ review }) => {
    if (review === undefined) return { review: true }
    throw Error('The disk is full')
  } })
  box(it).props.onChange({ target: { checked: false } })
  await it.settle()
  assert.equal(box(it).props.checked, true)
  assert.ok(it.sees('The disk is full'))
  it.stop()
})

test('When the switch goes off in an open review, the panel says that the review stays', async () => {
  for (const file of files) {
    let on = true
    const it = await list(file, { settings: ({ review }) => ({ review: on = review ?? on }) })
    box(it).props.onChange({ target: { checked: false } })
    await it.settle()
    assert.ok(it.sees('The open review stays until you decide'))
    assert.ok(it.items().length)
    it.stop()
  }
})

// PowerPoint (spec 005). Each line is one change of the agent, with the slides that it has.

const messages = (it, type) => it.posts.filter(post => post.type === type)

test('A change in PowerPoint has its slides, the count of its elements, and words for all that has no frame', async () => {
  const lines = [
    slideLine('1.0', [slide(2, { elements: ['e_a', 'e_b'] }), slide(5, { elements: ['e_c'] })]),
    slideLine('2.0', [slide(3, { state: 'new' }), slide(4, { state: 'new' })]),
    slideLine('3.0', [slide(6, { state: 'deleted', index: undefined })]),
    slideLine('4.0', [slide(2, { gone: ['Photo', ''] }), slide(3, { notes: true }), slide(7, { slide: true })]),
    slideLine('5.0', [], { order: true }),
    slideLine('6.0', [], { shared: [{ kind: 'layout', part: 'a', slides: [257] }, { kind: 'layout', part: 'b', slides: [257, 258] }, { kind: 'theme', part: 'c', slides: [256] }, { kind: 'master', part: 'd', slides: [] }] }),
    slideLine('7.0', [], { other: ['size', 'fonts', 'sections', 'other', 'file', 'later'] }),
    slideLine('9.0', [slide(2, { elements: ['e_a'] })], { state: 'kept' })
  ]
  const words = {
    en: [[/^1\. Slides 2 ?, 5 .*3 changed elements/], [/^2\. Slides 3 ?, 4 .*New slides: 3, 4/], [/^3\. Slide 6 .*Deleted slide: 6/],
      [/^4\. Slides 2 ?, 3 ?, 7 .*Deleted elements: Photo, \[picture or object\] · Notes: slide 3 · Background, layout, animation, or other settings: slide 7/],
      [/^5\. New order of the slides/], [/^6\. Layout \(on 2 slides\) · Theme \(on 1 slide\) · Master/],
      [/^7\. Slide size · Fonts in the file · Sections · Other change · Full presentation, because its slides cannot be compared one by one/], [/^9\. Slide 2 .*Kept .*1 changed element$/]],
    zh: [[/^1\. 幻灯片 2 ?, 5 .*3 个元素有修改/], [/^2\. .*新增幻灯片：3, 4/], [/^3\. .*已删除幻灯片：6/], [/已删除元素：Photo, \[图片或对象\] · 备注：幻灯片 3 · 背景、版式、动画或其他设置：幻灯片 7/],
      [/幻灯片的新顺序/], [/版式（用于 2 张幻灯片） · 主题（用于 1 张幻灯片） · 母版/], [/幻灯片大小 · 文件中的字体 · 节 · 其他修改 · 整份演示文稿，无法逐页比较/], [/已保留/]]
  }
  for (const [language, all] of Object.entries(words)) {
    const it = await list('a.pptx', { lines, language })
    // Without the text that comes when the pointer is on a number.
    const items = it.items().map(node => it.shown(node).replace(/(Go to slide|转到幻灯片) \d+ /g, '').replace(/ +/g, ' '))
    for (const [i, list] of all.entries()) for (const text of list) assert.match(items[i], text)
    for (const text of items) assert.doesNotMatch(text, /undefined|NaN|slide\.|0 changed|（用于 0|Was|cells?\b/)
    assert.deepEqual(items.map(text => /Discard|放弃/.test(text)), [true, true, true, true, true, true, true, false])
    it.stop()
  }
})

test('The editor gets the frames when it is ready, and again only with a new list', async () => {
  const label = { en: 'Agent change ', zh: 'AI 修改 ' }
  for (const language of ['en', 'zh']) {
    const lines = [...deck, slideLine('3.0', [slide(4, { state: 'new' }), slide(6, { state: 'deleted', index: undefined }), slide(7, { slide: true }), slide(8, { slide: true, elements: ['e_x'] }), slide(1, { notes: true }), slide(9, { elements: ['e_y'], index: undefined })]),
      slideLine('4.0', [slide(2, { elements: ['e_z'] })], { state: 'kept' })]
    const it = await list('a.pptx', { language, lines })
    it.posts.length = 0
    await it.message({ type: 'genoffice:ready' })
    const [{ slides }, ...more] = messages(it, 'dsh:review-frames')
    assert.equal(more.length, 0)
    const entry = (index, elements, whole, number) => ({ index, elements, whole, label: label[language] + number })
    assert.deepEqual(slides, [entry(1, ['e_a', 'e_b'], false, 1), entry(4, ['e_c'], false, 1), entry(2, ['e_d'], false, 2), entry(3, [], true, 3), entry(6, [], true, 3), entry(7, ['e_x'], false, 3)])
    assert.deepEqual([...it.goals], ['http://127.0.0.1:4100'])
    await it.tick()
    assert.equal(messages(it, 'dsh:review-frames').length, 1, 'an older list would give a moved slide the wrong frame')
    Object.assign(it.answers.review, { version: 4, changes: [deck[1]] })
    it.answers.status.review = { state: 'open', open: 1, version: 4 }
    await it.tick()
    await it.settle()
    assert.deepEqual(messages(it, 'dsh:review-frames').at(-1).slides, [entry(2, ['e_d'], false, 2)])
    // The language of the labels follows the panel, with a list from this moment.
    const asked = it.sent('review').length
    it.locale.set(language === 'en' ? 'zh' : 'en')
    await it.settle()
    await it.settle()
    assert.equal(it.sent('review').length, asked + 1)
    assert.deepEqual(messages(it, 'dsh:review-frames').at(-1).slides[0].label, label[language === 'en' ? 'zh' : 'en'] + 2)
    it.stop()
  }
  const other = await list('a.docx')
  await other.message({ type: 'genoffice:ready' })
  assert.equal(messages(other, 'dsh:review-frames').length, 0)
  other.stop()
})

test('After the last decision, and with no review, there is no frame', async () => {
  for (const answer of [{ state: 'none', open: 0, version: 4, saved: true }, { state: 'decided', open: 0, version: 4, conflict: true }]) {
    const it = await list('a.pptx', { decide: answer })
    assert.equal(messages(it, 'dsh:review-frames').at(-1).slides.length, 3)
    await it.click('Keep all')
    assert.deepEqual(messages(it, 'dsh:review-frames').at(-1).slides, [])
    it.stop()
  }
})

test('A click on a slide number, on a line, and the keys go to the slide', async () => {
  const lines = [...deck, slideLine('3.0', [slide(6, { state: 'deleted', index: undefined })]), slideLine('4.0', [], { order: true })]
  const it = await list('a.pptx', { lines })
  const goes = () => messages(it, 'dsh:review-goto').map(({ index }) => index)
  const number = it.find('button').filter(node => /^Go to slide/.test(node.props.title))
  assert.deepEqual(number.map(node => node.props.title), ['Go to slide 2', 'Go to slide 5', 'Go to slide 3'], 'a deleted slide has no way')
  let up = true
  number[1].props.onClick({ stopPropagation() { up = false } })
  await it.settle()
  assert.deepEqual([goes(), it.selected(), up], [[4], 0, false])
  await it.key('ArrowDown')
  it.items()[0].props.onClick()
  await it.settle()
  assert.deepEqual([goes(), it.selected()], [[4, 2, 1], 0])
  for (let i = 0; i < 3; i++) await it.key('ArrowDown')
  assert.deepEqual([goes(), it.selected()], [[4, 2, 1, 2], 3], 'nothing to go to')
  assert.equal(it.sent('reveal').length, 0)
  it.stop()
})

test('After a Discard, the panel shows the slide again in the new page', async () => {
  const it = await list('a.pptx', { decide: { state: 'open', open: 1, version: 5, reopen: true, rest: [] } })
  await press(it, 1, 'Discard')
  assert.equal(it.sent('open').length, 2)
  assert.ok(it.sees('The change was discarded. The other slides are as they were.'))
  assert.equal(messages(it, 'dsh:review-goto').length, 0, 'the page is not ready')
  for (let i = 0; i < 2; i++) await it.message({ type: 'genoffice:ready' })
  assert.deepEqual(messages(it, 'dsh:review-goto').map(({ index }) => index), [2])
  it.stop()
  const last = await list('a.pptx', { decide: { state: 'none', open: 0, version: 5, reopen: true, rest: [], saved: true } })
  last.answers.open = { ...last.answers.open, review: none }
  last.answers.status = { ...last.answers.status, review: none }
  await press(last, 1, 'Discard')
  assert.ok(last.sees('The review is finished, and the file is saved'))
  last.stop()
})

test('Before a Discard in PowerPoint that removes more, the panel names the changes and the slides', async () => {
  const lines = [...deck, slideLine('3.0', [slide(2, { elements: ['e_a'] })], { state: 'kept' }), slideLine('5.0', [], { shared: [{ kind: 'theme', part: 'c', slides: [256] }] })]
  const nothing = { edits: false, slides: [], order: false, calls: [] }
  for (const [language, confirm, texts, not] of [
    ['en', { calls: ['3.0', '5.0'] }, ['• Agent change 3, which you kept: Slide 2', '• Agent change 5: Theme (on 1 slide)'], /edit/],
    ['en', { slides: [2] }, ['• Your edits on slide 2'], /Agent change|order|all that/i],
    ['en', { slides: [2, 5], order: true }, ['• Your edits on slides 2, 5', '• Your changes to the order or the sections of the slides'], /Agent change/],
    ['en', { edits: true }, ['• All that you edited after it'], /Agent change|order/],
    ['zh', { calls: ['2.0', '3.0'], slides: [2, 5], order: true, edits: true }, ['• AI 修改 2：幻灯片 3', '• AI 修改 3（你已保留）：幻灯片 2', '• 你在幻灯片 2, 5 上的编辑', '• 你对幻灯片顺序或节的调整', '• 你在这之后的全部编辑'], /undefined/]
  ]) for (const yes of [true, false]) {
    const full = { ...nothing, ...confirm }
    const it = await list('a.pptx', { language, yes, lines, decide: body => body.confirmed ? { ...open, reopen: true, rest: [] } : { ...open, confirm: full } })
    await press(it, 0, language === 'en' ? 'Discard' : '放弃')
    assert.equal(it.asked.length, 1)
    for (const text of texts) assert.ok(it.asked[0].split('\n').includes(text), it.asked[0])
    assert.doesNotMatch(it.asked[0], not)
    assert.match(it.asked[0], /under "Versions"|历史版本/)
    assert.deepEqual(it.sent('decide').map(call => call.confirmed), yes ? [undefined, full] : [undefined])
    assert.equal(it.sent('open').length, yes ? 2 : 1)
    it.stop()
  }
  // A question with more lines than a screen has cannot be answered.
  const many = Array.from({ length: 30 }, (_, i) => slideLine(i + 1 + '.0', [slide(2, { elements: ['e_a'] })]))
  const it = await list('a.pptx', { yes: false, lines: many, decide: { ...open, confirm: { ...nothing, calls: many.slice(1).map(({ id }) => id) } } })
  await press(it, 0, 'Discard')
  assert.ok(it.asked[0].includes('• 29 later agent changes') && it.asked[0].split('\n').length < 6, it.asked[0])
  it.stop()
})

test('Many slides or deleted elements stay short, in the list and in the question', async () => {
  const all = Array.from({ length: 300 }, (_, i) => slide(i + 1, { elements: ['e_' + i] }))
  const some = [1, 2, 3, 5, 6, 7, 8].map(place => slide(place, { state: 'deleted', index: undefined }))
  const names = Array.from({ length: 12 }, (_, i) => 'Box ' + (i + 1))
  const lines = [slideLine('1.0', all, { other: ['size'] }), slideLine('2.0', some), slideLine('3.0', [slide(4, { gone: names })]), slideLine('4.0', [...some.slice(3), slide(9, { state: 'new' }), slide(9, { elements: ['e_a'] })])]
  const confirm = { edits: false, slides: [2, 3, 4, 5, 6, 9], order: false, calls: ['1.0', '4.0'] }
  const it = await list('a.pptx', { lines, yes: false, decide: { ...open, confirm } })
  const items = it.items().map(node => it.shown(node).replace(/Go to slide \d+ /g, '').replace(/ +/g, ' ').replace(/ ,/g, ','))
  assert.match(items[0], /^1\. Slides 1–300 Keep/)
  assert.match(items[1], /^2\. Slides 1, 2, 3, 5–8 Keep.*Deleted slides: 1, 2, 3, 5–8$/)
  assert.match(items[2], /Deleted elements: Box 1, Box 2, Box 3, Box 4, Box 5, Box 6, Box 7, Box 8 \+4$/)
  assert.match(items[3], /^4\. Slides 5–8, 9, 9 Keep/)
  assert.deepEqual(it.find('button').map(node => node.props.title).filter(title => /^Go to slide/.test(title)), ['Go to slide 1', 'Go to slide 4', 'Go to slide 9', 'Go to slide 9'])
  await press(it, 2, 'Discard')
  for (const text of ['• Agent change 1: Slides 1–300', '• Your edits on slides 2–6, 9']) assert.ok(it.asked[0].split('\n').includes(text), it.asked[0])
  it.stop()
})
