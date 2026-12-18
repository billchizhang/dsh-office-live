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

test('Word 及 PPT 可填跨格式占位符，兼容 dotx 和 potx，不碰图片', () => {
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

test('从对话生成时先查看普通段落，按编号修改，原件保持不变',async t => {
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
  await assert.rejects(call(args),/同名/)
  await assert.rejects(call({...args,version:'old'}),/最新/)
  await assert.rejects(call({...args,output:'其他',replacements:{'slide9.9':'bad'}}),/不匹配/)
})

test('批量导入所用的接口接受大于 32 KB 的原始文件，同名不会覆盖',async t => {
  const {route,templates}=await fixture(t)
  const name='范本.docx'
  const bytes=doc('docx',{'random.bin':crypto.getRandomValues(new Uint8Array(38000))})
  const upload=()=>route(new Request('http://localhost/dsh-office-live/api',{method:'POST',headers:{'X-Office-Client':'dsh','X-Office-Session':'demo','X-Office-Template':encodeURIComponent(name)},body:bytes}))
  assert.equal((await upload()).status,200)
  assert.equal((await upload()).status,400)
  assert.deepEqual(await templates.load(name),bytes)
})

test('禁止无效文档、宏文件、跨目录和软链接，工作区内原样复制不改字节',async t=>{
  const {templates,cwd}=await fixture(t)
  const name='范本.docx'
  await assert.rejects(templates.import('../逃逸.docx',doc()),/文件名/)
  await assert.rejects(templates.import('错误.docx',doc('pptx')),/格式/)
  await assert.rejects(templates.import('无效.docx',Buffer.from('not docx')),/有效/)
  await assert.rejects(templates.import('含宏.docx',doc('docx',{'word/vbaProject.bin':new Uint8Array([2])})),/无宏/)
  await templates.import(name,doc())
  await assert.rejects(templates.create(cwd,{name,output:'../outside'}),/文件名/)
  await assert.rejects(templates.create(cwd,{name,output:'n',folder:'..'}),/工作区/)
  await symlink(templates.dir,join(cwd,'outside'),'junction')
  await assert.rejects(templates.create(cwd,{name,output:'x',folder:'outside'}),/工作区/)
  await templates.create(cwd,{name,output:'副本'})
  assert.deepEqual(await readFile(join(cwd,'副本.docx')),await templates.load(name))
  await writeFile(join(cwd,'copy.docx'),'protected')
  await assert.rejects(templates.create(cwd,{name,output:'copy'}),/同名/)
})
