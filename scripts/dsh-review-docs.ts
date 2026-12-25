// Changed in 2026 by the fork billchizhang/dsh-office-live
// The review of agent changes in Word. Setup builds this file into the editor (desktop-engine.mjs).
// The actions and messages are in specs/004-word-excel-review/contracts/editor-review.md.
import type { Editor } from '@tiptap/react'
import { history } from '@tiptap/pm/history'
import type { Node as PmNode } from '@tiptap/pm/model'
import { EditorState, type Transaction } from '@tiptap/pm/state'
import { readSections } from '@genoffice/docx-engine'
import { hostAiOrigin } from '@genoffice/ui'
import { loadDocxZip } from '../../../../packages/docx-engine/src/zip-load'
import { blocksToPmDoc, pmDocOptions } from './editor/convert'
import { applyRevisions, collectRevisions, revisionDateNow, selectRevision, type RevisionRange } from './editor/revisions'
import { buildDocBytes, type FileActionContext } from './file-actions'
import type { McpEditorAccess } from './mcp-agent-commands'
import { parseDocxOffThread } from './parse-off-thread'
import { waitForFullContent } from './phased-content'

/** a tracked change of the agent. `parts` is there when the user cut it into several ones, `from` is the old block of a move */
interface Change { block: number; from?: number; moved?: boolean; old: string; new: string; mark: { date: string; kinds: string[]; parts?: number } }
/** a change as the host shows it. A batch has only the time of its call */
type Shown = Change & { id: string; batch?: boolean; since?: string; until?: string }
/** `ranges` has one list for each place, and a move has two: the new one first */
interface Place { change: Change; ranges: RevisionRange[][]; edited: boolean }
/** the new place and the old one */
type Places = [RevisionRange[] | undefined, RevisionRange[] | undefined]
type Move = Pick<Change, 'old' | 'new' | 'from' | 'block'> & { mark: { date: string } }

const AUTHOR = 'DSH (AI)'
const WAIT = 10_000
/** the mark that carries a revision of running text */
const MARK: Partial<Record<RevisionRange['kind'], string>> = { ins: 'ins', del: 'del', moveFrom: 'del', moveTo: 'ins', rPrChange: 'rprChange' }
const REMOVED = new Set(['del', 'blockDel', 'rowDel', 'cellDel', 'moveFrom'])
const ADDED = new Set(['ins', 'blockIns', 'rowIns', 'cellIns', 'moveTo'])
/** the parts that have running text */
const TEXT = /^word\/(document|header|footer|footnotes|endnotes)\d*\.xml$/
/** what a part of the file is for the user */
const PARTS: [string, RegExp][] = [
  ['comment', /^word\/comments/], ['footnote', /^word\/footnotes/], ['endnote', /^word\/endnotes/], ['style', /^word\/styles/],
]

let call: { doc: PmNode; bytes: Uint8Array; pageCount?: number; since: string; known: Set<string> } | null = null
let shown: Shown[] = []
/** what the panel knows: the changes, and the one with the cursor */
let told = { list: '', focus: '' }

const pause = () => new Promise((resolve) => setTimeout(resolve, 25))
const tell = (data: Record<string, unknown>) => { const to = hostAiOrigin(); if (to) window.parent.postMessage(data, to) }

/** The revisions of the agent. The editor joins neighbours of different calls, so they are cut apart by their time. */
function ofAgent(doc: PmNode, wanted: (date: string) => boolean = () => true): RevisionRange[] {
  return collectRevisions(doc).filter((r) => r.author === AUTHOR).flatMap((r) => {
    const name = MARK[r.kind], parts: RevisionRange[] = []
    if (name) doc.nodesBetween(r.from, r.to, (node, pos) => {
      const mark = node.isInline && node.marks.find((m) => m.type.name === name)
      if (!mark) return
      const from = Math.max(pos, r.from), to = Math.min(pos + node.nodeSize, r.to), last = parts.at(-1), date = String(mark.attrs.date ?? '')
      if (last && last.to === from && last.date === date) last.to = to
      else parts.push({ ...r, from, to, date })
    })
    return parts.length ? parts : [r]
  }).filter((r) => wanted(r.date ?? ''))
}

