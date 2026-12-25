// Compares two presentations and puts single slides back. It works on bytes only: no file, no program, no editor.
import { DOMParser, XMLSerializer } from '@xmldom/xmldom'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { digest } from './history.js'
import { Fault } from './texts.js'

const main = 'ppt/presentation.xml'
const types = '[Content_Types].xml'
// The parts that do not belong to one slide, by the last word of the link type. Each other part belongs to what links to it.
const common = { slide: 'slide', slideLayout: 'layout', slideMaster: 'master', notesMaster: 'master', handoutMaster: 'master', theme: 'theme' }
// A presentation with a film is often larger than a template. The memory for two files at the same time is the limit.
const MB = 1024 * 1024
const most = { file: 128 * MB, xml: 48 * MB, all: 256 * MB, parts: 4500 }
const settingKinds = { sldSz: 'size', notesSz: 'size', embeddedFontLst: 'fonts' }

const linksOf = part => part.replace(/([^/]*)$/, '_rels/$1.rels')
const isXml = name => /\.(?:xml|rels|vml)$/i.test(name)
const isLink = attribute => /\/officeDocument\/(?:2006\/)?relationships$/.test(attribute.namespaceURI ?? '')
const linkIn = node => Array.from(node.attributes).find(isLink)
const inside = (node, name) => Array.from(node.getElementsByTagNameNS('*', name))
const children = (node, name) => Array.from(node?.childNodes ?? []).filter(child => child.nodeType === 1 && (!name || child.localName === name))

// A damaged file can fail at any place. The user gets one clear text for all of them.
const safely = run => (...values) => {
  try { return run(...values) }
  catch (error) { throw error instanceof Fault ? error : new Fault('deck.invalid', {}, { cause: error }) }
}

// A folder is no part.
function unpack(bytes) {
  if (bytes.length > most.file) throw new Fault('deck.size')
  const seen = new Set()
  let total = 0
  return new Map(Object.entries(unzipSync(bytes, { filter({ name, size, originalSize, compression }) {
    total += originalSize
    if (total > most.all || (isXml(name) && originalSize > most.xml) || seen.size > most.parts) throw new Fault('deck.size')
    if (!name || /^\/|[\\:]/.test(name) || name.split('/').includes('..') || name === '__proto__' || seen.has(name) ||
        (!compression && size !== originalSize)) throw new Fault('deck.invalid')
    seen.add(name)
    return !name.endsWith('/')
  } })))
}

const pack = parts => zipSync(Object.fromEntries([...parts].map(([name, data]) => [name, [data, { level: isXml(name) ? 4 : 0 }]])))

function xml(bytes) {
  const text = strFromU8(bytes)
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw new Fault('deck.invalid')
  const fail = message => { throw Error(message) }
  return new DOMParser({ errorHandler: { warning: fail, error: fail, fatalError: fail } }).parseFromString(text, 'application/xml')
}

function resolve(parts, source, target) {
  const path = target.startsWith('/') ? [] : source.split('/').slice(0, -1)
  for (const step of target.split('/')) {
    if (step === '..') path.pop()
    else if (step && step !== '.') path.push(step)
  }
  const name = path.join('/')
  if (parts.has(name)) return name
  try { return decodeURIComponent(name) } catch { return name }
}

