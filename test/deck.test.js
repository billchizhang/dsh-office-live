// Tests of the comparison of two presentations and of the way back of single slides. They need no editor.
import test from 'node:test'
import assert from 'node:assert/strict'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { compareDecks, fingerprint, putBack, slideState } from '../host/deck.js'
import { add, change, drop, edit, example, kindOf, link, linksOf, main, mainLinks, order, picture, put, relations, remove, sections, slideAt, title, types } from './deck.js'

// An own way to read a presentation, so that no fault of host/deck.js can hide itself.
function look(bytes) {
  const parts = unzipSync(bytes)
  const text = name => strFromU8(parts[name])
  const links = name => Object.fromEntries([...(parts[linksOf(name)] ? text(linksOf(name)) : '').matchAll(/<Relationship [^>]*>/g)].map(([tag]) => {
    const [id, kind, target, mode] = ['Id', 'Type', 'Target', 'TargetMode'].map(key => RegExp(` ${key}="([^"]*)"`).exec(tag)?.[1])
    return [id, { kind: kind.split('/').at(-1), target: mode ? target : new URL(target, 'file:///' + name).pathname.slice(1), outside: !!mode }]
  }))
  const ids = new Map([...text(main).matchAll(/<p:sldId id="(\d+)" r:id="(\w+)"\/>/g)].map(([, id, own]) => [Number(id), links(main)[own].target]))
  const numbers = new Map([...ids].map(([id, name]) => [name, id]))
  // The content of a slide with all that belongs to it, but with no name of a part.
  const tree = (name, seen = []) => [Buffer.from(parts[name]).toString('base64'), name.split('.').at(-1), Object.entries(links(name)).sort().map(([id, { kind, target, outside }]) => [id, kind,
    outside || !parts[target] ? target : kind === 'slide' ? numbers.get(target) : /Layout|Master|theme/.test(kind) || seen.includes(target) ? target : tree(target, [...seen, name])])]
  return { parts, text, links, ids, order: [...ids.keys()], tree: id => tree(ids.get(id)),
    sections: () => [...text(main).matchAll(/<p14:section .*?<\/p14:section>/g)].map(([part]) => [...part.matchAll(/<p14:sldId id="(\d+)"\/>/g)].map(match => Number(match[1]))) }
}

// Each link has its target, each part has a use and a type, and each type has its part.
function sound(bytes) {
  const { parts, text, links, ids, order } = look(bytes)
  const used = ['']
  for (const name of used) for (const [id, { target, outside }] of Object.entries(name ? links(name) : { root: { target: main }, core: { target: 'docProps/core.xml' }, app: { target: 'docProps/app.xml' } })) {
    if (outside) continue
    assert.ok(parts[target], `${name} ${id} leads to ${target}, which is not there`)
    if (!used.includes(target)) used.push(target)
  }
  const names = Object.keys(parts).filter(name => name !== types && !name.endsWith('.rels'))
  assert.deepEqual(names.filter(name => !used.includes(name)), [], 'parts with no use')
  assert.deepEqual(Object.keys(parts).filter(name => name.endsWith('.rels') && name !== '_rels/.rels' && !parts[name.replace('_rels/', '').slice(0, -5)]), [], 'links with no part')
  const known = [...text(types).matchAll(/PartName="\/([^"]*)"/g)].map(match => match[1])
  assert.deepEqual(known.filter(name => !parts[name]), [], 'types with no part')
  assert.equal(new Set(known).size, known.length, 'a part has two types')
  for (const name of names) assert.ok(known.includes(name) || text(types).includes(`Extension="${name.split('.').at(-1)}"`), name + ' has no type')
  assert.equal(new Set(order).size, order.length)
  assert.equal(new Set(ids.values()).size, order.length)
  for (const name of ids.values()) for (const [, id] of text(name).matchAll(/ r:(?:id|embed|link)="(\w+)"/g)) assert.ok(links(name)[id], `${name} uses ${id}`)
}