const sideOf = ({ kind }: RevisionRange) => (REMOVED.has(kind) || kind === 'paraMarkDel' ? 'old' : ADDED.has(kind) || kind === 'paraMarkIns' ? 'new' : '')
const blockOf = (doc: PmNode, ranges: RevisionRange[]) => doc.resolve(ranges[0]!.from).index(0)

/** A deletion and the insertion next to it are one change, also when each is a paragraph of its own. So are a paragraph end and its text. */
function grouped(doc: PmNode, list: RevisionRange[]): RevisionRange[][] {
  const out: RevisionRange[][] = []
  for (const r of list) {
    const group = out.at(-1), last = group?.at(-1)
    const next = last && sideOf(last) && sideOf(r) && last.date === r.date &&
      (r.from <= last.to || (sideOf(last) !== sideOf(r) && r.from - last.to <= 2 && !doc.textBetween(last.to, r.from)))
    if (next) group!.push(r)
    else out.push([r])
  }
  return out
}

/** Content that is no text: a line break, a table of contents with its text, or the sign U+FFFC for a picture and all others. */
const sign = (node: PmNode) => (node.type.name === 'hardBreak' ? '\n' : String(node.attrs.previewText || '\ufffc'))

function textOf(doc: PmNode, ranges: RevisionRange[]): string {
  let all = '', end = -1
  for (const r of ranges) {
    all += (end >= 0 && (r.from !== end || /^(block|row|cell)/.test(r.kind)) ? '\n' : '') + doc.textBetween(r.from, Math.min(r.to, doc.content.size), '\n', sign)
    end = r.to
  }
  return all
}

/** A change of only the format has the same text on both sides. */
function describe(doc: PmNode, groups: RevisionRange[][]): Change {
  const ranges = groups.flat(), format = !ranges.some((r) => REMOVED.has(r.kind) || ADDED.has(r.kind))
  const text = (side: Set<string>) => textOf(doc, ranges.filter((r) => format || side.has(r.kind)))
  return {
    block: blockOf(doc, ranges), old: text(REMOVED), new: text(ADDED),
    mark: { date: ranges[0]!.date ?? '', kinds: ranges.map((r) => r.kind), ...(groups.length > 1 && { parts: groups.length }) },
  }
}

const describeMove = (doc: PmNode, [to, from]: Places): Change => ({
  ...describe(doc, [[...(to ?? []), ...(from ?? [])]]), ...(to && from && { from: blockOf(doc, from), moved: true }),
})

/** The blocks with marks of one side, and their text. `whole`: the block itself is deleted or inserted. */
function blocksOf(doc: PmNode, marks: RevisionRange[], side: 'old' | 'new') {
  const blocks = new Map<number, RevisionRange[]>()
  for (const r of marks) if (sideOf(r) === side) blocks.set(blockOf(doc, [r]), [...(blocks.get(blockOf(doc, [r])) ?? []), r])
  return new Map([...blocks].map(([block, ranges]) => [block, { ranges, text: textOf(doc, ranges.filter((r) => !r.kind.startsWith('paraMark'))), whole: /^(block|paraMark)/.test(ranges[0]!.kind) }]))
}

/**
 * Both places of each move, when both have the text of the move. `loose` is for a move that the user edited, or decided in one
 * place with a button of Word: then a place is also what is left there, or missing.
 */