function open(parts) {
  const links = new Map(), kinds = new Map([[main, 'presentation']])
  for (const [name, bytes] of parts) {
    const [, folder, file] = /^(.*?)_rels\/([^/]*)\.rels$/.exec(name) ?? []
    if (file === undefined) continue
    const list = children(xml(bytes).documentElement, 'Relationship').map(node => {
      const type = node.getAttribute('Type'), goal = node.getAttribute('Target')
      const link = { id: node.getAttribute('Id'), type, kind: type.split('/').at(-1) }
      if (node.getAttribute('TargetMode') === 'External') return { ...link, outside: goal }
      const target = resolve(parts, folder + file, goal)
      if (common[link.kind] && parts.has(target)) kinds.set(target, link.kind)
      return { ...link, target }
    })
    links.set(folder + file, list.sort((a, b) => a.id < b.id ? -1 : 1))
  }
  const known = new Map(children(xml(parts.get(types)).documentElement).map(node =>
    [node.getAttribute('PartName').slice(1) || '.' + node.getAttribute('Extension').toLowerCase(), node.getAttribute('ContentType')]))
  const book = xml(parts.get(main)).documentElement
  const slides = children(children(book, 'sldIdLst')[0], 'sldId').map(node => {
    const id = Number(node.getAttribute('id')), part = links.get(main).find(link => link.id === linkIn(node).value).target
    if (!id || !parts.has(part)) throw new Fault('deck.invalid')
    return { id, part }
  })
  const numbers = new Map(slides.map(({ id, part }) => [part, id]))
  if (new Set(numbers.values()).size !== slides.length) throw new Fault('deck.invalid')
  return { parts, links, kinds, book, slides, numbers, contents: new Map(),
    partOf: id => slides.find(slide => slide.id === id)?.part,
    typeOf: name => known.get(name) ?? known.get('.' + name.split('.').at(-1).toLowerCase()) }
}

// The given parts and all parts that they lead to, always in the same order.
function walk({ parts, links }, roots, goes = () => true) {
  const list = new Set(roots)
  for (const part of list) {
    for (const { target } of links.get(part) ?? []) if (parts.has(target) && goes(target, part)) list.add(target)
  }
  return list
}

const family = (deck, part) => [...walk(deck, [part], target => !deck.kinds.has(target))]

// The same content always gives the same text. Prefixes, the order of attributes, and comments do not count.
function print(node, { follow = id => id, leave } = {}) {
  if (node.nodeType === 3 || node.nodeType === 4) return JSON.stringify(node.data)
  if (node.nodeType !== 1 || leave?.has(node)) return ''
  const name = ({ namespaceURI, localName }) => '{' + (namespaceURI ?? '') + '}' + localName
  const attributes = Array.from(node.attributes).filter(({ nodeName }) => !/^xmlns(?::|$)/.test(nodeName))
    .map(attribute => name(attribute) + '=' + JSON.stringify(isLink(attribute) ? follow(attribute.value) : attribute.value)).sort()
  return `<${name(node)} ${attributes.join(' ')}>${Array.from(node.childNodes, child => print(child, { follow, leave })).join('')}</>`
}

function content(deck, part, loose = false) {
  const key = part + (loose ? ' loose' : ''), bytes = deck.parts.get(part)
  if (!deck.contents.has(key)) deck.contents.set(key, digest(loose && isXml(part) ? print(xml(bytes).documentElement) : bytes))
  return deck.contents.get(key)
}

// Where a link leads to, with no name of a part that can get another name.
function goal(deck, { target, outside }, own = []) {
  if (target === undefined) return 'outside ' + outside
  if (!deck.parts.has(target)) return 'missing ' + target
  if (deck.kinds.get(target) === 'slide') return 'slide ' + (deck.numbers.get(target) ?? target)
  return deck.kinds.has(target) ? target : own.indexOf(target)
}

function sum(deck, part, loose) {
  const own = family(deck, part)
  return digest(JSON.stringify(own.map(name => [content(deck, name, loose), deck.typeOf(name),
    (deck.links.get(name) ?? []).map(link => [link.id, link.type, goal(deck, link, own)])])))
}

// The editor writes the usual prefixes when it saves a file with others, so other bytes alone are no change.
const same = (a, b, part, other = part) => sum(a, part) === sum(b, other) || sum(a, part, true) === sum(b, other, true)