// The slides `ids` are as in the copy, and each other part of the draft has the same bytes and the same name.
function restored(result, now, before, ids) {
  sound(result)
  const [a, b, c] = [result, now, before].map(look)
  for (const id of ids) assert.deepEqual(a.tree(id), c.tree(id), 'slide ' + id + ' is as in the copy')
  for (const id of b.order.filter(id => !ids.includes(id) && a.order.includes(id))) {
    assert.equal(a.ids.get(id), b.ids.get(id))
    assert.deepEqual(a.tree(id), b.tree(id), 'slide ' + id + ' did not change')
  }
  for (const name of Object.keys(b.parts).filter(name => !/^ppt\/(?:slides|notesSlides|charts|embeddings|media|comments)\/|presentation\.xml|Content_Types/.test(name))) {
    assert.deepEqual(a.parts[name], b.parts[name], name + ' did not change')
  }
  return a
}

const nothing = { slides: [], order: false, shared: [], other: [] }
const row = (id, place, more) => ({ id, place, state: 'changed', elements: [], gone: [], notes: false, slide: false, ...more })
function found(before, after) {
  const { after: sums, ...result } = compareDecks(before, after)
  assert.deepEqual(sums, slideState(after))
  return result
}
const refused = key => error => error.key === key

test('Equal presentations have no change, also after a new compression and with folders in the package', () => {
  assert.deepEqual(found(example, example), nothing)
  assert.deepEqual(found(example, change(example, put('ppt/slides/', new Uint8Array()))), nothing)
})

test('The checksum of a file is the same as long as no part changed, for a file of each size', () => {
  const parts = unzipSync(example), packed = options => Buffer.from(zipSync(parts, options))
  const same = [example, packed({ level: 0 }), packed({ level: 9, mtime: new Date(2020, 1, 1) }), change(example, put('ppt/slides/', new Uint8Array())),
    Buffer.from(zipSync(Object.fromEntries(Object.entries(parts).reverse()))), new Uint8Array(packed())]
  for (const [i, data] of same.entries()) {
    if (i) assert.notDeepEqual(Buffer.from(data), example)
    assert.equal(fingerprint(data), fingerprint(example), i)
  }
  const [content, renamed] = [change(example, title(2, 'New')), change(example, put('new.xml', parts[slideAt(2)]))]
  const others = [content, renamed, change(example, remove(slideAt(2))), Buffer.from('text'), Buffer.from('other'), Buffer.alloc(0), example.subarray(0, 500), example.subarray(500)]
  const sums = [example, ...others].map(fingerprint)
  assert.equal(new Set(sums).size, sums.length)
})

test('A changed text is found with the ID of its element, before and after the editor gives it a new ID', () => {
  assert.deepEqual(found(example, change(example, title(2, 'New'))), { ...nothing, slides: [row(257, 2, { elements: ['e_2'] })] })
  const guid = '<a:extLst><a:ext uri="{FF2B5EF4-FFF2-40B4-BE49-F238E27FC236}"><a16:creationId xmlns:a16="http://schemas.microsoft.com/office/drawing/2014/main" id="{90C6F006-8910-443E-AAB2-8CD2EC256C52}"/></a:ext></a:extLst></p:cNvPr>'
  const once = change(example, title(2, 'New'), edit(slideAt(2), '</p:cNvPr><p:cNvSpPr/>', guid + '<p:cNvSpPr/>'))
  assert.deepEqual(found(example, once).slides, [row(257, 2, { elements: ['e_90c6f006'] })])
  const twice = change(once, edit(slideAt(2), 'x="838200"', 'x="900000"'), title(5, 'Film'))
  assert.deepEqual(found(once, twice).slides, [row(257, 2, { elements: ['e_5a3c1e70'] }), row(260, 5, { elements: ['e_2'] })])
})

test('New and deleted elements are found, and an element in a new group is not deleted', () => {
  const box = strFromU8(unzipSync(example)[slideAt(6)]).match(/<p:sp>(?:(?!<p:sp>).)*Invitation.*?<\/p:sp>/)[0]
  const added = change(example, edit(slideAt(7), '</p:spTree>', box.replace('id="4" name="Invitation"', 'id="9" name="Box"') + '</p:spTree>'))
  assert.deepEqual(found(example, added).slides, [row(262, 7, { elements: ['e_9'] })])
  assert.deepEqual(found(added, example).slides, [row(262, 7, { gone: ['Box'] })])
  // The editor gives the number of a deleted element to the next new one.
  const other = change(added, edit(slideAt(7), 'name="Box"', 'name="Other box"'))
  assert.deepEqual(found(added, other).slides, [row(262, 7, { elements: ['e_9'], gone: ['Box'] })])
  const group = change(added, edit(slideAt(7), box.replace('id="4" name="Invitation"', 'id="9" name="Box"'),
    all => '<p:grpSp><p:nvGrpSpPr><p:cNvPr id="10" name="Group"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>' + all + '</p:grpSp>'))
  assert.deepEqual(found(added, group).slides, [row(262, 7, { elements: ['e_10'] })])
  assert.deepEqual(found(group, added).slides, [row(262, 7, { elements: ['e_9'], gone: ['Group'] })])
})