function placesOf<T extends Move>(doc: PmNode, marks: RevisionRange[], moves: T[], loose = false): Map<T, Places> {
  const out = new Map<T, Places>(), taken = new Set<RevisionRange>()
  const take = (ranges?: RevisionRange[]) => { ranges?.forEach((r) => taken.add(r)); return ranges }
  for (const date of new Set(moves.map((m) => m.mark.date))) {
    const own = marks.filter((r) => r.date === date), list = moves.filter((m) => m.mark.date === date)
    const sides = { new: blocksOf(doc, own, 'new'), old: blocksOf(doc, own, 'old') }
    const find = (side: 'old' | 'new', wanted: string, near?: number) => {
      let found: RevisionRange[] | undefined
      for (const [start, first] of sides[side]) {
        let { ranges, text, whole } = first
        for (let i = start + 1; whole && text !== wanted && wanted.startsWith(text + '\n') && sides[side].has(i); i++) {
          const next = sides[side].get(i)!
          text += '\n' + next.text
          ranges = [...ranges, ...next.ranges]
          whole = next.whole
        }
        if (whole && text === wanted && !ranges.some((r) => taken.has(r)) && (!found || start === near)) found = ranges
      }
      return found
    }
    const left = (side: 'old' | 'new', near = 0) => {
      const free = new Map([...sides[side]].filter(([, { ranges }]) => !ranges.some((r) => taken.has(r))))
      let start = [...free.keys()].sort((a, b) => Math.abs(a - near) - Math.abs(b - near))[0]
      if (start === undefined) return undefined
      while (free.has(start - 1)) start--
      const ranges: RevisionRange[] = []
      for (; free.has(start); start++) ranges.push(...free.get(start)!.ranges)
      return ranges
    }
    for (const move of list) {
      const to = find('new', move.new, move.block), from = find('old', move.old, move.from)
      if (loose ? to || from : to && from) out.set(move, [take(to), take(from)])
    }
    if (loose) for (const move of list) {
      const [to, from] = out.get(move) ?? [], both: Places = [to ?? take(left('new', move.block)), from ?? take(left('old', move.from))]
      if (both[0] || both[1]) out.set(move, both)
    }
  }
  return out
}

/**
 * The blocks that the call moved, neighbours together. Only the document on the page knows them for sure: both places have the
 * number of the same block of the file.
 */
function movesOf(doc: PmNode, isNew: (date: string) => boolean): Move[] {
  const pairs = new Map<number, { ins?: number; del?: number }>()
  doc.forEach((node, _, i) => {
    const { docxIndex, blockRevision: mark } = node.attrs
    if (mark?.author === AUTHOR && isNew(mark.date ?? '') && typeof docxIndex === 'number') pairs.set(docxIndex, { ...pairs.get(docxIndex), [mark.kind]: i })
  })
  const moves: (Move & { size: number })[] = []
  for (const { ins, del } of [...pairs.values()].sort((a, b) => a.del! - b.del!)) {
    if (ins === undefined || del === undefined) continue
    const node = doc.child(del), text = node.textBetween(0, node.content.size, '\n', sign), last = moves.at(-1), { date } = node.attrs.blockRevision
    if (last && last.mark.date === date && last.from! + last.size === del && last.block + last.size === ins) {
      last.old = last.new += '\n' + text
      last.size++
    } else moves.push({ old: text, new: text, from: del, block: ins, mark: { date }, size: 1 })
  }
  return moves
}

const alike = (a: Change, b: Change) => a.old === b.old && a.new === b.new && a.mark.kinds.join() === b.mark.kinds.join()

/**
 * Where the shown changes are now. The marks of one call have the same time, and the text keeps their order. So a change
 * whose text is not the same any more, because the user typed in it, is what is left between the others.
 */
