// Changed in 2026 by the fork billchizhang/dsh-office-live
// Deletes and moves blocks in made-up Word files with the tools of the AI. `npm run check:word` runs this in the editor.
import { describe, expect, it } from 'vitest'
import { Editor } from '@tiptap/core'
import type { Node as PmNode } from '@tiptap/pm/model'
import type { Transaction } from '@tiptap/pm/state'
import { BLANK_BULLET_NUM_ID, BLANK_ORDERED_NUM_ID, buildBlankDocx, parseDocx, saveDocx } from '@genoffice/docx-engine'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { blocksToPmDoc, pmDocToSavePlan } from '../src/renderer/editor/convert'
import { editorExtensions } from '../src/renderer/editor/extensions'
import { acceptAllRevisions, applyRevisionsBy, collectRevisions, rejectAllRevisions } from '../src/renderer/editor/revisions'
import { executeTool } from '../src/renderer/ai/tools'

const DOCUMENT = 'word/document.xml', MATH = 'xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"'
const ANN = 'w:author="Ann" w:date="2026-01-01T00:00:00Z"'
const run = (text: string) => `<w:r><w:t xml:space="preserve">${text}</w:t></w:r>`
const p = (inner: string, props = '') => `<w:p>${props && `<w:pPr>${props}</w:pPr>`}${inner}</w:p>`

const xmlOf = (bytes: Uint8Array) => strFromU8(unzipSync(bytes)[DOCUMENT]!)
async function fileOf(body: string): Promise<Uint8Array> {
  const zip = unzipSync(await buildBlankDocx())
  zip[DOCUMENT] = strToU8(strFromU8(zip[DOCUMENT]!).replace(/<w:body>[\s\S]*?(?=<w:sectPr)/, () => '<w:body>' + body))
  return zipSync(zip)
}
async function open(bytes: Uint8Array) {
  const parsed = await parseDocx(bytes)
  const editor = new Editor({ element: document.createElement('div'), extensions: editorExtensions })
  editor.commands.setContent(blocksToPmDoc(parsed.blocks) as never)
  return { editor, parsed }
}
type Opened = Awaited<ReturnType<typeof open>>
const save = ({ editor, parsed }: Opened) => saveDocx(parsed, pmDocToSavePlan(editor.getJSON() as never, parsed.blocks).saveBlocks)
const change = (editor: Editor, name: string, input: object): Promise<unknown> =>
  executeTool(editor, { id: 'x', name, input } as never, { bullet: BLANK_BULLET_NUM_ID, ordered: BLANK_ORDERED_NUM_ID }, { author: 'DSH (AI)' })
const shape = (editor: Editor, names = true) => {
  const out: string[] = []
  editor.state.doc.forEach((node) => out.push((names ? node.type.name + ':' : '') + node.textContent))
  return out
}

/** what is wrong with a saved file that has marks */
function faults(xml: string): string[] {
  const outside = xml.replace(/<w:txbxContent>[\s\S]*?<\/w:txbxContent>/g, '')
  return [
    ...(new DOMParser().parseFromString(xml, 'application/xml').querySelector('parsererror') ? ['it is not XML'] : []),
    ...(/<w:(?:ins|del)(?:\s[^>]*)?(?<!\/)><w:(?:p|tbl|sdt)[\s>]/.test(xml) ? ['a mark is around a block'] : []),
    ...(/<w:del(?:\s[^>]*)?(?<!\/)>(?:(?!<\/w:del>)[\s\S])*<w:t[\s>]/.test(outside) ? ['normal text is in a deletion'] : []),
  ]
}

/** Accept and Reject give the right document, at once and after the file is opened again, and each result can be saved. */
async function check(body: string, tool: string, input: object, accepted: string[], rejected: string[], names: boolean) {
  const file = await fileOf(body), first = await open(file)
  await change(first.editor, tool, input)
  const bytes = await save(first), wrong = faults(xmlOf(bytes))
  for (const [action, all, goal] of [['Accept', acceptAllRevisions, accepted], ['Reject', rejectAllRevisions, rejected]] as const) {
    const live = await open(file)
    await change(live.editor, tool, input)
    for (const [when, one] of [['at once', live], ['after opening again', await open(bytes)]] as const) {
      all(one.editor)
      const got = shape(one.editor, names), result = await save(one)
      if (got.join('|') !== goal.join('|')) wrong.push(`${action} ${when} gives ${got.join('|')}`)
      wrong.push(...faults(xmlOf(result)).map((fault) => `${action} ${when}, saved: ${fault}`))
      const again = shape((await open(result)).editor, names)
      if (again.join('|') !== got.join('|')) wrong.push(`${action} ${when}, saved: ${again.join('|')}`)
    }
  }
  expect(wrong).toEqual([])
  return collectRevisions(first.editor.state.doc).length
}