function view(deck, part) {
  const root = xml(deck.parts.get(part)).documentElement, tree = inside(root, 'spTree')[0]
  const links = deck.links.get(part) ?? [], used = new Set()
  const describe = link => link.type + ' ' +
    (deck.parts.has(link.target) && !deck.kinds.has(link.target) ? sum(deck, link.target, true) : goal(deck, link))
  const follow = id => {
    const link = links.find(link => link.id === id)
    used.add(link)
    return link ? describe(link) : id
  }
  const entry = own => ({ number: own.getAttribute('id'), name: own.getAttribute('name'), tag: own.parentNode.parentNode.localName,
    guid: inside(own, 'creationId')[0]?.getAttribute('id').replace('{', '').slice(0, 8).toLowerCase() })
  const items = new Map(), leave = new Set()
  for (const node of children(tree)) {
    const own = inside(node, 'cNvPr')[0]
    if (!own || node.localName === 'nvGrpSpPr') continue
    let key = own.getAttribute('id')
    while (items.has(key)) key += ' again'
    items.set(key, { ...entry(own), text: print(node, { follow }) })
    leave.add(node)
  }
  const rest = print(root, { follow, leave })
  // Notes, comments, and the layout have a link with no mark in the slide.
  const unmarked = notes => links.filter(link => !used.has(link) && (link.kind === 'notesSlide') === notes).map(describe).sort().join()
  return { items, all: inside(tree, 'cNvPr').map(entry), rest: rest + unmarked(false), notes: unmarked(true) }
}

// The editor gives the number of a deleted element to a new one, and it gives a changed element an ID of its own.
const isTwin = (a, b) => !!a && a.number === b.number && a.tag === b.tag && (a.guid && b.guid ? a.guid === b.guid : a.name === b.name)

function changeOf(a, b, id) {
  const old = view(a, a.partOf(id)), now = view(b, b.partOf(id))
  const order = (one, other) => [...one.items.keys()].filter(key => other.items.has(key)).join()
  return {
    elements: [...now.items].filter(([key, item]) => !isTwin(old.items.get(key), item) || old.items.get(key).text !== item.text)
      .map(([, { guid, number }]) => 'e_' + (guid ?? number)),
    gone: [...old.items.values()].filter(item => !now.all.some(other => isTwin(other, item))).map(({ name }) => name),
    notes: old.notes !== now.notes,
    slide: old.rest !== now.rest || order(old, now) !== order(now, old)
  }
}

const sections = book => inside(book, 'section').map(node => ({ node, id: node.getAttribute('id'), name: node.getAttribute('name') }))
const sectionOf = book => new Map(sections(book).flatMap(({ node, id }) => inside(node, 'sldId').map(slide => [Number(slide.getAttribute('id')), id])))

function hasNewOrder(a, b) {
  const [old, now] = [[a, b], [b, a]].map(([deck, other]) => deck.slides.map(({ id }) => id).filter(id => other.partOf(id)))
  if (old.join() !== now.join()) return true
  const before = sectionOf(a.book), after = sectionOf(b.book), known = new Set(sections(b.book).map(({ id }) => id))
  return old.some(id => after.has(id) && known.has(before.get(id)) && before.get(id) !== after.get(id))
}

function sharedChanges(a, b, notesMaster) {
  const first = walk(b, notesMaster ? [notesMaster] : [])
  const names = new Set([...a.kinds, ...b.kinds].filter(([, kind]) => common[kind] && kind !== 'slide').map(([part]) => part))
  return [...names].sort().flatMap(part => {
    if (a.kinds.has(part) && b.kinds.has(part) ? same(a, b, part) : first.has(part) && !a.parts.has(part)) return []
    const deck = b.kinds.has(part) ? b : a, { kinds } = deck
    // A master leads to all its layouts, but a slide uses only one of them.
    const goes = (target, from) => kinds.get(target) !== 'slide' && !(kinds.get(from) === 'slideMaster' && kinds.get(target) === 'slideLayout')
    return [{ kind: common[kinds.get(part)], part, slides: deck.slides.filter(slide => walk(deck, [slide.part], goes).has(part)).map(({ id }) => id) }]
  })
}

