// A stand-in for the editor. It answers `dsh_review` as in specs/004-word-excel-review/contracts/editor-review.md.
// A draft is JSON text. Excel: { "Sheet1!C2": { "v": 5 } }. Word: a list of blocks; a block is text, or { old, new, date }
// after an agent change, because Word keeps its marks in the file. Excel keeps its marks only in the open page.
// An operation with `quiet` answers `mutated: false`, as some tools of the real editor do although they changed
// something. The operation `read` changes nothing. In Excel, `insert_rows` and `delete_rows` move cells and marks at the row `at`.
// Each other operation is a kind of a batch.
// PowerPoint: a draft is a real small package, because the host compares it. There is no `dsh_review` and no mark. An operation is a step
// of deck.js with its `args`. Each save gives other bytes for the same parts, and after an undo the page says that it is not dirty.
import { isDeepStrictEqual as same } from 'node:util'
import { readFile, rm, writeFile } from 'node:fs/promises'
import { unzipSync, zipSync } from 'fflate'
import * as deck from './deck.js'

// The shown text of a cell with a number format is another one than its value.
const side = ({ v = '', f, s } = {}) => f ? { text: String(v), formula: f } : s?.n && typeof v === 'number' ? { text: '$' + Math.round(v), value: String(v) } : { text: String(v) }
const equal = (a, b) => a.formula || b.formula ? a.formula === b.formula : (a.value ?? a.text) === (b.value ?? b.text)
const names = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(name => !same(a[name], b[name]))

const sheets = {
  apply(page, { op, sheet = 'Sheet1', address, value, at, swap }) {
    const name = sheet + '!' + address
    // The editor turns a sort of up to some thousand cells into writes of single cells, and names no kind for it.
    if (swap) {
      const [a, b] = swap.map(cell => sheet + '!' + cell)
      return void ([page.data[a], page.data[b]] = [page.data[b], page.data[a]])
    }
    if (at) sheets.move(page, at, op === 'insert_rows' ? 1 : -1)
    if (op === 'set_cell') sheets.type(page, name, value)
    else if (op === 'set_formula') page.data[name] = { ...page.data[name], v: 0, f: value }
    else if (op !== 'read') page.data['#' + op] = (page.data['#' + op] ?? 0) + 1
  },
  type(page, name, value) {
    const { f, ...cell } = page.data[name] ?? {}
    page.data[name] = { ...cell, v: value }
  },
  // Moved cells are no changes, so the state from before the call moves too.
  move(page, at, by) {
    const to = cell => {
      const [, column, row] = /^(\D+)(\d+)$/.exec(cell)
      return row < at ? cell : row == at && by < 0 ? null : column + (+row + by)
    }
    const moved = data => Object.fromEntries(Object.entries(data).flatMap(([name, cell]) => {
      const [sheet, old] = name.split('!')
      return name[0] === '#' ? [[name, cell]] : to(old) ? [[sheet + '!' + to(old), cell]] : []
    }))
    page.data = moved(page.data)
    if (page.call) page.call.data = moved(page.call.data)
    for (const mark of page.marks) if (!mark.gone) Object.assign(mark, to(mark.cell) ? { cell: to(mark.cell) } : { gone: true })
  },
  end(page, { data }) {
    const all = names(data, page.data)
    const kinds = all.filter(name => name[0] === '#').map(name => name.slice(1))
    // With new or deleted rows, the editor does not know the old content of a cell.
    const rough = kinds.some(kind => /rows$/.test(kind))
    return {
      kinds,
      changes: all.filter(name => name[0] !== '#').map(name => {
        const [sheet, cell] = name.split('!')
        return { sheet, cell, new: side(page.data[name]), ...(!rough && { old: side(data[name]), data: data[name] ?? null }) }
      })
    }
  },
  list: page => page.marks.map(mark => {
    const { id, sheet, cell, old, data, batch } = mark
    if (mark.gone) return { id, gone: true }
    if (batch) return { id, sheet, cell, batch }
    const now = side(page.data[sheet + '!' + cell])
    return { id, sheet, cell, old, new: now, data, ...(!equal(now, mark.new) && { edited: true }) }
  }),
  fits: (page, change, action) => sheets.list(page).some(mark => mark.id === change.id && !mark.gone && !mark.edited &&
    (mark.batch ? action === 'keep' : equal(mark.new, change.new))),
  keep() {},
  discard(page, { sheet, cell, data }) {
    if (data) page.data[sheet + '!' + cell] = data
    else delete page.data[sheet + '!' + cell]
  }
}