const align = (i: number) => `<w:jc w:val="${['center', 'left', 'right', 'both', 'left'][i]}"/>`
const looks: Record<string, (text: string, i: number) => string> = {
  'plain paragraphs': (text) => p(run(text)),
  'paragraphs with different alignment': (text, i) => p(run(text), align(i)),
  'paragraphs whose mark has a format': (text) => p(run(text), '<w:rPr><w:b/></w:rPr>'),
  'paragraphs with both': (text, i) => p(run(text), align(i) + '<w:rPr><w:b/></w:rPr>'),
  'paragraphs with a link': (text) => p(`${run(text.slice(0, 2))}<w:hyperlink w:anchor="x">${run(text.slice(2, 3))}</w:hyperlink>${run(text.slice(3))}`),
}
const names = ['Title', 'Alpha', 'Bravo', 'Gamma', 'Delta']
const ops = (op: object): [string, object] => ['apply_ops', { ops: [op] }]
const remove = (...blockIndexes: number[]) => ops({ op: 'deleteBlocks', target: { blockIndexes } })
const move = (blockIndexes: number[], afterBlockIndex: number) => ops({ op: 'moveBlocks', blockIndexes, afterBlockIndex })
const changes: Record<string, [[string, object], string]> = {
  'delete one': [remove(1), 'Title Bravo Gamma Delta'],
  'delete neighbours': [remove(1, 2), 'Title Gamma Delta'],
  'delete the first and the last': [remove(0, 4), 'Alpha Bravo Gamma'],
  'move down': [move([1], 3), 'Title Bravo Gamma Alpha Delta'],
  'move to the end': [move([1], 4), 'Title Bravo Gamma Delta Alpha'],
  'move up': [move([3], 0), 'Title Gamma Alpha Bravo Delta'],
  'move to the start': [move([3], -1), 'Gamma Title Alpha Bravo Delta'],
  'move two': [move([1, 3], 4), 'Title Bravo Delta Alpha Gamma'],
  'move to the same place': [move([1], 0), 'Title Alpha Bravo Gamma Delta'],
  replace: [['replace_blocks', { startBlockIndex: 1, endBlockIndex: 1, html: '<p>New</p>' }], 'Title New Bravo Gamma Delta'],
  insert: [['insert_content', { afterBlockIndex: 1, html: '<p>New</p>' }], 'Title Alpha New Bravo Gamma Delta'],
}
for (const [look, make] of Object.entries(looks)) describe(look, () => {
  for (const [title, [[tool, input], goal]] of Object.entries(changes)) it(title, async () => {
    // `false`: an empty paragraph would show here as an empty text, so it cannot hide.
    const count = await check(names.map(make).join(''), tool, input, goal.split(' '), names, false)
    if (title !== 'move to the same place') expect(count).toBeGreaterThan(0)
  })
})