test('Two elements with the same number are both compared', () => {
  const twins = change(example, edit(slideAt(7), 'id="3" name="Text"', 'id="2" name="Title"'))
  assert.deepEqual(found(twins, change(twins, title(7, 'New'))).slides, [row(262, 7, { elements: ['e_2'] })])
  assert.deepEqual(found(twins, change(twins, title(7, 'New'), edit(slideAt(7), 'Tools: 800', 'Tools: 900'))).slides, [row(262, 7, { elements: ['e_2', 'e_2'] })])
})

test('A chart or a picture with new content is a change of its element, also when the slide has the same bytes', () => {
  assert.deepEqual(found(example, change(example, edit('ppt/charts/chart1.xml', '<c:v>12</c:v>', '<c:v>13</c:v>'))).slides, [row(259, 4, { elements: ['e_4'] })])
  assert.deepEqual(found(example, change(example, put('ppt/embeddings/Microsoft_Excel_Sheet1.xlsx', picture))).slides, [row(259, 4, { elements: ['e_4'] })])
  assert.deepEqual(found(example, change(example, put('ppt/media/image1.png', picture))).slides, [row(257, 2, { elements: ['e_5a3c1e70'] }), row(263, 8, { elements: ['e_4'] })])
})

test('New and deleted slides are found with their place, and they are no new order', () => {
  assert.deepEqual(found(example, change(example, add(9, 264, 258))), { ...nothing, slides: [row(264, 4, { state: 'new' })] })
  assert.deepEqual(found(example, change(example, drop(7))), { ...nothing, slides: [row(262, 7, { state: 'deleted' })] })
  // The editor gives the number of the deleted last slide to the next new one.
  assert.deepEqual(found(example, change(example, drop(8), add(8, 263, 262))).slides.map(({ id, state }) => [id, state]), [[263, 'changed']])
})

test('A new order is found, also when a slide only goes to another section', () => {
  assert.deepEqual(found(example, change(example, order(263, 256, 257, 258, 259, 260, 261, 262))), { ...nothing, order: true })
  const parted = change(example, sections(['One', 256, 257, 258, 259], ['Two', 260, 261, 262, 263]))
  assert.deepEqual(found(parted, change(parted, sections(['One', 256, 257, 258], ['Two', 259, 260, 261, 262, 263]))), { ...nothing, order: true })
  assert.deepEqual(found(parted, change(parted, drop(7))), { ...nothing, slides: [row(262, 7, { state: 'deleted' })] })
})