function follow(doc: PmNode): Map<string, Place> {
  const out = new Map<string, Place>()
  for (const date of new Set(shown.filter((c) => !c.batch).map((c) => c.mark.date))) {
    const list = shown.filter((c) => !c.batch && c.mark.date === date), marks = ofAgent(doc, (d) => d === date)
    const moved = new Set<RevisionRange>()
    const move = (places: Map<Shown, Places>, edited: boolean) => {
      for (const [c, both] of places) {
        const ranges = both.filter((one) => one !== undefined)
        for (const r of ranges.flat()) moved.add(r)
        out.set(c.id, { change: describeMove(doc, both), ranges, edited })
      }
    }
    move(placesOf(doc, marks, list.filter((c) => c.moved)), false)
    let all: RevisionRange[][] = [], one: Change[] = [], taken = new Set<number>()
    const take = (c: Shown, from: number, size: number, edited: boolean) => {
      const groups = all.slice(from, from + size)
      for (let i = from; i < from + size; i++) taken.add(i)
      out.set(c.id, { change: describe(doc, groups), ranges: [groups.flat()], edited })
    }
    const match = () => {
      all = grouped(doc, marks.filter((r) => !moved.has(r)))
      one = all.map((group) => describe(doc, [group]))
      taken = new Set()
      const found = new Set<Shown>()
      for (const near of [true, false]) for (const c of list) {
        const size = c.mark.parts ?? 1
        if (!found.has(c) && !c.moved) for (let i = 0; i + size <= all.length; i++) {
          if (all.slice(i, i + size).some((_, k) => taken.has(i + k)) || (near && one[i]!.block !== c.block)) continue
          if (!alike(size > 1 ? describe(doc, all.slice(i, i + size)) : one[i]!, c)) continue
          take(c, i, size, false)
          found.add(c)
          break
        }
      }
    }
    match()
    const edited = list.filter((c) => c.moved && !out.has(c.id))
    if (edited.length) {
      move(placesOf(doc, all.filter((_, i) => !taken.has(i)).flat(), edited, true), true)
      match()
    }
    for (let i = 0; i < all.length; i++) {
      const open = taken.has(i) ? [] : list.filter((c) => !out.has(c.id))
      if (!open.length) continue
      let size = 1
      while (i + size < all.length && !taken.has(i + size)) size++
      take(open.find((c) => c.block === one[i]!.block) ?? open[0]!, i, size, true)
    }
  }
  return out
}

function listed(doc: PmNode) {
  const now = follow(doc)
  return shown.map(({ id, batch }) => {
    const place = now.get(id)
    if (batch) return { id, batch }
    return place ? { id, ...place.change, ...(place.edited && { edited: true }) } : { id, gone: true }
  })
}
const inCall = (c: Shown) => (date: string) => date >= c.since! && date <= c.until!

/** The document without these changes, only in memory. */
function without(doc: PmNode, list: RevisionRange[]): PmNode {
  const state = EditorState.create({ doc })
  let next = doc
  applyRevisions({ state, view: { dispatch: (tr: Transaction) => { next = tr.doc } } } as unknown as Editor, [...list], 'reject')
  return next
}

/** The file that a save would write now, and the text in it. */
async function written(getCtx: () => FileActionContext) {
  await waitForFullContent()
  window.dispatchEvent(new Event('ai-docs-commit-tables')) // a cell where the user types now
  for (const end = Date.now() + WAIT; Date.now() < end; ) {
    // Comments, notes, headers, and styles are a state of the page, and it has them a moment after the tool.
    const ctx = getCtx(), doc = ctx.editor!.state.doc
    await pause()
    if (getCtx() !== ctx) continue
    const bytes = await buildDocBytes(ctx)
    if (bytes && ctx.editor!.state.doc === doc && getCtx() === ctx) return { ctx, doc, bytes }
  }
  throw new Error('the document did not come to rest, so its changes cannot be compared')
}

/**
 * The content and the format of a part. Word cuts a text into runs, and it notes the ends of pages, words that it does not
 * know, and the session of an edit. The editor writes a changed paragraph without this, also after a rejection.
 */
