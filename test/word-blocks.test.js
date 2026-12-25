import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DOMParser } from '@xmldom/xmldom'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { markBlock, unmarkBlock } from '../scripts/dsh-block-marks.ts'
import { repairWordBlocks } from '../scripts/desktop-engine.mjs'

const by = ' w:id="0" w:author="A &gt; B" w:date="2026-01-01T00:00:00Z"'
const ann = 'w:id="9" w:author="Ann" w:date="2025-01-01T00:00:00Z"'
const run = text => `<w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">${text}</w:t></w:r>`
const p = (inner, props = '') => `<w:p>${props && `<w:pPr>${props}</w:pPr>`}${inner}</w:p>`
const field = '<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>'
const cell = inner => `<w:tc><w:tcPr><w:tcW w:w="0" w:type="auto"/></w:tcPr>${inner}</w:tc>`
const table = `<w:tbl><w:tblPr/><w:tblGrid><w:gridCol/></w:tblGrid><w:tr>${cell(p(run('One')))}</w:tr><w:tr><w:trPr><w:cantSplit/></w:trPr>${cell(p(run('Two')))}</w:tr></w:tbl>`
const shape = '<w:r><w:pict><v:shape><v:textbox><w:txbxContent><w:p><w:r><w:t>In the shape</w:t></w:r></w:p></w:txbxContent></v:textbox></v:shape></w:pict></w:r>'

const texts = {
  'text': p(run('Text')),
  'text with properties': p(run('Text'), '<w:jc w:val="center"/><w:rPr><w:b/></w:rPr>'),
  'empty properties': `<w:p><w:pPr/>${run('Text')}</w:p>`,
  'link': p(`<w:hyperlink w:anchor="x">${run('Link')}</w:hyperlink>`),
  'bookmark': p(`<w:bookmarkStart w:id="1" w:name="b"/>${run('Text')}<w:bookmarkEnd w:id="1"/>`)
}
const others = {
  'empty': '<w:p/>',
  'empty with an identifier': '<w:p w:rsidR="00AA"/>',
  'page break before': '<w:p><w:pPr><w:pageBreakBefore/></w:pPr></w:p>',
  'field': p(run('Page ') + field),
  'simple field': p(`<w:fldSimple w:instr=" PAGE ">${run('3')}</w:fldSimple>`),
  'equation': p('<m:oMathPara><m:oMath><m:r><m:t>x</m:t></m:r></m:oMath></m:oMathPara>'),
  'picture': p('<w:r><w:drawing><wp:inline/></w:drawing></w:r>'),
  'shape with text': p(shape),
  'end of a section': p(run('Text'), '<w:jc w:val="center"/><w:sectPr><w:pgSz w:w="1"/></w:sectPr>'),
  table,
  'table in a table': `<w:tbl><w:tblPr/><w:tr>${cell(table + '<w:p></w:p>')}</w:tr></w:tbl>`
}
const control = inner => `<w:sdt><w:sdtPr><w:id w:val="5"/></w:sdtPr><w:sdtContent>${inner}</w:sdtContent></w:sdt>`

const fail = message => { throw Error(message) }
const parse = xml => new DOMParser({ errorHandler: { warning: fail, error: fail, fatalError: fail } })
  .parseFromString(`<root xmlns:w="w" xmlns:m="m" xmlns:v="v" xmlns:wp="wp">${xml}</root>`, 'text/xml')

// No mark is around a block, and no normal text is in a deletion.
function valid(xml, kind) {
  const root = parse(xml).documentElement
  for (const mark of Array.from(root.getElementsByTagName(`w:${kind}`))) {
    for (const child of Array.from(mark.childNodes)) assert.ok(!['w:p', 'w:tbl', 'w:tr', 'w:sdt'].includes(child.nodeName), child.nodeName)
  }
  const outside = xml.replace(/<w:txbxContent>.*?<\/w:txbxContent>/g, '')
  if (kind === 'del') assert.doesNotMatch(outside, /<w:(?:t|instrText)[\s>]/)
  else assert.doesNotMatch(outside, /<w:del(?:Text|InstrText)[\s>]/)
  const inner = Array.from(root.getElementsByTagName('w:p')).filter(node => node.parentNode.nodeName !== 'w:txbxContent')
  for (const node of [...inner, ...Array.from(root.getElementsByTagName('w:tr'))]) {
    const props = Array.from(node.childNodes).find(child => child.nodeName === (node.nodeName === 'w:tr' ? 'w:trPr' : 'w:pPr'))
    const holder = node.nodeName === 'w:tr' ? props : Array.from(props.childNodes).find(child => child.nodeName === 'w:rPr')
    assert.equal(Array.from(holder.childNodes).filter(child => child.nodeName === `w:${kind}`).length, 1, node.nodeName)
  }
}

