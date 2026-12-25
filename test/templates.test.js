// Changed in 2026 by the fork billchizhang/dsh-office-live
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtemp, rm, readFile, writeFile, mkdir, symlink } from 'node:fs/promises'
import { strToU8, strFromU8, zipSync, unzipSync } from 'fflate'
import { Templates, renderTemplate } from '../host/templates.js'
import { definitions } from '../host/tools.js'
import { api } from '../host/index.js'

function doc(ext = 'docx', extra = {}) {
  const word = ext[0] === 'd'
  const part = word ? 'word/document.xml' : 'ppt/presentation.xml'
  const kind = word ? 'wordprocessingml' : 'presentationml'
  const mime = ext[1] === 'o' && ext[2] === 't' ? 'template' : word ? 'document' : 'presentation'
  const label = (ns, xml) => strToU8('<root xmlns:w="http://schemas.openxmlformats.org/' + ns + '/2006/main">' + xml + '</root>')
  const paragraph = '<w:p><w:r><w:t>名称 {{项</w:t></w:r><w:r><w:t>目}} · {{日期}}</w:t></w:r></w:p><w:p><w:r><w:t>原文</w:t></w:r></w:p>'
  return Buffer.from(zipSync({
    '[Content_Types].xml': strToU8('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/' + part + '" ContentType="application/vnd.openxmlformats-officedocument.' + kind + '.' + mime + '.main+xml"/></Types>'),
    '_rels/.rels': strToU8('<Relationships/>'),
    [part]: word ? label(kind, paragraph) : strToU8('<presentation/>'),
    ...(word ? { 'word/header1.xml': label(kind, paragraph) } : { 'ppt/slides/slide1.xml': label('drawingml', paragraph) }),
    'media/logo.png': new Uint8Array([1,2,3]), ...extra
  }))
}

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'dsh-templates-'))
  t.after(() => rm(root, { force: true, recursive: true }))
  const cwd = join(root, 'workspace')
  await mkdir(cwd)
  const templates = new Templates(join(root, 'private'))
  const ctx = { sessions: { get: () => ({ header: { cwd } }) } }
  return { templates, cwd, route: api(ctx, { templates }) }
}

test('Word and PowerPoint fill a placeholder that spans several formats, also in dotx and potx, and leave pictures alone', () => {
  for (const ext of ['docx', 'pptx', 'dotx', 'potx']) {
    const bytes = doc(ext)
    const result = renderTemplate('公司.' + ext, bytes, { fields: { 项目: 'A&B<样例>' } })
    assert.deepEqual(result.fields, ['项目', '日期'])
    assert.deepEqual(result.missing,['日期'])
    const out = unzipSync(result.bytes)
    for (const path of ext.startsWith('d') ? ['word/document.xml', 'word/header1.xml'] : ['ppt/slides/slide1.xml']) {
      assert.match(strFromU8(out[path]), /名称 A&amp;B&lt;样例&gt;/)
      assert.match(strFromU8(out[path]), /\{\{日期\}\}/)
    }
    assert.doesNotMatch(strFromU8(out['[Content_Types].xml']), /template.main/)
    assert.deepEqual(out['media/logo.png'],new Uint8Array([1,2,3]))
  }
})

test('The conversation looks at the plain paragraphs first and replaces them by number, and the template stays as it is',async t => {
  const { templates,cwd }=await fixture(t)
  const source = doc('pptx')
  const name = '公司年报.pptx'
  await templates.import(name,source)
  const call = async input => JSON.parse(await definitions({ templates }).find(x=>x.name==='office_template').execute(input,{agent:{session:{id:'example',header:{cwd}}}}))
  assert.equal((await call({action:'list'}))[0].name,name)
  const {slots,version}=await call({action:'inspect', name})
  assert.equal(slots[0].id,'slide1.2')
  const args={action:'create',name,version,output:'年报',replacements:{'slide1.2':'新文字'}}
  assert.equal((await call(args)).path,'年报.pptx')
  const file=await readFile(join(cwd,'年报.pptx'))
  assert.match(strFromU8(unzipSync(file)['ppt/slides/slide1.xml']),/新文字/)
  assert.deepEqual(await templates.load(name),source)
  await assert.rejects(call(args), { key: 'file.exists' })
  await assert.rejects(call({...args,version:'old'}), { key: 'template.version' })
  await assert.rejects(call({...args,output:'其他',replacements:{'slide9.9':'bad'}}), { key: 'template.mismatch' })
})

test('The import accepts a file of more than 32 KB, and never replaces a template with the same name',async t => {
  const {route,templates}=await fixture(t)
  const name='范本.docx'
  const bytes=doc('docx',{'random.bin':crypto.getRandomValues(new Uint8Array(38000))})
  const upload=()=>route(new Request('http://localhost/dsh-office-live/api',{method:'POST',headers:{'X-Office-Client':'dsh','X-Office-Session':'demo','X-Office-Template':encodeURIComponent(name)},body:bytes}))
  assert.equal((await upload()).status,200)
  assert.equal((await upload()).status,400)
  assert.deepEqual(await templates.load(name),bytes)
})

test('An invalid document, a macro file, another folder and a link are refused, and a plain copy in the workspace has the same bytes',async t=>{
  const {templates,cwd}=await fixture(t)
  const name='范本.docx'
  await assert.rejects(templates.import('../逃逸.docx',doc()), { key: 'template.name' })
  await assert.rejects(templates.import('错误.docx',doc('pptx')), { key: 'template.format' })
  await assert.rejects(templates.import('无效.docx',Buffer.from('not docx')), { key: 'template.invalid' })
  await assert.rejects(templates.import('含宏.docx',doc('docx',{'word/vbaProject.bin':new Uint8Array([2])})), { key: 'template.invalid' })
  await templates.import(name,doc())
  await assert.rejects(templates.create(cwd,{name,output:'../outside'}), { key: 'template.name' })
  await assert.rejects(templates.create(cwd,{name,output:'n',folder:'..'}), { key: 'path.outside' })
  await symlink(templates.dir,join(cwd,'outside'),'junction')
  await assert.rejects(templates.create(cwd,{name,output:'x',folder:'outside'}), { key: 'path.outside' })
  await templates.create(cwd,{name,output:'副本'})
  assert.deepEqual(await readFile(join(cwd,'副本.docx')),await templates.load(name))
  await writeFile(join(cwd,'copy.docx'),'protected')
  await assert.rejects(templates.create(cwd,{name,output:'copy'}), { key: 'file.exists' })
})