function meaning(xml: string): string {
  const file = new DOMParser().parseFromString(xml, 'text/xml'), write = new XMLSerializer()
  const each = (names: string, run: (el: Element, before: Element | null) => void) => file.querySelectorAll(names).forEach((el) => run(el, el.previousElementSibling))
  each('proofErr, lastRenderedPageBreak', (el) => el.remove())
  each('t', (el) => { if (el.prefix === 'w' && el.getAttribute('xml:space') !== 'preserve') el.textContent = el.textContent!.trim() })
  each('*', (el) => { for (const { name, prefix, localName } of [...el.attributes]) if (prefix === 'xml' || /^(rsid.*|paraId|textId|history)$/.test(localName)) el.removeAttribute(name) })
  each('rPr:empty', (el) => el.remove())
  each('pPr:empty', (el) => el.remove())
  const format = (run: Element) => (run.firstElementChild?.localName === 'rPr' ? write.serializeToString(run.firstElementChild) : '')
  each('r', (run, before) => {
    if (run.prefix !== 'w' || before?.tagName !== run.tagName || format(before) !== format(run)) return
    before.append(...[...run.children].filter((el) => el.localName !== 'rPr'))
    run.remove()
  })
  each('t', (el, before) => {
    if (el.prefix !== 'w' || before?.tagName !== el.tagName) return
    before.textContent += el.textContent!
    el.remove()
  })
  return write.serializeToString(file)
}

/** The content and the format of one block, without its marks. */
function unmarked(xml: string): string {
  const names = [...new Set(xml.match(/[\w]+(?=:[\w]+[\s=>/])/g))].filter((name) => name !== 'xml' && name !== 'xmlns')
  const bare = xml.replace(/<\/?w:(ins|del)\b[^>]*>/g, '').replace(/(<\/?w:)delText\b/g, '$1t').replace(/(<\/?w:)delInstrText\b/g, '$1instrText')
  return meaning(`<block ${names.map((name) => `xmlns:${name}="${name}"`).join(' ')}>${bare}</block>`)
}

/**
 * The parts of two files that are not the same, with both contents. The time and the number of the save do not matter. Both files are
 * read as the editor opens them: it writes the names of Word 2007 and of the Strict format in today's way, and this is no change.
 */
async function different(a: Uint8Array, b: Uint8Array): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>()
  if (a === b) return out
  const files = await Promise.all([a, b].map((bytes) => loadDocxZip(bytes)))
  for (const name of new Set(files.flatMap((file) => Object.keys(file.files)))) {
    const sides = await Promise.all(files.map(async (file) => (await file.file(name)?.async('binarystring')) ?? ''))
    const [x, y] = name !== 'docProps/core.xml' ? sides
      : sides.map((xml) => xml.replace(/<(dcterms:modified|cp:revision)\b[^>]*>[^<]*<\/\1>/g, ''))
    if (x !== y && !(TEXT.test(name) && x && y && meaning(x) === meaning(y))) out.set(name, sides)
  }
  return out
}

/** What is left after a rejection of all new marks, in words for the user. `exact`: nothing is left in the text on the page. */
function kindsOf(left: Map<string, string[]>, marks: RevisionRange[], exact: boolean): string[] {
  const kinds = new Set<string>()
  const pages = (xml: string) => (xml.match(/<w:sectPr\b[^]*?<\/w:sectPr>/g) ?? []).join('').replace(/<w:(header|footer)Reference\b[^>]*>/g, '')
  // With the first note, the editor writes both parts for notes. The other one has no text.
  const words = (xml: string) => (xml.match(/<w:t\b[^>]*>[^<]*/g) ?? []).join()
  for (const [name, [was = '', now = '']] of left) {
    for (const [kind, part] of PARTS) if (part.test(name) && (!kind.endsWith('note') || words(was) !== words(now))) kinds.add(kind)
    if (/^word\/(header|footer)/.test(name)) kinds.add(/watermark/i.test(was) || /watermark/i.test(now) ? 'watermark' : 'header')
    if (pages(was) !== pages(now)) kinds.add('page')
  }
  const explained = kinds.size > 0
  if (marks.some((r) => r.kind === 'pPrChange')) kinds.add('paragraph')
  if (!kinds.size || (!exact && !explained)) kinds.add('other')
  return [...kinds]
}