// Only new table styles or comment authors: nothing that was there before looks different.
function onlyGrew(a, b, part) {
  if (!/^ppt\/(?:tableStyles|commentAuthors)\.xml$/.test(part) || !b.parts.has(part)) return false
  const [old, now] = [a, b].map(({ parts }) => {
    if (!parts.has(part)) return []
    const root = xml(parts.get(part)).documentElement, list = children(root)
    for (const node of list) node.removeAttribute('lastIdx')
    return [print(root, { leave: new Set(list) }), ...list.map(node => print(node))]
  })
  return old.every(text => now.includes(text))
}

function otherChanges(a, b, notesMaster) {
  const found = new Set()
  // The settings of the presentation, with no list of slides and no slides of a section.
  const settings = ({ book }) => [
    ['other', print(book, { leave: new Set(children(book)) })],
    ['sections', JSON.stringify(sections(book).map(({ id, name }) => [id, name]))],
    ...children(book).flatMap(node => node.localName === 'extLst' ? children(node) : [node])
      .filter(node => node.localName !== 'sldIdLst' && !(notesMaster && node.localName === 'notesMasterIdLst') && !inside(node, 'sectionLst').length)
      .map(node => [settingKinds[node.localName] ?? 'other', print(node)])
  ]
  const links = deck => deck.links.get(main).filter(({ target }) => !deck.kinds.has(target) && !onlyGrew(a, b, target ?? ''))
    .map(link => ['other', [link.type, link.target, link.outside].join(' ')])
  for (const list of [settings, links]) {
    const [old, now] = [list(a), list(b)]
    for (const [one, two] of [[old, now], [now, old]]) {
      for (const [kind, text] of one) if (!two.some(([, other]) => other === text)) found.add(kind)
    }
  }
  const free = deck => {
    const owned = new Set([types, main, linksOf(main)])
    for (const part of deck.kinds.keys()) if (part !== main) for (const name of family(deck, part)) owned.add(name).add(linksOf(name))
    return [...deck.parts.keys()].filter(name => !owned.has(name))
  }
  for (const name of new Set([...free(a), ...free(b)])) {
    const equal = a.parts.has(name) && b.parts.has(name) && a.typeOf(name) === b.typeOf(name) &&
      (content(a, name) === content(b, name) || content(a, name, true) === content(b, name, true))
    if (!equal && !onlyGrew(a, b, name)) found.add('other')
  }
  return [...found]
}

// The names, sizes, and checksums in the list at the end of a ZIP file. The editor packs the parts again with each save, but the list stays the
// same when no part changed. It needs no unpacking, so it has no limit. Other bytes have the checksum of all.
export function fingerprint(bytes) {
  const data = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length), list = []
  try {
    const end = data.lastIndexOf('PK\x05\x06', undefined, 'latin1')
    if (end < 0) return digest(bytes)
    for (let i = data.readUInt16LE(end + 10), at = data.readUInt32LE(end + 16); i > 0; i--) {
      const [name, extra, comment] = [28, 30, 32].map(place => data.readUInt16LE(at + place))
      if (data.readUInt32LE(at) !== 0x02014b50) return digest(bytes)
      const part = data.toString('latin1', at + 46, at + 46 + name)
      if (!part.endsWith('/')) list.push(part + ' ' + data.readUInt32LE(at + 16) + ' ' + data.readUInt32LE(at + 24))
      at += 46 + name + extra + comment
    }
  } catch { return digest(bytes) }
  return digest(list.sort().join('\n'))
}

const stateOf = deck => {
  const own = sectionOf(deck.book)
  return deck.slides.map(({ id, part }) => ({ id, sum: sum(deck, part), section: own.get(id) ?? null }))
}

export const slideState = safely(bytes => stateOf(open(unpack(bytes))))