test('Changed notes are found, and the first notes of a presentation change nothing else', () => {
  assert.deepEqual(found(example, change(example, edit('ppt/notesSlides/notesSlide1.xml', 'Say', 'Tell'))), { ...nothing, slides: [row(258, 3, { notes: true })] })
  const none = change(example, edit(linksOf(slideAt(3)), /<Relationship [^>]*notesSlide"[^>]*>/, ''), edit(main, /<p:notesMasterIdLst>.*<\/p:notesMasterIdLst>/, ''),
    edit(mainLinks, /<Relationship [^>]*notesMaster"[^>]*>/, ''), ...['notesSlides/notesSlide1', 'notesMasters/notesMaster1', 'theme/theme2']
      .flatMap(name => [edit(types, RegExp(`<Override PartName="/ppt/${name}\\.xml"[^>]*>`), ''), remove(`ppt/${name}.xml`), remove(linksOf(`ppt/${name}.xml`))]))
  sound(none)
  assert.deepEqual(found(none, example), { ...nothing, slides: [row(258, 3, { notes: true })] })
})

test('A change of the full slide is found: background, animation, transition, layout, comments, and the order of elements', () => {
  for (const [number, step] of [
    [2, edit(slideAt(2), '<p:cSld>', '<p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="FFEECC"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>')],
    [6, edit(slideAt(6), 'dur="500"', 'dur="900"')],
    [8, edit(slideAt(8), '<p:fade/>', '<p:push/>')],
    [7, edit(slideAt(7), '<p:sld ', '<p:sld show="0" ')],
    [7, edit(linksOf(slideAt(7)), 'slideLayout2', 'slideLayout1')],
    [7, edit(slideAt(7), /(<p:sp>.*?<\/p:sp>)(<p:sp>.*?<\/p:sp>)/, '$2$1')]
  ]) assert.deepEqual(found(example, change(example, step)), { ...nothing, slides: [row(255 + number, number, { slide: true })] })
  const comment = change(example, put('ppt/comments/comment1.xml', '<p:cmLst xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cm authorId="0" idx="1"/></p:cmLst>'),
    kindOf('ppt/comments/comment1.xml', 'comments'), link(slideAt(7), 'rId2', 'comments', '../comments/comment1.xml'))
  assert.deepEqual(found(example, comment), { ...nothing, slides: [row(262, 7, { slide: true })] })
})

test('A slide with a link to a deleted slide is a changed slide', () => {
  assert.deepEqual(found(example, change(example, drop(6))).slides, [row(256, 1, { elements: ['e_4'] }), row(261, 6, { state: 'deleted' })])
})

test('A changed layout, master, or theme is found with the slides that use it', () => {
  const all = [256, 257, 258, 259, 260, 261, 262, 263]
  for (const [name, kind, slides] of [
    ['ppt/slideLayouts/slideLayout1.xml', 'layout', [256]],
    ['ppt/slideLayouts/slideLayout2.xml', 'layout', all.slice(1)],
    ['ppt/slideMasters/slideMaster1.xml', 'master', all],
    ['ppt/notesMasters/notesMaster1.xml', 'master', [258]],
    ['ppt/theme/theme1.xml', 'theme', all],
    ['ppt/theme/theme2.xml', 'theme', [258]]
  ]) assert.deepEqual(found(example, change(example, edit(name, /name="([^"]+)"/, 'name="$1 2"'))), { ...nothing, shared: [{ kind, part: name, slides }] })
  const logo = change(example, put('ppt/media/logo.png', picture), link('ppt/slideMasters/slideMaster1.xml', 'rId9', 'image', '../media/logo.png'))
  assert.deepEqual(found(logo, change(logo, put('ppt/media/logo.png', Uint8Array.of(1)))), { ...nothing, shared: [{ kind: 'master', part: 'ppt/slideMasters/slideMaster1.xml', slides: all }] })
  const more = change(example, put('ppt/slideLayouts/slideLayout3.xml', unzipSync(example)['ppt/slideLayouts/slideLayout2.xml']), kindOf('ppt/slideLayouts/slideLayout3.xml', 'slideLayout'),
    link('ppt/slideMasters/slideMaster1.xml', 'rId4', 'slideLayout', '../slideLayouts/slideLayout3.xml'))
  assert.deepEqual(found(example, more).shared.map(({ part, slides }) => [part, slides.length]), [['ppt/slideLayouts/slideLayout3.xml', 0], ['ppt/slideMasters/slideMaster1.xml', 8]])
  assert.deepEqual(found(more, example).shared.map(({ part }) => part), ['ppt/slideLayouts/slideLayout3.xml', 'ppt/slideMasters/slideMaster1.xml'])
})

test('Each other change of the file is reported, also of an unknown part', () => {
  const unknown = change(example, put('custom/unknown.bin', picture))
  for (const [before, after] of [[example, unknown], [unknown, example], [unknown, change(unknown, put('custom/unknown.bin', Uint8Array.of(1)))]]) {
    assert.deepEqual(found(before, after), { ...nothing, other: ['other'] })
  }
  const font = change(example, edit(main, '</p:presentation>', '<p:embeddedFontLst/></p:presentation>'))
  for (const [kind, before, step] of [
    ['size', example, edit(main, 'cx="12192000"', 'cx="9144000"')],
    ['fonts', font, edit(main, '<p:embeddedFontLst/>', '')],
    ['sections', example, sections(['One', 256, 257, 258, 259, 260, 261, 262, 263])],
    ['other', example, edit(main, '</p:presentation>', '<p:custShowLst/></p:presentation>')],
    ['other', example, edit(main, '<p:presentation ', '<p:presentation firstSlideNum="5" ')],
    ['other', example, edit('ppt/presProps.xml', '/>', ' x="1"/>')],
    ['other', example, edit('docProps/core.xml', 'Harbor', 'Other')],
    ['other', example, edit(types, 'presProps+xml', 'other+xml')],
    ['other', example, link(main, 'rId50', 'customXml', '../custom/none.xml')]
  ]) assert.deepEqual(found(before, change(before, step)), { ...nothing, other: [kind] })
})

test('An unknown part that belongs to a slide is a change of this slide', () => {
  const own = change(example, put('custom/unknown.bin', picture), link(slideAt(7), 'rId7', 'unknown', '../../custom/unknown.bin'))
  assert.deepEqual(found(example, own), { ...nothing, slides: [row(262, 7, { slide: true })] })
  assert.deepEqual(found(own, change(own, put('custom/unknown.bin', Uint8Array.of(1)))), { ...nothing, slides: [row(262, 7, { slide: true })] })
})

test('A new table style or comment author changes nothing that was there, but a change of an old one does', () => {
  const styles = 'ppt/tableStyles.xml', authors = 'ppt/commentAuthors.xml'
  const one = change(example, edit(styles, '/>', '><a:tblStyle styleId="{1}" styleName="One"/></a:tblStyleLst>'),
    put(authors, '<p:cmAuthorLst xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cmAuthor id="0" name="A" lastIdx="1"/></p:cmAuthorLst>'),
    kindOf(authors, 'commentAuthors'), link(main, 'rId60', 'commentAuthors', 'commentAuthors.xml'))
  assert.deepEqual(found(example, one), nothing)
  const two = change(one, edit(styles, '</a:tblStyleLst>', '<a:tblStyle styleId="{2}" styleName="Two"/></a:tblStyleLst>'),
    edit(authors, 'lastIdx="1"/>', 'lastIdx="2"/><p:cmAuthor id="1" name="B" lastIdx="1"/>'))
  assert.deepEqual(found(one, two), nothing)
  assert.deepEqual(found(two, one), { ...nothing, other: ['other'] })
  assert.deepEqual(found(one, change(one, edit(styles, 'One', 'Uno'))), { ...nothing, other: ['other'] })
  assert.deepEqual(found(one, change(one, edit(authors, 'name="A"', 'name="B"'))), { ...nothing, other: ['other'] })
})

test('Other prefixes for the same XML are no change', () => {
  // The editor writes the usual prefixes when it saves a file that has others.
  const names = [slideAt(1), slideAt(4), slideAt(7), 'ppt/notesSlides/notesSlide1.xml', 'ppt/slideLayouts/slideLayout2.xml', 'ppt/slideMasters/slideMaster1.xml', main]
  const odd = change(example, ...names.map(name => edit(name, /[^]*/, text => text.replace(/(<\/?)p:/g, '$1ns0:').replace('xmlns:p=', 'xmlns:ns0='))))
  assert.deepEqual(found(odd, example), nothing)
  assert.deepEqual(found(odd, change(example, title(4, 'New'))), { ...nothing, slides: [row(259, 4, { elements: ['e_2'] })] })
})

test('The checksum of a slide has all that belongs to it, and no name of a part', () => {
  const sums = bytes => Object.fromEntries(slideState(bytes).map(({ id, sum }) => [id, sum]))
  const first = sums(example)
  assert.deepEqual(slideState(change(example, order(263, 256, 257, 258, 259, 260, 261, 262))).map(({ id }) => id), [263, 256, 257, 258, 259, 260, 261, 262])
  const differs = step => { const next = sums(change(example, step)); return Object.keys(next).filter(id => next[id] !== first[id]) }
  assert.deepEqual(differs(title(2, 'New')), ['257'])
  assert.deepEqual(differs(edit('ppt/notesSlides/notesSlide1.xml', 'Say', 'Tell')), ['258'])
  assert.deepEqual(differs(put('ppt/embeddings/Microsoft_Excel_Sheet1.xlsx', picture)), ['259'])
  assert.deepEqual(differs(put('ppt/media/media1.mp4', picture)), ['260'])
  assert.deepEqual(differs(edit(linksOf(slideAt(7)), 'slideLayout2', 'slideLayout1')), ['262'])
  const renamed = change(example, parts => put('ppt/charts/chart7.xml', parts['ppt/charts/chart1.xml'])(parts), parts => put(linksOf('ppt/charts/chart7.xml'), parts[linksOf('ppt/charts/chart1.xml')])(parts),
    edit(types, 'chart1.xml', 'chart7.xml'), remove('ppt/charts/chart1.xml'), remove(linksOf('ppt/charts/chart1.xml')), edit(linksOf(slideAt(4)), 'chart1', 'chart7'))
  assert.deepEqual(sums(renamed), first)
})

test('A file that is no safe presentation is refused', () => {
  for (const bytes of [new Uint8Array(), strToU8('no package'), example.subarray(0, 5000), change(example, remove(main)), change(example, remove(types)),
    change(example, put('../outside.xml', 'x')), change(example, put('/ppt/x.xml', 'x')), change(example, put('ppt\\x.xml', 'x')),
    change(example, put(mainLinks, '<Relationships')), change(example, edit(main, '<p:presentation ', '<!DOCTYPE x [<!ENTITY e SYSTEM "file:///etc/hosts">]><p:presentation '))]) {
    for (const run of [() => slideState(bytes), () => compareDecks(example, bytes), () => compareDecks(bytes, example)]) assert.throws(run, refused('deck.invalid'))
  }
  assert.throws(() => slideState(change(example, parts => { for (let i = 0; i < 4600; i++) parts['x/' + i] = new Uint8Array() })), refused('deck.size'))
  assert.throws(() => slideState(change(example, put('big.xml', new Uint8Array(49 * 1024 * 1024)))), refused('deck.size'))
  assert.throws(() => slideState(new Uint8Array(129 * 1024 * 1024)), refused('deck.size'))
  assert.throws(() => slideState(change(example, ...[1, 2, 3].map(i => put(`big${i}.bin`, new Uint8Array(86 * 1024 * 1024))))), refused('deck.size'))
})

test('Each kind of slide goes back with all its parts, and all other slides keep their bytes', () => {
  const steps = {
    1: [title(1, 'New'), edit(linksOf(slideAt(1)), 'slide6', 'slide3')],
    2: [title(2, 'New'), put('ppt/media/image3.png', picture), edit(linksOf(slideAt(2)), 'image1', 'image3')],
    3: [edit('ppt/notesSlides/notesSlide1.xml', 'Say', 'Tell')],
    4: [edit('ppt/charts/chart1.xml', '<c:v>12</c:v>', '<c:v>13</c:v>'), put('ppt/embeddings/Microsoft_Excel_Sheet1.xlsx', picture)],
    5: [edit(slideAt(5), /<p:pic>.*<\/p:pic>/, ''), edit(linksOf(slideAt(5)), /<Relationship Id="rId[234]".*(?=<\/Rel)/, ''), remove('ppt/media/media1.mp4'), remove('ppt/media/image2.png')],
    6: [edit(slideAt(6), /<p:timing>.*<\/p:timing>/, '')],
    7: [edit(linksOf(slideAt(7)), 'slideLayout2', 'slideLayout1')],
    8: [edit(slideAt(8), /<p:transition>.*<\/p:transition>/, '')]
  }
  for (const [number, list] of Object.entries(steps)) {
    const id = 255 + Number(number), after = change(example, ...list), batch = compareDecks(example, after)
    assert.deepEqual(batch.slides.map(slide => slide.id), [id])
    assert.deepEqual(restored(putBack(after, example, batch), after, example, [id]).order, look(example).order)
    // A later change of another slide stays.
    const other = Number(number) % 8 + 1, now = change(after, title(other, 'Later'))
    const result = restored(putBack(now, example, batch), now, example, [id])
    assert.match(result.text(slideAt(other)), /<a:t>Later<\/a:t>/)
  }
})

test('A new slide goes away with the parts that only it uses', () => {
  const after = change(example, add(9, 264, 258), put('ppt/media/image3.png', picture), link(slideAt(9), 'rId2', 'image', '../media/image3.png'), link(slideAt(9), 'rId3', 'image', '../media/image1.png'))
  const batch = compareDecks(example, after), result = restored(putBack(after, example, batch), after, example, [])
  assert.deepEqual(result.order, look(example).order)
  assert.deepEqual(Object.keys(result.parts).sort(), Object.keys(unzipSync(example)).sort())
  // It is already gone, or it moved.
  assert.deepEqual(look(putBack(example, example, batch)).order, look(example).order)
  assert.deepEqual(look(putBack(change(after, order(264, 256, 257, 258, 259, 260, 261, 262, 263)), example, batch)).order, look(example).order)
})

test('A deleted slide goes back behind the slide that was before it, or behind the nearest earlier one', () => {
  const chart = [drop(4), remove('ppt/charts/chart1.xml'), remove(linksOf('ppt/charts/chart1.xml')), remove('ppt/embeddings/Microsoft_Excel_Sheet1.xlsx'), edit(types, /<Override PartName="\/ppt\/charts\/chart1\.xml"[^>]*>/, '')]
  const after = change(example, ...chart), batch = compareDecks(example, after)
  assert.deepEqual(restored(putBack(after, example, batch), after, example, [259]).order, look(example).order)
  const moved = change(after, order(258, 263, 262, 261, 260, 257, 256))
  assert.deepEqual(restored(putBack(moved, example, batch), moved, example, [259]).order, [258, 259, 263, 262, 261, 260, 257, 256])
  const noNotes = parts => { drop(3)(parts); for (const name of ['ppt/notesSlides/notesSlide1.xml', linksOf('ppt/notesSlides/notesSlide1.xml')]) remove(name)(parts); edit(types, /<Override PartName="\/ppt\/notesSlides\/[^>]*>/, '')(parts) }
  const fewer = change(after, noNotes)
  assert.deepEqual(restored(putBack(fewer, example, batch), fewer, example, [259]).order, [256, 257, 259, 260, 261, 262, 263])
  const top = change(example, drop(1))
  assert.deepEqual(restored(putBack(top, example, compareDecks(example, top)), top, example, [256]).order, look(example).order)
  // Two neighbors go back in their old order.
  const two = change(after, noNotes), both = compareDecks(example, two)
  assert.deepEqual(restored(putBack(two, example, both), two, example, [258, 259]).order, look(example).order)
})

test('The old order goes back, and newer slides stay behind their neighbor', () => {
  const after = change(example, order(263, 261, 256, 257, 258, 259, 260, 262)), batch = compareDecks(example, after)
  assert.deepEqual(restored(putBack(after, example, batch), after, example, []).order, look(example).order)
  const now = change(after, add(9, 264, 261), add(10, 265, 264), drop(7))
  assert.deepEqual(restored(putBack(now, example, batch), now, example, []).order, [256, 257, 258, 259, 260, 261, 264, 265, 263])
})

test('A slide and a part whose name is taken get another name, and links still lead to the slide', () => {
  const after = change(example, drop(6)), batch = compareDecks(example, after)
  const now = change(after, add(6, 264, 260))
  const result = restored(putBack(now, example, batch), now, example, [256, 261])
  assert.notEqual(result.ids.get(261), slideAt(6))
  assert.equal(result.links(slideAt(1)).rId2.target, result.ids.get(261))
  assert.match(result.text(slideAt(6)), /<a:t>New<\/a:t>/)
  // Slide 8 has the new picture under the old name.
  const other = change(example, title(2, 'New'), put('ppt/media/image3.png', picture), edit(linksOf(slideAt(2)), 'image1', 'image3')), first = compareDecks(example, other)
  const later = change(other, put('ppt/media/image1.png', Uint8Array.of(9)))
  const both = restored(putBack(later, example, first), later, example, [257])
  assert.deepEqual(both.parts[both.links(slideAt(8)).rId2.target], Uint8Array.of(9))
})

test('Slides that share a picture still share it, and no copy of it stays', () => {
  const after = change(example, put('ppt/media/image1.png', picture)), result = putBack(after, example, compareDecks(example, after))
  const { links, parts } = restored(result, after, example, [257, 263])
  assert.equal(links(slideAt(2)).rId2.target, links(slideAt(8)).rId2.target)
  assert.equal(Object.keys(parts).filter(name => name.startsWith('ppt/media/')).length, 3)
})

test('A part that goes back brings its type', () => {
  const after = change(example, edit(slideAt(5), /<p:pic>.*<\/p:pic>/, ''), edit(linksOf(slideAt(5)), /<Relationship Id="rId[234]".*(?=<\/Rel)/, ''),
    remove('ppt/media/media1.mp4'), remove('ppt/media/image2.png'), edit(types, /<Default Extension="mp4"[^>]*>/, ''))
  assert.match(restored(putBack(after, example, compareDecks(example, after)), after, example, [260]).text(types), /media1\.mp4" ContentType="video\/mp4"/)
})

test('Sections keep each slide one time and in the order of the slides', () => {
  const parted = change(example, sections(['One', 256, 257, 258], ['Two', 259, 260, 261, 262, 263]))
  // The editor leaves the number of a deleted slide in its section, and a new slide in no section.
  const after = change(parted, drop(7)), batch = compareDecks(parted, after)
  assert.deepEqual(look(putBack(after, parted, batch)).sections(), [[256, 257, 258], [259, 260, 261, 262, 263]])
  const now = change(after, sections(['One', 256, 257, 258], ['Two', 259, 260, 261, 263]))
  assert.deepEqual(look(putBack(now, parted, batch)).sections(), [[256, 257, 258], [259, 260, 261, 262, 263]])
  const more = change(parted, add(9, 264, 258), sections(['One', 256, 257, 258, 264], ['Two', 259, 260, 261, 262, 263]))
  assert.deepEqual(look(putBack(more, parted, compareDecks(parted, more))).sections(), [[256, 257, 258], [259, 260, 261, 262, 263]])
  const moved = change(parted, order(263, 256, 257, 258, 259, 260, 261, 262), sections(['One', 263, 256, 257, 258], ['Two', 259, 260, 261, 262]))
  assert.deepEqual(look(putBack(change(moved, add(9, 264, 263)), parted, compareDecks(parted, moved))).sections(), [[256, 257, 258], [259, 260, 261, 262, 263, 264]])
})

test('An unknown part stays when slides go back', () => {
  const unknown = change(example, put('custom/unknown.bin', picture)), after = change(unknown, title(2, 'New'), drop(7))
  assert.deepEqual(unzipSync(putBack(after, unknown, compareDecks(unknown, after)))['custom/unknown.bin'], picture)
})

test('A batch with a change of the full file is refused', () => {
  for (const [name, from, to] of [['ppt/theme/theme1.xml', 'Harbor', 'Other'], [main, 'cx="12192000"', 'cx="9144000"']]) {
    const after = change(example, title(2, 'New'), edit(name, from, to))
    assert.throws(() => putBack(after, example, compareDecks(example, after)), refused('deck.shared'))
  }
})

test('Slides do not go back when a link would lead to the wrong place or to none', () => {
  // Slide 1 goes back and leads to slide 6, but slide 6 was deleted later.
  const first = change(example, title(1, 'New')), batch = compareDecks(example, first)
  assert.throws(() => putBack(change(first, drop(6)), example, batch), refused('deck.linked'))
  // The new slide goes away, but a later link of slide 2 leads to it.
  const added = change(example, add(9, 264, 258)), now = change(added, link(slideAt(2), 'rId8', 'slide', 'slide9.xml'))
  assert.throws(() => putBack(now, example, compareDecks(example, added)), refused('deck.linked'))
  // The copy has a picture with no part, and slide 2 has got a picture with this name.
  const hole = change(example, link(slideAt(7), 'rId7', 'image', '../media/image9.png')), after = change(hole, title(7, 'New'))
  assert.deepEqual(look(putBack(after, hole, compareDecks(hole, after))).tree(262), look(hole).tree(262))
  assert.throws(() => putBack(change(after, put('ppt/media/image9.png', picture), link(slideAt(2), 'rId7', 'image', '../media/image9.png')), hole, compareDecks(hole, after)), refused('deck.linked'))
  // The layout of the slide is not there any more.
  const bare = change(example, edit(linksOf(slideAt(1)), 'slideLayout1', 'slideLayout2'), remove('ppt/slideLayouts/slideLayout1.xml'))
  assert.throws(() => putBack(bare, example, { ...nothing, slides: [row(256, 1)] }), refused('deck.linked'))
})