/** What the call did. The changes are single only when a rejection of all of them gives back each part of the file. */
async function finish(was: NonNullable<typeof call>, getCtx: () => FileActionContext, locked: boolean) {
  const { ctx, doc, bytes } = await written(getCtx), until = revisionDateNow(), parts = await different(was.bytes, bytes)
  const answer = { mutated: false, since: was.since, until }
  if (!parts.size) return { ...answer, changes: [], kinds: [], single: true }
  const broken = (xml = '') => xml && new DOMParser().parseFromString(xml, 'text/xml').querySelector('parsererror')
  for (const [name, [old, now]] of parts) {
    if (/\.(xml|rels)$/.test(name) && broken(now) && !broken(old)) throw new Error(`this change would damage the file (${name}), so it was not taken over`)
  }
  // The host saves now, and a later decision starts from the saved file. So this is done here in the same way.
  const isNew = (date: string) => date >= was.since && !was.known.has(date)
  const parsed = await parseDocxOffThread(bytes)
  const next = doc.type.schema.nodeFromJSON(blocksToPmDoc(parsed.blocks, readSections(parsed), pmDocOptions(parsed)))
  const marks = ofAgent(next, isNew)
  const clean = Object.fromEntries(Object.entries(ctx).map(([key, value]) => [key, /Dirty$/.test(key) && typeof value === 'boolean' ? false : /Dirty/.test(key) && Array.isArray(value) ? [] : value]))
  const back = await buildDocBytes({
    ...(clean as unknown as FileActionContext), doc: { ...ctx.doc!, parsed }, pageCount: was.pageCount,
    settleFontSettings: undefined, defaultFonts: undefined, styleUpserts: {}, sectionHfEdits: {}, hfLinks: {}, pgNumEdit: null, trailingStartType: null,
  }, without(next, marks).toJSON())
  const left = back ? await different(was.bytes, back) : parts
  const kinds = left.size || !marks.length ? kindsOf(left, marks, without(doc, ofAgent(doc, isNew)).eq(was.doc)) : []
  const moves = movesOf(doc, isNew), places = placesOf(next, marks, moves), moved = new Set([...places.values()].flat(2)), rest = marks.filter((r) => !moved.has(r))
  // One place of a move without the other one would lose the text or double it. So the pairs must be sure, and equal texts have one format.
  const xml = new Map(parsed.blocks.map((block) => [block.docxIndex, block.originalXml ?? '']))
  const format = (half: RevisionRange[]) => [...new Set(half.map((r) => blockOf(next, [r])))].map((i) => unmarked(xml.get(next.child(i).attrs.docxIndex) ?? '')).join()
  const formats = new Map<string, string>()
  const sure = [...places].every(([m, both]) => both.map((half) => format(half!)).every((own) => (formats.get(m.old) ?? (formats.set(m.old, own), own)) === own))
  if (!kinds.length && (!sure || places.size < moves.length || [...places].some(([m, both]) => both.some((half) => placesOf(next, [...half!, ...rest], [m]).size)))) kinds.push('other')
  if (locked) kinds.push('protected')
  const changes = [...grouped(next, rest).map((group) => describe(next, [group])), ...[...places.values()].map((ranges) => describeMove(next, ranges))]
    .sort((a, b) => a.block - b.block)
  return { ...answer, changes, kinds, single: !kinds.length }
}

/** The undo list still has the step of the agent. An undo would bring back a mark that nobody decides any more. */
function forget(editor: Editor): void {
  const old = editor.state.plugins.find((p) => String((p as unknown as { key: string }).key).startsWith('history$'))
  if (!old) return
  editor.unregisterPlugin('history')
  editor.registerPlugin(history((old.spec as { config?: object }).config))
}