export const compareDecks = safely((before, after) => {
  const a = open(unpack(before)), b = open(unpack(after)), slides = []
  const report = (id, place, state, change) =>
    slides.push({ id, place: place + 1, state, elements: [], gone: [], notes: false, slide: false, ...change })
  b.slides.forEach(({ id, part }, place) => {
    if (!a.partOf(id)) return report(id, place, 'new')
    if (same(a, b, a.partOf(id), part)) return
    const change = changeOf(a, b, id)
    if (change.elements.length || change.gone.length || change.notes || change.slide) report(id, place, 'changed', change)
  })
  a.slides.forEach(({ id }, place) => { if (!b.partOf(id)) report(id, place, 'deleted') })
  // The editor makes the master of the notes together with the first notes. No old slide can see it.
  const masterOf = deck => [...deck.kinds].find(([, kind]) => kind === 'notesMaster')?.[0]
  const first = masterOf(a) ? undefined : masterOf(b)
  return { slides: slides.sort((x, y) => x.place - y.place), order: hasNewOrder(a, b),
    shared: sharedChanges(a, b, first), other: otherChanges(a, b, first), after: stateOf(b) }
})

// The slides of the first list keep their order. Each other one goes behind the nearest earlier slide of its own list.
function arrange(first, second, stays) {
  const list = first.filter(id => stays.has(id))
  second.forEach((id, i) => {
    if (!stays.has(id) || list.includes(id)) return
    list.splice(list.indexOf(second.slice(0, i).findLast(other => list.includes(other))) + 1, 0, id)
  })
  return list
}

function add(parent, name, attributes = {}) {
  const node = parent.ownerDocument.createElementNS(parent.namespaceURI, (parent.prefix ? parent.prefix + ':' : '') + name)
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value)
  return parent.appendChild(node)
}

function empty(node) {
  while (node.firstChild) node.removeChild(node.firstChild)
  return node
}

function fillSections(book, order, touched, idOf) {
  const list = sections(book), wanted = id => list.findIndex(section => section.id === idOf(id))
  let last = 0
  const places = order.map((id, i) => {
    const own = wanted(id)
    if (own >= 0 && !touched.has(id)) return last = own
    // The slides of a section stay together, so a slide that comes in stays between its neighbors.
    const next = order.slice(i + 1).find(other => !touched.has(other) && wanted(other) >= 0)
    return last = Math.max(last, Math.min(own, next === undefined ? list.length - 1 : wanted(next)))
  })
  list.forEach(({ node }, i) => {
    const holder = empty(children(node, 'sldIdLst')[0] ?? add(node, 'sldIdLst'))
    order.forEach((id, at) => { if (places[at] === i) add(holder, 'sldId', { id }) })
  })
}

function relative(source, target) {
  const from = source.split('/').slice(0, -1), to = target.split('/')
  while (from.length && from[0] === to[0]) {
    from.shift()
    to.shift()
  }
  return encodeURI('../'.repeat(from.length) + to.join('/'))
}