const docs = {
  apply(page, { op, block, value, to }) {
    const now = page.data[block]
    // The editor removes its own open text at once, so a rejection of the new marks alone would not give it back.
    if (now?.date && ['replace', 'cut'].includes(op)) page.call?.others.push('other')
    if (op === 'replace') page.data[block] = { old: now.old ?? now, new: value, date: ++page.clock }
    else if (op === 'cut') now.new = value
    else if (op === 'move' && to !== undefined) {
      page.data.splice(block, 1)
      page.data.splice(to, 0, { old: now, new: now, date: ++page.clock, from: block, moved: true })
    }
    else if (op !== 'read') page.data.push('#' + op)
  },
  // The user types in a paragraph, or in the text of a change when `value` is a function.
  type(page, block, value) { page.data[block] = typeof value === 'function' ? { ...page.data[block], new: value(page.data[block].new) } : value },
  insert(page, block, text) { page.data.splice(block, 0, text) },
  end: (page, { clock, others, data }) => ({
    kinds: [...others, ...page.data.filter(block => block[0] === '#' && !data.includes(block)).map(block => block.slice(1))],
    changes: docs.all(page).filter(change => change.mark.date > clock),
    since: clock + 1,
    until: page.clock
  }),
  all: page => page.data.flatMap(({ old, new: text, date, from, moved }, block) =>
    date ? [{ block, old, new: text, mark: { date, kinds: ['del', 'ins'] }, ...(moved && { from, moved }) }] : []),
  // Word finds a shown change by the time of its call and its text. A text that is not the same any more is an edit in it.
  list: page => page.marks.map(({ id, batch, old, new: text, mark }) => {
    if (batch) return { id, batch }
    const now = docs.all(page).find(change => change.mark.date === mark.date)
    return now ? { id, ...now, ...(!same([now.old, now.new], [old, text]) && { edited: true }) } : { id, gone: true }
  }),
  fits: (page, change) => change.batch || docs.list(page).some(({ id, old, new: text }) => same([id, old, text], [change.id, change.old, change.new])),
  put(page, { since, until, mark = {} }, side) {
    page.data = page.data.map(block => block.date === mark.date || (block.date >= since && block.date <= until) ? block[side] ?? block : block)
  },
  keep: (page, change) => docs.put(page, change, 'new'),
  discard: (page, change) => docs.put(page, change, 'old')
}

const slides = {
  apply(page, { op, args = [], target, paragraphs }) {
    page.undo.push(page.data)
    if (op === 'setText') slides.set(page, target.slide.slice(2), paragraphs.map(({ runs }) => runs[0].text).join(' '))
    else if (op !== 'read') page.data = deck.change(page.data, deck[op](...args))
  },
  set(page, number, text) { page.data = deck.change(page.data, deck.title(number, text)) },
  type(page, number, text) {
    page.undo.push(page.data)
    slides.set(page, number, text)
  }
}
let saves = 0
const packed = data => zipSync(unzipSync(data), { mtime: new Date(2026, 0, 1, 0, 0, 2 * ++saves) })

const crashCopy = path => path + '.crash'