const cell = (inner: string) => `<w:tc><w:tcPr><w:tcW w:w="2000" w:type="dxa"/></w:tcPr>${inner}</w:tc>`
const grid = '<w:tblPr><w:tblW w:w="4000" w:type="dxa"/></w:tblPr><w:tblGrid><w:gridCol w:w="2000"/><w:gridCol w:w="2000"/></w:tblGrid>'
const row = (a: string, b: string) => `<w:tr>${cell(p(run(a)))}${cell(p(run(b)))}</w:tr>`
const table = `<w:tbl>${grid}${row('T1', 'T2')}${row('T3', 'T4')}</w:tbl>`
const fieldRun = (type: string) => `<w:r><w:fldChar w:fldCharType="${type}"/></w:r>`
const control = (id: number, inner: string) => `<w:sdt><w:sdtPr><w:id w:val="${id}"/></w:sdtPr><w:sdtContent>${inner}</w:sdtContent></w:sdt>`
const kinds: Record<string, string> = {
  heading: p(run('Target'), '<w:pStyle w:val="Heading1"/>'),
  'list item': p(run('Target'), '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>'),
  'empty paragraph': '<w:p/>',
  'empty paragraph with a format': p('', '<w:jc w:val="center"/><w:rPr><w:b/></w:rPr>'),
  'line break and tab': p('<w:r><w:t>Tar</w:t><w:br/><w:tab/><w:t>get</w:t></w:r>'),
  'page break': p('<w:r><w:br w:type="page"/></w:r>'),
  'page break before': p('', '<w:pageBreakBefore/>'),
  bookmark: p(`<w:bookmarkStart w:id="7" w:name="b"/>${run('Target')}<w:bookmarkEnd w:id="7"/>`),
  'date field': p(`${run('On ')}${fieldRun('begin')}<w:r><w:instrText xml:space="preserve"> DATE </w:instrText></w:r>${fieldRun('separate')}${run('1 May')}${fieldRun('end')}`),
  'simple field': p(`${run('Page ')}<w:fldSimple w:instr=" PAGE ">${run('3')}</w:fldSimple>`),
  'content control': control(5, p(run('Target'))),
  'content control in the text': p(run('A ') + control(6, run('Target'))),
  table,
  'table in a table': `<w:tbl>${grid}<w:tr><w:trPr><w:cantSplit/></w:trPr>${cell(table + '<w:p/>')}${cell('<w:p/>')}</w:tr></w:tbl>`,
  'end of a section': p(run('Target'), '<w:jc w:val="center"/><w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr>'),
  'older format change': p(run('Target'), `<w:jc w:val="center"/><w:pPrChange w:id="92" ${ANN}><w:pPr/></w:pPrChange>`),
  equation: p(`<m:oMathPara ${MATH}><m:oMath><m:r><m:t>x=1</m:t></m:r></m:oMath></m:oMathPara>`),
  'equation in the text': p(`${run('Here ')}<m:oMath ${MATH}><m:r><m:t>x=1</m:t></m:r></m:oMath>`),
  'text box': p(`<w:r><w:pict><v:shape xmlns:v="urn:schemas-microsoft-com:vml" style="width:100pt;height:50pt"><v:textbox><w:txbxContent>${p(run('Boxed'))}</w:txbxContent></v:textbox></v:shape></w:pict></w:r>`),
}
for (const [kind, target] of Object.entries(kinds)) for (const place of ['in the middle', 'at the end']) describe(`${kind} ${place}`, () => {
  const body = place === 'at the end' ? p(run('First')) + p(run('Second')) + target : p(run('First')) + target + p(run('Second'))
  const at = place === 'at the end' ? 2 : 1
  it('delete and move', async () => {
    const before = shape((await open(await fileOf(body))).editor), rest = before.filter((_, i) => i !== at)
    await check(body, ...remove(at), rest, before, true)
    await check(body, ...move([at], -1), [before[at]!, ...rest], before, true)
    if (at === 2) return
    // The editor always adds an empty paragraph behind a table at the end, so the table goes in front of the last paragraph.
    const more = [p(run('Third')), 'docParagraph:Third']
    await check(body + more[0], ...move([at], 2), [...rest, before[at]!, more[1]!], [...before, more[1]!], true)
  })
})