for (const kind of ['ins', 'del']) {
  test(`Each kind of block gets the marks that Word knows (${kind})`, () => {
    for (const [name, xml] of Object.entries({ ...texts, ...others, control: control(texts.text + '<w:p/>') })) {
      const marked = markBlock(xml, kind, by)
      assert.ok(marked, name)
      valid(marked, kind)
      assert.equal(markBlock(marked, kind, by), marked, name + ', a second time')
    }
  })

  test(`A block with one mark on all its parts is read as one change (${kind})`, () => {
    for (const [name, xml] of Object.entries(others)) {
      const { xml: plain, revision } = unmarkBlock(markBlock(xml, kind, by))
      assert.equal(plain, xml.replace(/^(<w:p[^>]*)\/>$/, '$1></w:p>'), name)
      assert.deepEqual(revision, { kind, author: 'A > B', date: '2026-01-01T00:00:00Z', id: '0' }, name)
    }
    // The editor shows the marks of these on their text.
    for (const xml of Object.values(texts)) assert.equal(unmarkBlock(markBlock(xml, kind, by)), null)
  })
}

test('A block with a part of another change, or with no mark on one part, is not one change', () => {
  const marked = markBlock(others.table, 'del', by)
  assert.equal(unmarkBlock(others.table), null)
  assert.equal(unmarkBlock(marked.replace(/w:author="A &gt; B"/, 'w:author="Ann"')), null)
  assert.equal(unmarkBlock(marked.replace(/<w:trPr>.*?<\/w:trPr>/, '')), null)
  assert.equal(unmarkBlock(marked.replace('</w:p>', run('new') + '</w:p>')), null)
  assert.equal(unmarkBlock(p(field + `<w:del ${ann}>${run('a').replaceAll('w:t', 'w:delText')}</w:del>`)), null)
})

test('An older change of another person stays', () => {
  const older = p(`${run('a')}<w:ins ${ann}>${run('b')}</w:ins><w:del ${ann}><w:r><w:delText>c</w:delText></w:r></w:del>${field}`)
  const gone = markBlock(older, 'del', by)
  assert.ok(gone.includes(`<w:ins ${ann}><w:del${by}>`))
  assert.ok(gone.includes(`<w:del ${ann}><w:r><w:delText>c</w:delText></w:r></w:del>`))
  assert.equal(unmarkBlock(gone).xml, older)
  const moved = markBlock(older, 'ins', by)
  assert.ok(moved.includes(`<w:ins${by}><w:del ${ann}>`))
  valid(gone, 'del')
  parse(moved)
})

test('The halves of a control around more than one block stay outside the marks', () => {
  const open = control('').replace('</w:sdtContent></w:sdt>', ''), close = '</w:sdtContent></w:sdt>'
  const first = markBlock(open + texts.text, 'del', by), last = markBlock(texts.text + close, 'del', by)
  assert.ok(first.startsWith(open + '<w:p>'))
  assert.ok(last.endsWith('</w:p>' + close))
  valid(first + last, 'del')
  assert.equal(markBlock('<w:altChunk/>', 'del', by), null)
  assert.equal(markBlock('<w:p><w:r>', 'del', by), null)
})

// The files that the patch expects, made from the patch itself.
async function engine(t) {
  const root = await mkdtemp(join(tmpdir(), 'office-word-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const patch = (await readFile(new URL('../scripts/word-blocks.patch', import.meta.url), 'utf8')).replaceAll('\r\n', '\n')
  const files = {}
  for (const part of patch.split(/^diff --git /m).slice(1)) {
    const name = /^--- a\/(.+)$/m.exec(part)[1]
    files[name] = part.split(/^@@ .*\n/m).slice(1).map(hunk => hunk.split('\n').filter(line => /^[ -]/.test(line)).map(line => line.slice(1) + '\n').join('')).join('// other code\n')
    await mkdir(dirname(join(root, name)), { recursive: true })
    await writeFile(join(root, name), files[name])
  }
  const read = async () => Object.fromEntries(await Promise.all(Object.keys(files).map(async name => [name, await readFile(join(root, name), 'utf8')])))
  return { root, files, read }
}

test('The repair changes each place one time, and a second setup changes nothing', async t => {
  const { root, files, read } = await engine(t)
  repairWordBlocks(root)
  const repaired = await read()
  for (const name of Object.keys(files)) assert.notEqual(repaired[name], files[name], name)
  assert.equal(await readFile(join(root, 'packages/docx-engine/src/dsh-block-marks.ts'), 'utf8'),
    await readFile(new URL('../scripts/dsh-block-marks.ts', import.meta.url), 'utf8'))
  repairWordBlocks(root)
  assert.deepEqual(await read(), repaired)
})

test('Another version of the editor stops the setup, and no file changes', async t => {
  const { root, files, read } = await engine(t)
  const last = Object.keys(files).at(-1)
  files[last] = files[last].replace(/\S+/g, 'other')
  await writeFile(join(root, last), files[last])
  assert.throws(() => repairWordBlocks(root), { name: 'Error', key: 'setup.blocks' })
  assert.deepEqual(await read(), files)
})