export const putBack = safely((now, before, batch) => {
  if (batch.shared.length || batch.other.length) throw new Fault('deck.shared')
  const draft = open(unpack(now)), copy = open(unpack(before)), parts = new Map(draft.parts)
  const touched = new Set(batch.slides.map(({ id }) => id))
  const back = batch.slides.filter(({ state }) => state !== 'new').map(({ id }) => ({ id, part: copy.partOf(id), there: draft.partOf(id) }))

  // All slides of the batch leave the draft, with each part that nothing else uses.
  const erase = part => {
    parts.delete(part)
    parts.delete(linksOf(part))
  }
  for (const { id, part } of draft.slides) if (touched.has(id)) erase(part)
  const left = walk({ ...draft, parts }, ['', main])
  for (const part of walk(draft, ['', main])) if (!left.has(part)) erase(part)

  // Then the slides of the copy come in. A part that is still there with the same content is shared.
  const names = new Map(), fresh = new Set(), taken = new Set([...parts.keys()].map(name => name.toLowerCase()))
  const take = (part, wish) => {
    const [, base, extension = ''] = /^(.*?)\d{0,9}(\.[^./]*)?$/.exec(wish)
    let name = wish
    for (let i = 1; taken.has(name.toLowerCase()); i++) name = base + i + extension
    taken.add(name.toLowerCase())
    names.set(part, name)
    fresh.add(part)
  }
  for (const { part, there } of back) if (there) take(part, there)
  for (const { part, there } of back) if (!there) take(part, part)
  for (const part of back.flatMap(slide => family(copy, slide.part))) {
    if (names.has(part)) continue
    if (parts.has(part) && sum(draft, part) === sum(copy, part)) names.set(part, part)
    else take(part, part)
  }

  const change = (name, work, bytes = parts.get(name)) => {
    const tree = xml(bytes), write = () => new XMLSerializer().serializeToString(tree), old = write()
    work(tree.documentElement)
    parts.set(name, write() === old ? bytes : strToU8(write()))
  }
  const nameOf = part => names.get(part) ?? (copy.kinds.get(part) === 'slide' ? draft.partOf(copy.numbers.get(part)) : undefined) ?? part
  for (const part of fresh) {
    const name = names.get(part), links = copy.links.get(part)
    parts.set(name, copy.parts.get(part))
    if (links) change(linksOf(name), root => {
      for (const node of children(root, 'Relationship')) {
        const { target } = links.find(({ id }) => id === node.getAttribute('Id'))
        if (target && nameOf(target) !== target) node.setAttribute('Target', relative(name, nameOf(target)))
      }
    }, copy.parts.get(linksOf(part)))
  }
  change(types, root => {
    const list = new Map(children(root, 'Override').map(node => [node.getAttribute('PartName').slice(1), node]))
    for (const [name, node] of list) if (!parts.has(name) && draft.parts.has(name)) root.removeChild(node)
    for (const [part, name] of names) {
      const type = copy.typeOf(part)
      if (draft.typeOf(name) === type) continue
      if (list.has(name)) list.get(name).setAttribute('ContentType', type)
      else add(root, 'Override', { PartName: '/' + name, ContentType: type })
    }
  })

  const [ids, old] = [draft, copy].map(({ slides }) => slides.map(({ id }) => id))
  const stays = new Set([...ids.filter(id => !touched.has(id)), ...back.map(({ id }) => id)])
  const order = batch.order ? arrange(old, ids, stays) : arrange(ids, old, stays)
  if (batch.order || order.join() !== ids.join()) {
    const added = new Map()
    change(linksOf(main), root => {
      const list = children(root, 'Relationship'), used = new Set(list.map(node => node.getAttribute('Id')))
      let last = list.length
      const lost = new Set(draft.slides.filter(({ id }) => !stays.has(id)).map(({ part }) => part))
      for (const { id, target } of draft.links.get(main)) {
        if (lost.has(target)) root.removeChild(list.find(node => node.getAttribute('Id') === id))
      }
      for (const { id, part, there } of back) {
        if (there) continue
        do last++; while (used.has('rId' + last))
        added.set(id, 'rId' + last)
        const { type } = copy.links.get(main).find(({ target }) => target === part)
        add(root, 'Relationship', { Id: added.get(id), Type: type, Target: relative(main, names.get(part)) })
      }
    })
    change(main, root => {
      const list = children(root, 'sldIdLst')[0], nodes = new Map(children(list, 'sldId').map(node => [Number(node.getAttribute('id')), node]))
      const { namespaceURI, nodeName } = linkIn(inside(root, 'sldMasterId')[0])
      empty(list)
      for (const id of order) {
        if (nodes.has(id)) list.appendChild(nodes.get(id))
        else add(list, 'sldId', { id }).setAttributeNS(namespaceURI, nodeName, added.get(id))
      }
      const here = sectionOf(root), there = sectionOf(copy.book)
      fillSections(root, order, touched, id => batch.order ? there.get(id) : here.get(id) ?? there.get(id))
    })
  }

  // Each slide must be as in its source, with all its parts and links. This also finds a link that lost its target.
  const result = open(parts)
  for (const { id, part } of result.slides) {
    const source = touched.has(id) ? copy : draft
    if (sum(result, part) !== sum(source, source.partOf(id))) throw new Fault('deck.linked')
  }
  return pack(parts)
})