/** The XML of each block of a file. Empty properties say nothing, so they do not count. */
function blocksOf(bytes: Uint8Array): string[] {
  const body = new DOMParser().parseFromString(xmlOf(bytes), 'application/xml').getElementsByTagName('w:body')[0]!
  return [...body.children].filter((el) => el.tagName !== 'w:sectPr')
    .map((el) => new XMLSerializer().serializeToString(el).replace(/ xmlns:\w+="[^"]*"/g, '').replace(/<w:rPr\/>|<w:rPr><\/w:rPr>/g, '').replace(/<w:pPr\/>|<w:pPr><\/w:pPr>/g, ''))
}
const W14 = 'xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml"'
const formats: Record<string, string> = {
  'a table with its own width and no borders': table,
  'a table with a style': table.replace('<w:tblPr>', '<w:tblPr><w:tblStyle w:val="TableGrid"/>').replace('</w:tblPr>', '<w:tblLook w:val="04A0"/></w:tblPr>'),
  'a paragraph mark with a format': p(run('Target'), '<w:rPr><w:b/><w:sz w:val="40"/><w:lang w:val="en-GB"/></w:rPr>'),
  'a setting that the editor does not know': p(run('Target'), '<w:suppressAutoHyphens/>'),
  'a style and a direct format': p(run('Target'), '<w:pStyle w:val="Heading1"/><w:suppressAutoHyphens/><w:spacing w:before="60" w:after="120"/><w:ind w:left="720"/><w:jc w:val="center"/><w:rPr><w:i/></w:rPr>'),
}
const rest = ['First', 'Second', 'Third'].map((text) => p(run(text)))
describe('A tracked move keeps the format of', () => {
  for (const [name, target] of Object.entries(formats)) for (const way of ['up', 'down']) it(`${name}, ${way}`, async () => {
    const at = way === 'up' ? 2 : 1, to = way === 'up' ? 0 : 2
    const body = [...rest]; body.splice(at, 0, target)
    const goal = [...rest]; goal.splice(way === 'up' ? 1 : 2, 0, target)
    const file = await fileOf(body.join('')), wrong: string[] = []
    for (const again of [false, true]) for (const [action, all, expected] of [['Accept', acceptAllRevisions, goal], ['Reject', rejectAllRevisions, body]] as const) {
      let one = await open(file)
      await change(one.editor, ...move([at], to))
      if (again) one = await open(await save(one))
      all(one.editor)
      const got = blocksOf(await save(one)), want = blocksOf(await fileOf(expected.join('')))
      got.forEach((xml, i) => { if (xml !== want[i]) wrong.push(`${action}${again ? ' after opening again' : ''}: ${xml} and not ${want[i]}`) })
      if (got.length !== want.length) wrong.push(`${action}: ${got.length} blocks`)
    }
    expect(wrong).toEqual([])
  })
})

it('A block with something that a file has one time does not get its old XML two times', async () => {
  const drawing = `<w:r><w:drawing><wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><wp:extent cx="9525" cy="9525"/><wp:docPr id="41" name="Picture"/></wp:inline></w:drawing></w:r>`
  const inside = {
    bookmark: `<w:bookmarkStart w:id="7" w:name="b"/>${run('Target')}<w:bookmarkEnd w:id="7"/>`,
    comment: `<w:commentRangeStart w:id="3"/>${run('Target')}<w:commentRangeEnd w:id="3"/><w:r><w:commentReference w:id="3"/></w:r>`,
    picture: run('Target') + drawing,
    footnote: `${run('Target')}<w:r><w:footnoteReference w:id="2"/></w:r>`,
  }
  // The editor writes a comment and a footnote at both places, also without this repair.
  const once = /<w:bookmark(?:Start|End)\b[^>]*>|<wp:docPr\b[^>]*>|w14:paraId="\w+"/g
  const paragraph = (inner: string) => `<w:p ${W14} w14:paraId="1A2B3C4D" w14:textId="77777777"><w:pPr><w:suppressAutoHyphens/></w:pPr>${inner}</w:p>`
  const wrong: string[] = []
  for (const [name, inner] of Object.entries({ ...inside, identifier: run('Target') })) for (const target of [paragraph(inner), `<w:tbl>${grid}<w:tr>${cell(paragraph(inner))}${cell('<w:p/>')}</w:tr></w:tbl>`]) for (const to of [-1, 2]) {
    const file = await open(await fileOf(rest[0]! + target + rest[1]!))
    await change(file.editor, ...move([1], to))
    const xml = xmlOf(await save(file)), found = xml.match(once) ?? [], old = xml.match(target.startsWith('<w:tbl') ? /<w:tblW w:w="4000"/g : /suppressAutoHyphens/g)
    if (old?.length !== (name === 'identifier' ? 2 : 1)) wrong.push(`${name} in ${target.slice(3, 6)}, to ${to}: old XML ${old?.length} times`)
    for (const one of new Set(found)) if (found.filter((other) => other === one).length > 1) wrong.push(`${name} in ${target.slice(3, 6)}, to ${to}: ${one}`)
  }
  expect(wrong).toEqual([])
})

it('A change after the move stays in the new place, and Reject gives back the old block', async () => {
  const styled = formats['a style and a direct format']!, changes: [string, [string, object], RegExp][] = [
    [styled, ops({ op: 'findReplace', find: 'arget', replace: 'other' }), /Tother/],
    [styled, ops({ op: 'setParagraphFormat', target: { blockIndexes: [2] }, align: 'right' }), /<w:jc w:val="right"\/>/],
    [table, ops({ op: 'findReplace', find: 'T4', replace: 'New' }), /New/],
  ]
  for (const [target, [tool, input], goal] of changes) for (const all of [acceptAllRevisions, rejectAllRevisions]) {
    const bytes = await fileOf(rest[0]! + target + rest[1]!), file = await open(bytes)
    await change(file.editor, ...move([1], 2))
    const at = shape(file.editor, false).length - 1
    await change(file.editor, tool, { ops: (input as { ops: { target?: object }[] }).ops.map((op) => (op.target ? { ...op, target: { blockIndexes: [at] } } : op)) })
    const again = await open(await save(file))
    all(again.editor)
    const got = blocksOf(await save(again))
    if (all === acceptAllRevisions) expect(got.slice(1).join()).toMatch(goal)
    else expect(got.filter((xml) => xml !== '<w:p/>' && xml !== '<w:p></w:p>')).toEqual(blocksOf(bytes))
  }
})

it('A change with no tracking after the move is not lost either', async () => {
  const old = formats['a setting that the editor does not know']!
  const edits: [string, (tr: Transaction, node: PmNode, pos: number) => unknown, RegExp][] = [
    [old, (tr, node, pos) => tr.insertText('New', pos + 1), /New/],
    [table, (tr, node, pos) => tr.insertText('New', pos + 4), /New/],
    [table, (tr, node, pos) => tr.setNodeMarkup(pos + 2, undefined, { ...node.child(0).child(0).attrs, fill: 'FF0000' }), /w:fill="FF0000"/i],
    [table, (tr, node, pos) => tr.addMark(pos + 4, pos + 6, tr.doc.type.schema.marks.bold!.create()), /<w:b\/>/],
    [table, (tr, node, pos) => tr.delete(pos + 1 + node.child(0).nodeSize, pos + node.nodeSize - 1), /^(?!.*T3)/],
  ]
  for (const [target, edit, goal] of edits) {
    const file = await open(await fileOf(rest[0]! + target + rest[1]!)), { editor } = file
    await change(editor, ...move([1], 2))
    let place = -1
    editor.state.doc.forEach((node, pos) => { if ((node.attrs.blockRevision as { kind?: string } | null)?.kind === 'ins') place = pos })
    const { tr } = editor.state
    edit(tr, editor.state.doc.nodeAt(place)!, place)
    editor.view.dispatch(tr)
    const saved = await open(await save(file))
    acceptAllRevisions(saved.editor)
    const kept = blocksOf(await save(saved))[2]
    expect(kept).toMatch(goal)
    // It is written as before: from what the editor knows.
    expect(kept).not.toMatch(/suppressAutoHyphens|<w:tblW w:w="4000"/)
  }
})

it('A decision on a moved or deleted table leaves the marks of another person in it', async () => {
  const theirs = `<w:ins w:id="91" ${ANN}>${run(' more')}</w:ins><w:del w:id="92" ${ANN}><w:r><w:delText> less</w:delText></w:r></w:del>`
  const target = `<w:tbl>${grid}<w:tr>${cell(p(run('T1') + theirs))}${cell(p(run('T2')))}</w:tr></w:tbl>`
  const file = await fileOf(rest[0]! + target + rest[1]!), wrong: string[] = []
  const marks = (bytes: Uint8Array) => (xmlOf(bytes).match(/<w:(?:ins|del) [^>]*w:author="Ann"/g) ?? []).map((mark) => mark.slice(3, 6)).join()
  for (const [name, call] of [['move up', move([1], -1)], ['move down', move([1], 2)], ['delete', remove(1)]] as const) for (const again of [false, true]) for (const mode of ['accept', 'reject'] as const) {
    let one = await open(file)
    await change(one.editor, ...call)
    if (again) one = await open(await save(one))
    // One change for each place, with the marks of the text in it, and the ones of the other person on their own.
    const own = collectRevisions(one.editor.state.doc).filter((r) => r.author === 'DSH (AI)').length
    if (own !== (name === 'delete' ? 1 : 2)) wrong.push(`${name}${again ? ' after opening again' : ''}: ${own} changes`)
    const all = await open(await save(one))
    acceptAllRevisions(all.editor)
    if (/<w:(?:ins|del) /.test(xmlOf(await save(all)))) wrong.push(`${name}: "Accept all" at once leaves a mark`)
    applyRevisionsBy(one.editor, 'DSH (AI)', mode)
    const got = marks(await save(one)), goal = name === 'delete' && mode === 'accept' ? '' : 'ins,del'
    if (got !== goal) wrong.push(`${name}, ${mode}${again ? ' after opening again' : ''}: ${got}`)
  }
  expect(wrong).toEqual([])
})

it('A move keeps a content control with no identifier in order', async () => {
  const shell = (inner: string) => `<w:sdt><w:sdtPr><w:tag w:val="a"/></w:sdtPr><w:sdtContent>${inner}</w:sdtContent></w:sdt>`
  for (const target of [shell(formats['a setting that the editor does not know']!), shell(table), shell(formats['a setting that the editor does not know']! + table)]) for (const to of [-1, 'end']) {
    const file = await open(await fileOf(rest[0]! + target + rest[1]!)), last = file.editor.state.doc.childCount - 1
    await change(file.editor, ...move(Array.from({ length: last - 1 }, (_, i) => i + 1), to === 'end' ? last : -1))
    const bytes = await save(file)
    expect(faults(xmlOf(bytes))).toEqual([])
    for (const all of [acceptAllRevisions, rejectAllRevisions]) {
      const again = await open(bytes)
      all(again.editor)
      const xml = xmlOf(await save(again))
      expect(faults(xml)).toEqual([])
      expect(xml.match(/<w:sdt>/g)?.length ?? 0).toBeLessThanOrEqual(1)
    }
  }
})

it('Only a move gets the old XML two times, and no copy does', async () => {
  for (const target of [formats['a setting that the editor does not know']!, table]) for (const how of ['no tracking', 'tracking', 'a paste']) {
    const file = await open(await fileOf(rest[0]! + target + rest[1]!)), { editor } = file, node = editor.state.doc.child(1)
    const tracking = editor.storage.trackChanges as unknown as { enabled: boolean; author: string }
    if (how !== 'no tracking') Object.assign(tracking, { enabled: true, author: 'Ann' })
    const tr = editor.state.tr.insert(editor.state.doc.content.size, node)
    editor.view.dispatch(how === 'a paste' ? tr.setMeta('paste', true).setMeta('uiEvent', 'paste') : tr)
    const copy = blocksOf(await save(file)).filter((xml) => xml.includes('T1') || xml.includes('Target'))
    expect(copy.length).toBe(2)
    // The copy is written as before: from what the editor knows.
    expect(copy[1]).not.toMatch(/suppressAutoHyphens|<w:tblW w:w="4000"/)
  }
})

it('An older change of another person stays valid', async () => {
  const older = p(`${run('Tar')}<w:ins w:id="90" ${ANN}>${run('get')}</w:ins><w:del w:id="91" ${ANN}><w:r><w:delText>old</w:delText></w:r></w:del>`)
  const moved = p(`<w:moveTo w:id="93" ${ANN}>${run('Target')}</w:moveTo>`)
  for (const target of [older, moved]) for (const gone of [true, false]) {
    const file = await open(await fileOf(p(run('First')) + target + p(run('Last'))))
    await change(file.editor, ...(gone ? remove(1) : move([1], 2)))
    const bytes = await save(file)
    expect(faults(xmlOf(bytes))).toEqual([])
    const again = await open(bytes)
    acceptAllRevisions(again.editor)
    expect(shape(again.editor, false)).toEqual(gone ? ['First', 'Last'] : ['First', 'Last', 'Target'])
  }
})

it('A word changes, and then its paragraph goes away', async () => {
  const file = await open(await fileOf(names.map(looks['paragraphs whose mark has a format']!).join('')))
  await change(file.editor, ...ops({ op: 'findReplace', find: 'lpha', replace: 'xx' }))
  await change(file.editor, ...remove(1))
  const bytes = await save(file)
  expect(faults(xmlOf(bytes))).toEqual([])
  const again = await open(bytes)
  acceptAllRevisions(again.editor)
  expect(shape(again.editor, false)).toEqual(['Title', 'Bravo', 'Gamma', 'Delta'])
})

it('A part of a control around two paragraphs can be deleted, but it cannot move alone', async () => {
  const body = p(run('First')) + control(8, p(run('One')) + p(run('Two'))) + p(run('Last'))
  await check(body, ...remove(1), ['First', 'Two', 'Last'], ['First', 'One', 'Two', 'Last'], false)
  await check(body, ...remove(2), ['First', 'One', 'Last'], ['First', 'One', 'Two', 'Last'], false)
  await check(body, ...move([1, 2], 3), ['First', 'Last', 'One', 'Two'], ['First', 'One', 'Two', 'Last'], false)
  const file = await open(await fileOf(body))
  expect(JSON.stringify(await change(file.editor, ...move([1], 3)))).toContain('Move all of them together')
  expect(shape(file.editor, false)).toEqual(['First', 'One', 'Two', 'Last'])
})