/** `version` 0 is an editor with no review part. `calculated` false is one whose formulas are not ready in time. */
export function reviewEditor({ version = 1, calculated = true } = {}) {
  const pages = new Map()
  const failures = new Map()

  const step = async name => {
    const failure = failures.get(name)
    failures.delete(name)
    if (typeof failure === 'function') return failure()
    if (failure) throw typeof failure === 'string' ? Error(failure) : failure
  }

  function review(page, part, { action, id, changes }) {
    switch (action) {
      case 'hello': return { review: version }
      case 'begin': page.call = { ...structuredClone({ data: page.data, clock: page.clock }), others: [] }; return { ready: true }
      case 'cancel': page.call = null; return {}
      case 'end': {
        if (!page.call) throw Error('No call has begun')
        const result = part.end(page, page.call)
        page.call = null
        return { ...result, single: !result.kinds.length }
      }
      case 'show': page.marks = structuredClone(changes); return { shown: changes.length }
      case 'list': return { changes: part.list(page) }
      case 'reveal':
        if (!part.list(page).some(mark => mark.id === id && !mark.gone && (part === sheets || !mark.batch))) return { gone: true }
        page.shown = id
        return {}
      case 'keep': case 'discard':
        if (!changes.every(change => part.fits(page, change, action))) return { done: false, changes: part.list(page) }
        for (const change of changes) part[action](page, change)
        page.marks = page.marks.filter(mark => !changes.some(change => change.id === mark.id))
        if (part === docs || action === 'discard') page.dirty = true
        return { done: true }
    }
    throw Error('Unknown action ' + action)
  }

  const calls = []
  const editor = {
    calculated,
    /** All calls, as name and input. */
    calls,
    /** The next step with this name fails: an action of the review, `edit` before it changes something, `edited` after it, or
     *  `save`, and `saved` after it. The failure is a text, an error, or a function that runs before the step. */
    fail: (name, failure = name + ' failed') => failures.set(name, failure),
    /** Opens the draft. A second time is a new page, which has no marks in Excel. */
    async show(doc) {
      const data = await readFile(doc.draft)
      pages.set(doc.id, { id: 'web:' + doc.id, path: doc.draft, kind: doc.kind, data: doc.kind === 'slides' ? data : JSON.parse(data), marks: [], undo: [],
        clock: Date.now(), edits: 0, dirty: false })
    },
    close: doc => pages.delete(doc.id),
    /** An edit of the user. */
    type(doc, place, value) {
      const page = pages.get(doc.id)
      ;({ docs, sheets, slides })[page.kind].type(page, place, value)
      page.dirty = true
      page.edits++
    },
    /** The user inserts (1) or deletes (-1) a row in Excel. */
    move(doc, at, by) {
      const page = pages.get(doc.id)
      sheets.move(page, at, by)
      page.dirty = true
      page.edits++
    },
    /** The user writes a new paragraph in Word. */
    insert(doc, block, text) {
      const page = pages.get(doc.id)
      docs.insert(page, block, text)
      page.dirty = true
      page.edits++
    },
    /** The user changes a presentation in another way than its text. */
    change(doc, ...steps) {
      const page = pages.get(doc.id)
      page.undo.push(page.data)
      page.data = deck.change(page.data, ...steps)
      page.dirty = true
    },
    /** The user takes back the last step, also one of the agent. PowerPoint says then that nothing is to save. */
    undo(doc) {
      const page = pages.get(doc.id)
      page.data = page.undo.pop()
      page.dirty = false
    },
    page: doc => pages.get(doc.id),
    /** Writes the draft, also when the page does it on its own. */
    write: page => writeFile(page.path, page.kind === 'slides' ? packed(page.data) : JSON.stringify(page.data)),
    /** The frames for PowerPoint are in the build of the editor. */
    hasSlideReview: async () => version > 0,
    /** Where Excel puts the copy that it writes while the user works. A save removes it. */
    crashCopy,

    start: async () => ({ origin: 'http://localhost:4100', token: 'test' }),
    async call(name, args) {
      calls.push([name, args])
      const { action, target, document, tool, input, ops = input?.ops } = args
      const all = [...pages.values()]
      if (action === 'list') return { documents: all.map(({ id, path, kind, dirty }) => ({ id, path, kind, dirty })) }
      const page = all.find(page => page.id === (target ?? document))
      if (!page) throw Error('No such document')
      if (action === 'save') {
        await step('save')
        await editor.write(page)
        await rm(crashCopy(page.path), { force: true })
        page.dirty = false
        await step('saved')
        return { saved: true }
      }
      if (name === 'read_sheet') return { cells: Object.fromEntries(Object.entries(page.data).map(([place, { v, f }]) => [place.split('!')[1], { value: v, formula: f }])) }
      // Word shows deleted text as deleted.
      if (name === 'read_document') return { blocks: page.data.map(block => block.date ? { deleted: block.old, text: block.new } : { text: block }) }
      if (name === 'read_deck') return { slides: deck.titles(page.data).map((text, index) => ({ index, id: 's_' + (index + 1), elements: [{ id: 'e_2', type: 'text', text }] })) }
      const part = { docs, sheets, slides }[page.kind]
      if (tool === 'dsh_review') {
        if (!version || part === slides) throw Error('Unknown tool dsh_review')
        await step(input.action)
        if (input.action === 'list' && part === docs && page.typing) return { mutated: false, composing: true, changes: part.list(page) }
        if (input.action === 'draft') {
          if (part === docs) throw Error('Unknown action draft')
          // With an open cell, the editor waits. With no edit since the last copy, it writes none.
          if (page.typing) return { done: false }
          if (page.stuck && page.dirty) return { done: false, failed: true, edits: page.edits }
          if (input.edits !== page.edits) await writeFile(crashCopy(page.path), JSON.stringify(page.data))
          return { done: true, edits: page.edits, same: input.edits === page.edits, changes: part.list(page) }
        }
        return { ...review(page, part, input), ...(part === sheets && input.action !== 'hello' && { calculated: editor.calculated }), mutated: false }
      }
      await step('edit')
      for (const op of ops) part.apply(page, op)
      if (ops.length) page.dirty = true
      await step('edited')
      return { applied: true, mutated: ops.some(op => !op.quiet) }
    }
  }
  return editor
}