/** Tells the panel when the user edits, moves, decides, or selects a shown change. */
function look(editor: Editor, quiet = false): void {
  if (editor.isDestroyed || call) return
  const { doc, selection: { head } } = editor.state, now = shown.length ? follow(doc) : new Map<string, Place>()
  const list = JSON.stringify([...now].map(([id, { change, edited }]) => [id, change.block, change.from, change.old, change.new, edited]))
  const has = (ranges: RevisionRange[]) => ranges.length > 0 && head >= ranges[0]!.from && head <= Math.max(...ranges.map((r) => r.to))
  const focus = shown.find((c) => (c.batch ? [ofAgent(doc, inCall(c))] : (now.get(c.id)?.ranges ?? [])).some(has))?.id ?? ''
  const before = told
  told = { list, focus }
  if (quiet) return
  if (list !== before.list) tell({ type: 'dsh:review-changed' })
  if (focus && focus !== before.focus) tell({ type: 'dsh:review-focus', id: focus })
}

const watched = new WeakSet<Editor>()
function watch(editor: Editor): void {
  if (watched.has(editor)) return
  watched.add(editor)
  let timer: ReturnType<typeof setTimeout>
  editor.on('transaction', () => { clearTimeout(timer); if (shown.length) timer = setTimeout(() => look(editor), 200) })
}

export async function runReview(input: Record<string, any>, getCtx: () => FileActionContext, access: McpEditorAccess | null): Promise<unknown> {
  // A long document opens in parts. A change in a part that is not there yet is not gone.
  if (!/^(hello|cancel)$/.test(input.action)) await waitForFullContent()
  const editor = getCtx().editor!, locked = Boolean(access?.extras?.revisionsLocked)
  switch (input.action) {
    case 'hello': return { mutated: false, review: 1 }
    case 'begin': {
      call = null
      // Marks have a time in full seconds. The next call must have a time of its own.
      const known = new Set(ofAgent(editor.state.doc).map((r) => r.date ?? ''))
      while (known.has(revisionDateNow())) await pause()
      const { ctx, doc, bytes } = await written(getCtx)
      call = { doc, bytes, pageCount: ctx.pageCount, since: revisionDateNow(), known }
      return { mutated: false, ready: true }
    }
    case 'cancel': call = null; return { mutated: false }
    case 'end': {
      const was = call
      if (!was) throw new Error('no review call has begun')
      try { return await finish(was, getCtx, locked) } finally { call = null }
    }
    case 'show':
      shown = input.changes
      watch(editor)
      look(editor, true)
      return { mutated: false, shown: shown.length }
    case 'list': return { mutated: false, changes: listed(editor.state.doc), ...(editor.view.composing && { composing: true }) }
    case 'reveal': {
      const ranges = follow(editor.state.doc).get(input.id)?.ranges[0]
      if (!ranges) return { mutated: false, gone: true }
      selectRevision(editor, { ...ranges[0]!, to: Math.max(...ranges.map((r) => r.to)) })
      return { mutated: false }
    }
    case 'keep': case 'discard': {
      const { doc } = editor.state, keep = input.action === 'keep', now = follow(doc)
      const found = (input.changes as Shown[]).map((c) => {
        if (c.batch) return keep ? (locked ? [] : ofAgent(doc, inCall(c))) : null // the host discards it with its copy
        const place = now.get(c.id)
        return !locked && place && alike(place.change, c) ? place.ranges.flat() : null
      })
      if (found.includes(null)) return { mutated: false, done: false, changes: listed(doc) }
      applyRevisions(editor, found.flat() as RevisionRange[], keep ? 'accept' : 'reject')
      forget(editor)
      shown = shown.filter((c) => !(input.changes as Shown[]).some(({ id }) => id === c.id))
      look(editor, true)
      return { mutated: false, done: true }
    }
  }
  throw new Error(`dsh_review has no action "${String(input.action)}"`)
}
