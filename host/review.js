// The review of agent changes: what is on the disk, and what it means. See specs/004-word-excel-review/data-model.md.
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { basename, dirname, extname, join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { fingerprint } from './deck.js'
import { digest } from './history.js'
import { privateFolder } from './platform.js'
import { batchOf, fullCall, isDeckFault, laterEdits, look, present as presentSlides, withDependents, without } from './slides.js'
import { Fault } from './texts.js'

const format = 1
const isOpen = change => change.state === 'open'
const decisions = new Map([['keep', 'kept'], ['discard', 'discarded']])

// What a side of a change has: the text of a Word change, or the value or the formula of a cell. The result of a formula
// changes with other cells, and the shown text with the format, so they do not count.
const content = side => side?.formula ? { formula: side.formula } : side?.value ?? side?.text ?? side
const same = (a, b) => isDeepStrictEqual(content(a), content(b))
const seen = ({ sheet, cell, block, old, new: now, kinds, cells, slides, order, shared, other }) => digest(JSON.stringify(slides
  ? [slides, order, shared, other] : [sheet, cell, block, content(old), content(now), kinds, cells?.length])).slice(0, 16)

// The editor names its operations, for example `insert_rows`, and the panel has words for these kinds. A name that is not here
// is `other`, so that no change is without a line.
const kinds = [
  ['sort', /^sort_range$/], ['rows', /_(rows|cols)(_hidden)?$/], ['cells', /^(fill|copy|move)_range$|^convert_to_values$/],
  ['format', /^(un)?merge_cells$|^set_(row_height|col_width)$|_conditional_formats?$/], ['page', /^set_page_setup$/], ['comment', /^set_note$/],
  ['sheet', /^(add|delete|duplicate|move|rename)_sheet$|^set_sheet_hidden$/], ['chart', /_(chart|shape|image|visual|sparkline)$/],
  ['table', /_table|_pivot$/], ['filter', /_filter/],
  ...['sort', 'rows', 'format', 'rich', 'formula', 'sheet', 'page', 'header', 'watermark', 'style', 'paragraph', 'comment', 'footnote', 'endnote', 'protected']
    .map(name => [name, new RegExp('^' + name + '$')])
]
const kindOf = name => kinds.find(([, names]) => names.test(name))?.[0] ?? 'other'

// An error text of the editor means that the call is over. Without one, for example after the time is over, it can still
// change the draft later.
const unanswered = error => error.name !== 'Error'

// Excel: one line for each cell. The first old content stays, so that Discard leads back to the state from before the review.
// Returns the lines whose content is the old one again.
function add(review, changes) {
  const call = review.starting
  const back = []
  for (const [i, change] of changes.entries()) {
    const line = review.changes.find(line => isOpen(line) && line.sheet && line.sheet === change.sheet && line.cell === change.cell)
    if (!line) review.changes.push({ id: call + '.' + i, call, state: 'open', ...change })
    else {
      Object.assign(line, { call, new: change.new })
      if (same(line.old, line.new)) back.push(line)
    }
  }
  return back
}

// Word: what the editor tells of a line now. When the user changed its text, `agent` keeps the one of the agent for the question before a
// Discard. It goes away when the text is the same again.
const sameText = (a, b) => a.old === b.old && a.new === b.new
function present(line, mark) {
  const agent = line.agent ?? { old: line.old, new: line.new }
  // A move whose other place is decided is no move any more.
  for (const name of ['from', 'moved', 'agent']) delete line[name]
  const { block, from, moved, old, new: now } = mark
  Object.assign(line, { block, old, new: now, mark: mark.mark, ...(moved && { from, moved }), ...(!sameText(agent, mark) && { agent }) })
}
// The older marks that a batch of Word changed. They are not in the list, and Keep of the batch takes them too.
const follows = (parts, marks) => parts.filter(part => {
  const [mark] = marks.get(part.id) ?? [{ gone: true }]
  if (!mark.gone) present(part, mark)
  return !mark.gone
})

// A batch is one line. The lines from before get their present places first. A line that the batch wrote over or deleted cannot be
// decided any more, so it is a part of the batch, and the copy from before the batch has it. `marks` is the list of the editor.
function addBatch(review, { changes, kinds, since, until }, marks, word) {
  const call = review.starting
  const cells = word ? undefined : changes.map(({ sheet, cell }) => ({ sheet, cell }))
  const written = new Set(cells?.map(({ sheet, cell }) => sheet + '!' + cell))
  const earlier = []
  const parts = []
  for (const line of review.changes.filter(isOpen)) {
    const [mark = { gone: true }] = marks.get(line.id) ?? []
    const { sheet, cell, old, new: now, gone, edited } = mark
    if (line.batch) Object.assign(line, word ? { parts: follows(line.parts, marks) } : { cells: places(marks.get(line.id)) })
    else if (gone || (word ? !sameText(line, mark) : written.has(sheet + '!' + cell))) {
      earlier.push(line.id)
      if (word) parts.push(...follows([line], marks))
    } else if (word) present(line, mark)
    else Object.assign(line, { sheet, cell, old, new: edited ? line.new : now })
  }
  review.changes = review.changes.filter(line => !earlier.includes(line.id))
  review.changes.push({ id: call + '.0', call, state: 'open', batch: true, kinds: [...new Set(kinds.length ? kinds.map(kindOf) : ['other'])],
    ...(word ? { count: changes.length, since, until, parts } : { cells }), earlier })
}
const places = (marks = []) => marks.filter(mark => !mark.gone).map(({ sheet, cell }) => ({ sheet, cell }))

// What the editor marks and finds again. The single lines come first, because the box at a cell belongs to the first mark. Excel marks
// each cell of a batch, and Word finds its marks by the times of the call.
const marked = ({ changes }) => [...changes.filter(line => isOpen(line) && !line.batch),
  ...changes.filter(line => isOpen(line) && line.batch).flatMap(({ id, cells, since, until, parts }) =>
    cells ? cells.map(place => ({ id, ...place, batch: true })) : [{ id, batch: true, since, until }, ...parts])]

// What the agent reads about a decision: the place, and never the content.
const told = ({ sheet, cell, block, state, batch, kinds, cells = [], slides, order, shared, other }) => {
  if (slides) {
    const places = ['changed', 'new', 'deleted'].map(state => [state, slides.filter(slide => slide.state === state).map(({ place }) => place)])
      .filter(([, list]) => list.length).map(([state, list]) => (state === 'changed' ? '' : state + ' ') + (list.length > 1 ? 'slides ' : 'slide ') + list.join(', '))
    return { place: [...places, ...(order ? ['order of the slides'] : []), ...new Set(shared.map(({ kind }) => kind)), ...other.map(kind => kind === 'file' ? 'full file' : kind)]
      .join(', '), decision: state }
  }
  const sheets = [...new Set(cells.map(place => place.sheet))].join(', ')
  return { place: batch ? kinds.join(', ') + (sheets && ' on ' + sheets) : sheet ? sheet + '!' + cell : 'block ' + block, decision: state }
}

// The report after a Discard of a batch leads back to `before`. What came after it is discarded. A line whose decision or content went
// back is open again, and the agent hears that only when it knows of the decision. The lines of `rest` get their decision next.
function returned(review, before, rest) {
  const known = line => !review.report.some(entry => isDeepStrictEqual(entry, told(line)))
  const now = new Map(review.changes.map(line => [line.id, line]))
  const covered = review.changes.flatMap(line => line.earlier ?? [])
  const gone = review.changes.filter(line => !before.changes.some(({ id }) => id === line.id) && !(line.state === 'discarded' && known(line)))
  const again = before.changes.filter(line => {
    const present = now.get(line.id)
    if (!isOpen(line) || rest.includes(line)) return false
    return present ? present.call !== line.call || (!isOpen(present) && known(present)) : !covered.includes(line.id)
  })
  return [...before.report, ...gone.map(line => told({ ...line, state: 'discarded' })), ...again.map(line => told({ ...line, state: 'open' }))]
}

// `none` after the last decision means that the original stays as it is.
export function life(review) {
  if (!review) return 'none'
  if (review.starting || review.changes.some(isOpen)) return 'open'
  return review.edited || review.changes.some(change => change.state !== 'discarded') ? 'decided' : 'none'
}

// The editor packs a presentation again with each save, so only its parts can be compared.
export const isSame = (doc, a, b) => digest(a) === digest(b) || (doc.kind === 'slides' && fingerprint(a) === fingerprint(b))

// `doc.review` is the review of an open document. Only one thing at a time works on it, see `Documents.alone`.
export class Reviews {
  constructor(root, store) {
    this.root = join(root, 'reviews')
    this.store = store
  }

  // The settings of the user for all files. Without a readable setting, the review is on.
  async settings({ review } = {}) {
    const folder = dirname(this.root)
    const file = join(folder, 'settings.json')
    if (review !== undefined && typeof review !== 'boolean') throw new Fault('request.action')
    return this.store.exclusive(file, async () => {
      const settings = await readFile(file, 'utf8').then(JSON.parse).catch(() => null)
      if (review === undefined) return { review: settings?.review !== false }
      await this.put(folder, file, JSON.stringify({ ...settings, review }))
      return { review }
    })
  }

  dir(doc) {
    return join(this.root, digest(JSON.stringify([doc.session, doc.file])))
  }

  copy(doc, number) {
    return join(this.dir(doc), 'before-' + number + extname(doc.file).toLowerCase())
  }

  // The draft of a new review is the same as the original.
  create({ session, path, file, kind, base }) {
    return { format, session, path, file, kind, base, draft: null, ours: base, edited: false, calls: [], changes: [], starting: null, report: [] }
  }

  async load(doc) {
    let text
    try { text = await readFile(join(this.dir(doc), 'review.json'), 'utf8') }
    catch (error) { if (error.code === 'ENOENT') return null; throw error }
    let review
    try { review = JSON.parse(text) } catch (error) { throw new Fault('review.broken', {}, { cause: error }) }
    if (review?.format > format) throw new Fault('review.newer')
    if (review?.format !== format) throw new Fault('review.broken')
    return review
  }

  // A sudden stop leaves the old file or the new one, never a part of one.
  async put(folder, file, data) {
    privateFolder(folder)
    await mkdir(folder, { recursive: true })
    await writeFile(file + '.tmp', data, { mode: 0o600, flush: true })
    await rename(file + '.tmp', file)
  }

  // The lines are correct only for one draft, so both are a pair on the disk: first a copy of the draft in a new file, and then the
  // review that names it. A stop at any step leaves the old pair or the new one. The editor can write its own file at any time, so
  // that file is not read after a stop.
  async write(doc, review, data) {
    const folder = this.dir(doc)
    if (data) {
      review.ours = digest(data)
      review.draft = 'draft-' + review.ours.slice(0, 16) + extname(doc.file).toLowerCase()
      if (doc.kind === 'slides') Object.assign(review, look(data))
      await this.put(folder, join(folder, review.draft), data)
    }
    await this.put(folder, join(folder, 'review.json'), JSON.stringify(review))
    if (!data) return
    doc.kept = Date.now()
    doc.ahead = false
    for (const name of await readdir(folder).catch(() => [])) {
      if (name.startsWith('draft-') && name !== review.draft) await rm(join(folder, name), { force: true }).catch(() => {})
    }
  }

  // Before an agent call: the copy comes first, so that `starting` always has one. After the Discard of a batch, its line is there
  // and its call is not, so both have a part in the next number.
  async begin(doc, review, data) {
    const number = 1 + Math.max(0, ...review.calls.map(call => call.number), ...review.changes.map(line => line.call))
    await this.put(this.dir(doc), this.copy(doc, number), data ?? await readFile(doc.draft))
    const { changes, report, edited } = structuredClone(review)
    review.calls.push({ number, time: Date.now(), before: { changes, report, edited } })
    review.starting = number
    await this.write(doc, review)
  }

  // After it, `data` is the new draft. A call that changed nothing has none, and leaves nothing behind.
  async end(doc, review, data) {
    const { number } = review.calls.at(-1)
    review.starting = null
    if (!data) {
      review.calls.pop()
      if (!review.calls.length) return this.remove(doc)
    }
    await this.write(doc, review, data)
    if (!data) await rm(this.copy(doc, number), { force: true })
  }

  before(doc, number) {
    return readFile(this.copy(doc, number))
  }

  // The review ends with its first file; a stop after that leaves only copies that nothing reads.
  async remove(doc) {
    await rm(join(this.dir(doc), 'review.json'), { force: true })
    await rm(this.dir(doc), { recursive: true, force: true })
  }

  // The last step of a review. `ended` is a review that the user left for another version of the file.
  async close(doc, review, ended) {
    // The note for the agent is less important than the file of the user, so a fault with it stops nothing.
    if (ended || review.report.length) await this.report(doc, ended ? { ended } : { report: review.report }).catch(() => {})
    await this.remove(doc)
  }

  // The decisions of the reviews that ended are in one file for each conversation, until the next message to the agent.
  reports(session) {
    return join(this.root, 'report-' + digest(session) + '.json')
  }

  async reported(file) {
    const list = await readFile(file, 'utf8').then(JSON.parse).catch(() => [])
    return Array.isArray(list) ? list.filter(entry => entry?.ended || (Array.isArray(entry?.report) && entry.report.every(Boolean))) : []
  }

  async report({ session, path }, entry) {
    const file = this.reports(session)
    await this.store.exclusive(file, async () => {
      await this.put(this.root, file, JSON.stringify([...await this.reported(file), { path, ...entry }]))
    })
  }

  // What the agent has to know with the next message. Each entry comes only one time.
  async news(session) {
    const file = this.reports(session)
    const news = await this.store.exclusive(file, async () => {
      const list = await this.reported(file)
      await rm(file, { force: true, recursive: true })
      return list
    })
    for (const doc of this.store.docs.values()) {
      if (doc.session !== session || !doc.review?.report.length || doc.reopen) continue
      await this.store.exclusive(doc.file, async () => {
        // The lines in memory can be newer than the draft on the disk, so only the report changes there.
        const saved = await this.load(doc)
        if (doc.reopen || !doc.review || !saved) return
        const heard = review => ({ ...review, report: [], calls: review.calls.map(call => ({ ...call, before: { ...call.before, report: [] } })) })
        await this.write(doc, heard(saved))
        news.push({ path: doc.path, report: doc.review.report })
        doc.review = heard(doc.review)
        // A fault with one file must not lose the decisions of the others. Its own ones come with the next message.
      }).catch(() => {})
    }
    return news
  }

  // `version` grows when the panel must load the list again.
  set(doc, review) {
    const lines = review => JSON.stringify([review?.changes.map(change => [change.id, change.state, seen(change)]), review?.deck?.map(({ id }) => id)])
    if (lines(doc.review) !== lines(review)) doc.version = (doc.version ?? 0) + 1
    doc.review = review
  }

  state(doc) {
    return { state: life(doc.review), open: doc.review?.changes.filter(isOpen).length ?? 0, version: doc.version ?? 0 }
  }

  async ask(doc, action, more) {
    const { id } = await this.store.target(doc)
    return this.store.runtime.call(doc.kind === 'docs' ? 'run_docx_tool' : 'run_xlsx_tool',
      { document: id, tool: 'dsh_review', input: { ...more, action } })
  }

  // The present list of the editor. A batch has one entry for each of its cells.
  async marks(doc, list) {
    const marks = new Map()
    for (const mark of list ?? (await this.ask(doc, 'list')).changes) marks.set(mark.id, [...marks.get(mark.id) ?? [], mark])
    return marks
  }

  // An editor from an older build does not know the question.
  async ready(doc) {
    await this.store.target(doc)
    if (doc.kind === 'slides') {
      if (await this.store.runtime.hasSlideReview()) return
      throw new Fault('engine.review')
    }
    let cause
    const answer = await this.ask(doc, 'hello').catch(error => { cause = error })
    if (cause && unanswered(cause)) throw cause
    if (answer?.review !== 1) throw new Fault('engine.review', {}, { cause })
  }

  // The result of a review needs the present results of its formulas. The editor waits up to 10 seconds for them.
  async calculated(doc) {
    if (doc.kind === 'sheets' && (await this.ask(doc, 'list')).calculated === false) throw new Fault('review.calculating')
  }

  // The draft of a review from before. After a stop in the middle of a call, it is the copy from before the call.
  async draft(doc, review) {
    try {
      if (review.starting) return await this.before(doc, review.starting)
      const data = await readFile(join(this.dir(doc), basename(review.draft)))
      if (digest(data) !== review.ours) throw Error('The draft is damaged')
      return data
    } catch (cause) { throw new Fault('review.broken', {}, { cause }) }
  }

  // The way out of a review that cannot be read, with the consent of the user. The newest draft goes to the versions, or the last copy
  // from before a call when there is no draft. Answers if there was one.
  async leave(doc) {
    const folder = this.dir(doc)
    const copies = await Promise.all((await readdir(folder)).filter(name => /^(draft|before)-\w+\.\w+$/.test(name)).map(async name => {
      const [, kind, key] = /^(\w+)-(\w+)/.exec(name)
      return { name, key, draft: kind === 'draft', age: kind === 'draft' ? (await stat(join(folder, name))).mtimeMs : Number(key) }
    }))
    for (const { name, key, draft } of copies.sort((a, b) => b.draft - a.draft || b.age - a.age)) {
      const data = await readFile(join(folder, name)).catch(() => '')
      if (!data.length || (draft && !digest(data).startsWith(key))) continue
      await this.store.history.record(doc, data, 'local')
      await this.close(doc, null, true)
      return true
    }
    await this.close(doc, null, true)
    return false
  }

  // Writes the draft of a new document: the original, or the draft of a review from before. `original` is missing when the file was
  // moved or deleted. `endReview` is the consent to end a review that cannot be read. The answer has `draft`, if there was a readable
  // draft in it, and `recovered`, if an unfinished change of the agent is gone.
  async resume(doc, original, endReview) {
    const answer = {}
    let review
    let data = original
    try {
      review = await this.load(doc)
      if (review) data = await this.draft(doc, review)
    } catch (error) {
      if (endReview !== true || !['review.broken', 'review.newer'].includes(error.key)) throw error
      // With no original to open, the draft in the versions could not be reached.
      if (!original) throw new Fault('file.missing', {}, { cause: error })
      answer.draft = await this.leave(doc)
      review = null
    }
    if (review) {
      if (review.starting) answer.recovered = true
      // The stop came in the first call, or after the last step: there is nothing to save, or the original has the result.
      if (life(review) === 'none' || (review.starting && review.calls.length === 1 && digest(data) === review.base) ||
          (life(review) === 'decided' && original && isSame(doc, data, original))) {
        await this.close(doc, review)
        review = null
        data = original
      }
    }
    if (!data) throw new Fault('file.missing')
    await writeFile(doc.draft, data, { flag: 'wx' })
    if (!review) return answer
    doc.base = review.base
    if (review.starting) await this.end(doc, review)
    if (review.calls.length) this.set(doc, review)
    return answer
  }

  // Another conversation with a review of this file.
  async elsewhere({ session, file }) {
    const review = (await this.stored()).find(review => review.file === file && review.session !== session && life(review) !== 'none')
    return review && { session: review.session, count: review.changes.filter(isOpen).length }
  }

  // The reviews on the disk. One that cannot be read says so when its file opens.
  async stored() {
    const names = await readdir(this.root).catch(() => [])
    const all = await Promise.all(names.map(name => readFile(join(this.root, name, 'review.json'), 'utf8').then(JSON.parse).catch(() => null)))
    return all.filter(review => review?.format === format)
  }

  // The reviews of this conversation with open changes. After a restart, a file opens only when the user selects its tab, and until
  // then its review is only on the disk.
  async waiting(session) {
    return (await this.stored()).filter(review => review.session === session && review.changes.some(isOpen))
      .map(({ path, file, changes }) => ({ path, file, open: changes.filter(isOpen).length }))
  }

  // The page does not show the draft of the pair, for example after the editor saved its file and the page closed. The places of the lines
  // are only right for the pair, so the file opens again from there. What the page has goes to the versions first.
  async aside(doc) {
    const { store } = this
    const tab = await store.target(doc).catch(() => null)
    const data = tab?.dirty ? await store.flush(doc, tab) : await readFile(doc.draft)
    if (!doc.ahead || tab?.dirty) {
      await store.history.record(doc, data, 'local')
      doc.aside = true
    }
    doc.reopen = true
  }

  // The open lines get the present place and content of their marks. In Excel, an edit of the user closes a line. In Word, a button of the
  // editor does this, and a text that the user types in a change is a part of it. An undo opens the line again. Only in memory: the
  // disk has the lines of the draft that is on the disk, and a new page starts from there.
  async follow(doc, list) {
    if (life(doc.review) !== 'open' || doc.kind === 'slides') return
    const word = doc.kind === 'docs'
    let now = await this.marks(doc, list)
    // A new page has no marks. The ones of Word are in the file, so there the page can also be newer than the lines.
    if (marked(doc.review).some(({ id }) => !now.has(id))) {
      const { dirty } = await this.store.target(doc)
      const newer = dirty || digest(await readFile(doc.draft)) !== doc.review.ours
      if (newer && !word) {
        await this.aside(doc)
        throw new Fault('document.reloaded')
      }
      this.set(doc, await this.load(doc) ?? doc.review)
      await this.ask(doc, 'show', { changes: marked(doc.review) })
      now = await this.marks(doc)
      // The page has the draft of the lines, so each one is there. If not, the page is not complete, and nobody decided anything.
      if (!newer && [...now.values()].flat().some(mark => mark.gone)) {
        await this.ask(doc, 'show', { changes: [] })
        throw new Fault('review.loading')
      }
    }
    const review = structuredClone(doc.review)
    for (const line of review.changes.filter(line => isOpen(line) || line.state === 'edited')) {
      if (line.batch) {
        // Only the user decides on a batch, also when they edited or deleted its cells.
        Object.assign(line, word ? { parts: follows(line.parts, now) } : { cells: places(now.get(line.id)) })
        continue
      }
      // When rows move, the editor also moves the places in the formulas, so only the editor knows what an edit is.
      const [mark] = now.get(line.id) ?? [{ gone: true }]
      const { sheet, cell, old = line.old, new: shown = line.new, gone, edited } = mark
      if (!gone && (word || !edited)) {
        if (!isOpen(line)) {
          // The agent must not hear of an edit that is not there any more.
          const { place } = told(line)
          const at = review.report.findLastIndex(entry => entry.place === place && entry.decision === 'edited')
          if (at >= 0) review.report.splice(at, 1)
        }
        if (word) present(line, mark)
        else Object.assign(line, { sheet, cell, old, new: shown })
        line.state = 'open'
      } else if (isOpen(line)) {
        line.state = 'edited'
        review.report.push(told(line))
      }
    }
    this.set(doc, review)
  }

  // Before each step of the host: what is in the draft and not from the last step is an edit of the user. `always` is for a copy: it
  // saves the draft also when the editor says that nothing changed. `told` is after a save of the page: it saves nothing again, because the
  // page tells of each save, and this would go on as long as the user types. The next draft has what came later.
  async refresh(doc, always = false, told = false) {
    if (doc.kind === 'slides') return this.refreshDeck(doc, told)
    await this.follow(doc)
    const tab = await this.store.target(doc)
    const draft = await readFile(doc.draft)
    if (told && life(doc.review) === 'open' && (tab.dirty || digest(draft) === doc.review.ours)) return
    const review = structuredClone(doc.review)
    if (tab.dirty || digest(draft) !== review.ours) review.edited = review.calls.at(-1).number
    const data = tab.dirty || always ? await this.store.flush(doc, tab) : draft
    await this.write(doc, review, data)
    this.set(doc, review)
    return data
  }

  // After an undo, the editor says that a presentation is not dirty, although its last save has the edit. So each step saves it and compares
  // the parts. If they are the ones from after the last step of the host, the user edited nothing since then.
  async refreshDeck(doc, told) {
    const data = told ? await readFile(doc.draft) : await this.flush(doc)
    const print = fingerprint(data)
    if (print === doc.review.print) return data
    const review = structuredClone(doc.review)
    review.edited = print === review.last.print ? review.last.edited : review.calls.at(-1).number
    await this.write(doc, review, data)
    this.set(doc, review)
    return data
  }

  async flush(doc) {
    return this.store.flush(doc, await this.store.target(doc))
  }

  // While the user works, their edits go to the disk. A save in Excel loads the page again, and that would lose what they type. So Excel
  // writes a copy next to its own files and answers with the places of the lines at that moment. Answers false when a cell or a composition is open.
  // It cannot write some edits together, for example a new row and a new name. Then a save comes when the user makes a pause.
  async keep(doc) {
    const { store } = this
    const tab = await store.target(doc)
    if (doc.kind === 'slides') return this.keepDeck(doc, tab)
    if (doc.kind === 'docs' || !tab.dirty) {
      if (!tab.dirty && digest(await readFile(doc.draft)) === doc.review.ours) return true
      // The letters of an open composition of an input method are not the text that the user wants.
      if (doc.kind === 'docs' && (await this.ask(doc, 'list')).composing) return false
      await this.refresh(doc)
      return true
    }
    const { done, same, failed, edits, changes } = await this.ask(doc, 'draft', { edits: doc.edits })
    if (failed) {
      doc.failed = { edits, tries: doc.failed?.edits === edits ? doc.failed.tries + 1 : 1 }
      if (doc.failed.tries !== 2) return false
      await this.refresh(doc)
      return true
    }
    if (!done || same) return done
    const data = await readFile(store.runtime.crashCopy(tab.path))
    await this.follow(doc, changes)
    const review = structuredClone(doc.review)
    review.edited = review.calls.at(-1).number
    await this.write(doc, review, data)
    // The file of the editor is older than this copy.
    doc.ahead = true
    doc.edits = edits
    this.set(doc, review)
    return true
  }

  // A save loses nothing that the user types. It also comes when the editor says that nothing is to save, because of an undo, but not
  // so often for a large file.
  async keepDeck(doc, tab) {
    if (!tab.dirty && Date.now() - (doc.kept ?? 0) < 400 * (doc.slow ?? 0)) return false
    const start = Date.now()
    await this.refresh(doc)
    doc.slow = Date.now() - start
    return true
  }

  // A review starts with a draft that is the same as the original, so that it can also end with the original as it is. Else the draft is saved
  // first. Returns the draft.
  async start(doc) {
    const { store } = this
    const draft = await readFile(doc.draft)
    if (!doc.review && !(await store.target(doc)).dirty && store.isBase(doc, draft)) {
      if (doc.kind !== 'slides') return draft
      // The page can be older than its file, see `refreshDeck`.
      const original = await readFile(doc.file)
      const data = await this.flush(doc)
      if (digest(original) === doc.base && !batchOf(original, data)) return original
    }
    await store.write(doc)
    return readFile(doc.draft)
  }

  // One call of the agent. The draft from before it is on the disk until the review has the call, so that a fault and a
  // sudden stop at any step lead back to it.
  async change(doc, run, names = []) {
    const { store } = this
    const slides = doc.kind === 'slides'
    const copy = life(doc.review) === 'open' ? (await this.refresh(doc), await readFile(doc.draft)) : await this.start(doc)
    const review = structuredClone(doc.review ?? this.create(doc))
    await this.begin(doc, review, copy)
    let typed, result, fault, changed, batch
    try {
      if (!slides) await this.ask(doc, 'begin')
      typed = (await store.target(doc)).dirty
      try { result = await run() }
      catch (error) {
        if (unanswered(error)) throw error
        fault = error
      }
      // Only a comparison counts. `mutated` of the call is wrong for some tools (B-004-6). In PowerPoint, the host compares the files.
      const data = slides && await this.flush(doc)
      const answer = slides ? batchOf(copy, data) : await this.ask(doc, 'end')
      batch = slides || !answer.single
      changed = slides ? !!answer : batch || answer.changes.length > 0
      // The editor writes a sort of a small range cell by cell and names no kind. One of these cells alone would mix the rows.
      const sorts = names.filter(name => kindOf(name) === 'sort')
      if (sorts.length) {
        batch = true
        answer.kinds.push(...sorts)
      }
      if (!changed) {
        await this.end(doc, review)
        if (slides && !doc.review) doc.packed = digest(data)
      } else if (fault) throw fault
      else if (result?.ok === false || result?.applied === false) throw new Fault('quick.refused')
      else {
        if (typed) review.edited = review.starting
        if (slides) {
          const call = review.starting
          review.changes.push({ id: call + '.0', call, state: 'open', batch: true, ...answer, ...(typed && { typed }) })
          review.last = { print: fingerprint(data), edited: review.edited }
          await this.end(doc, review, data)
          this.set(doc, review)
          return { ...(typeof result === 'object' && result), mutated: true, applied: true, saved: false, review: { open: this.state(doc).open, batch } }
        }
        const { changes } = answer
        const word = doc.kind === 'docs'
        const back = batch ? [] : add(review, changes)
        if (batch) addBatch(review, answer, await this.marks(doc), word)
        await this.ask(doc, 'show', { changes: marked(review) })
        // The text is the old one again, but the type can be another one. The editor puts the exact cell back.
        if (back.length && (await this.ask(doc, 'discard', { changes: back })).done) {
          review.changes = review.changes.filter(line => !back.includes(line))
        }
        await this.end(doc, review, await store.flush(doc, await store.target(doc)))
        this.set(doc, review)
      }
    } catch (error) {
      // What the user typed just before the call goes to the versions. The next opening puts the copy back.
      if (typed) {
        await store.target(doc).then(tab => store.flush(doc, tab)).then(data => store.history.record(doc, data, 'local')).then(() => { doc.aside = true }).catch(() => {})
      }
      doc.reopen = true
      throw error
    }
    if (fault) throw fault
    if (!changed) return result
    const { open } = this.state(doc)
    if (life(review) === 'none') await this.finish(doc)
    return { ...(typeof result === 'object' && result), mutated: true, applied: true, saved: false, review: { open, batch } }
  }

  // The three actions of the panel, see contracts/host-api.md. The slides of a list must have their present places.
  async review(doc) {
    if (doc.kind === 'slides' && life(doc.review) === 'open') await this.refresh(doc)
    await this.follow(doc)
    const { changes = [], edited = false, deck } = doc.review ?? {}
    return { ...this.state(doc), edited: !!edited, changes: changes.map(({ data, mark, cells, since, until, parts, agent, from, to, typed, ...line }) => ({
      ...line, ...(doc.kind !== 'slides' && from !== undefined && { from }), ...(agent && { edited: true }),
      ...(line.slides ? { slides: presentSlides(line.slides, deck) } : line.batch && { count: cells?.length ?? line.count, earlier: line.earlier.length }),
      seen: seen({ ...line, cells })
    })) }
  }

  // In PowerPoint, the panel tells the page itself which slide to show.
  async reveal(doc, { change: id }) {
    if (doc.kind === 'slides') throw new Fault('request.action')
    const show = async () => {
      const line = doc.review?.changes.find(line => line.id === id && isOpen(line))
      return !!line && !(await this.ask(doc, 'reveal', { id })).gone
    }
    // A new page has no marks yet.
    if (await show() || (await this.follow(doc), await show())) return { shown: true }
    // A batch can have no place, for example a new page setup.
    if (doc.review?.changes.some(line => line.id === id && isOpen(line) && line.batch)) return { shown: false }
    return { ...this.state(doc), changed: true }
  }

  async decide(doc, { decision, changes, all, version, confirmed }) {
    const { store } = this
    const state = decisions.get(decision)
    if (!state) throw new Fault('request.action')
    if (life(doc.review) === 'open') await this.refresh(doc)
    if (life(doc.review) === 'open') {
      const asked = [changes ?? []].flat()
      const lines = doc.review.changes.filter(line => isOpen(line) &&
        (all ? version === doc.version : asked.some(change => change?.id === line.id && change.seen === seen(line))))
      const changed = () => ({ ...this.state(doc), changed: true })
      if (!lines.length || (!all && lines.length !== asked.length)) return changed()
      const slides = doc.kind === 'slides'
      if (state === 'discarded' && slides) return this.takeBack(doc, lines, confirmed)
      if (state === 'discarded' && lines.some(line => line.batch)) return this.back(doc, lines, !!all, confirmed)
      const texts = state === 'discarded' ? lines.filter(line => line.agent).length : 0
      if (texts) {
        if (!isDeepStrictEqual(confirmed, { texts })) return { ...this.state(doc), confirm: { texts } }
        await store.history.record(doc, await readFile(doc.draft), 'review')
      }
      const review = structuredClone(doc.review)
      // A batch in Excel can have no cell, for example a new page setup. Then there is no mark to remove.
      const places = lines.filter(line => !slides && (!line.cells || line.cells.length))
        .flatMap(line => line.batch ? [{ id: line.id, batch: true, since: line.since, until: line.until }, ...line.parts ?? []] : [line])
      try {
        if (places.length && !(await this.ask(doc, decision, { changes: places })).done) return changed()
        const ids = new Set(lines.map(line => line.id))
        for (const line of review.changes.filter(line => ids.has(line.id))) {
          line.state = state
          review.report.push(told(line))
        }
        // In Excel, Keep removes only the marks, and a save would load the page again.
        const data = (doc.kind === 'docs' || decision === 'discard') && await store.flush(doc, await store.target(doc))
        if ((await store.target(doc)).dirty) review.edited = review.calls.at(-1).number
        await this.write(doc, review, data)
      } catch (error) {
        // The page can be ahead of the disk now. The next opening starts from the disk.
        doc.reopen = true
        throw error
      }
      this.set(doc, review)
    }
    const end = await this.finish(doc)
    return { ...this.state(doc), ...end }
  }

  // Discard of a batch: the copy from before its call opens again, as after a version change. All that came after the call goes away
  // too. The user hears of that first, and the removed state goes to the versions first. `rest` are the lines of the copy that the
  // user discarded, or discards now with all others. The panel sends them when the file is open again.
  async back(doc, lines, all, confirmed) {
    const { store } = this
    const { review } = doc
    const number = Math.min(...lines.filter(line => line.batch).map(line => line.call))
    const { before } = review.calls.find(call => call.number === number)
    const asked = new Set(lines.map(line => line.id))
    const now = new Map(review.changes.map(line => [line.id, line]))
    const state = id => now.get(id)?.state
    const later = review.changes.filter(line => line.call > number && !asked.has(line.id) && ['open', 'kept'].includes(line.state))
    // The line of a later call can have the number of the next one, or it went away because the cell had its old content again.
    const calls = all ? [] : review.calls.filter(call => call.number > number && !review.changes.some(line => line.call === call.number))
    const decisions = before.changes.filter(line => isOpen(line) && state(line.id) === 'kept' && !later.includes(now.get(line.id)))
    const confirm = { edits: review.edited >= number, changes: later.length + calls.length, decisions: decisions.length }
    // The agent can work while the question is on the screen, so the consent counts only for what the question said.
    if ((confirm.edits || confirm.changes || confirm.decisions) && !isDeepStrictEqual(confirmed, confirm)) return { ...this.state(doc), confirm }
    const rest = before.changes.filter(line => isOpen(line) &&
      (state(line.id) === 'discarded' || asked.has(line.id) || (all && state(line.id) !== 'kept')))
    const nothing = !before.edited && before.changes.every(line => line.state === 'discarded' || rest.includes(line))
    const data = await this.before(doc, number).catch(cause => { throw new Fault('review.copy', {}, { cause }) })
    await store.history.record(doc, await readFile(doc.draft), 'review')
    if ((await store.target(doc)).dirty) return { ...this.state(doc), changed: true }
    doc.reopen = true
    if (nothing) {
      // As in `finish`: nothing of the agent and nothing of the user is left.
      await this.close(doc, { ...review, report: [...review.report.filter(entry => entry.decision === 'discarded'),
        ...review.changes.filter(line => line.state !== 'discarded').map(line => told({ ...line, state: 'discarded' }))] })
      this.set(doc, null)
      return { ...this.state(doc), unchanged: true }
    }
    const batch = { ...now.get(number + '.0'), state: 'discarded' }
    await this.write(doc, {
      ...review, edited: before.edited, changes: [...before.changes, batch], calls: review.calls.filter(call => call.number < number),
      report: returned(review, before, rest)
    }, data)
    for (const call of review.calls) if (call.number >= number) await rm(this.copy(doc, call.number), { force: true }).catch(() => {})
    return { reopen: true, rest: rest.map(line => ({ id: line.id, seen: seen(line) })) }
  }

  // Discard in PowerPoint: the slides of the batches, and of each later batch that needs them, go back in the draft, and all other slides stay.
  // When that is not possible, or when nothing else came later, the copy from before the first of these batches goes back. The user hears
  // first what else goes away, and the present draft goes to the versions first. The file opens again from the new draft.
  async takeBack(doc, lines, confirmed) {
    const { store } = this
    const { review } = doc
    const now = await readFile(doc.draft)
    const copy = number => this.before(doc, number).catch(cause => { throw new Fault('review.copy', {}, { cause }) })
    const alive = review.changes.filter(line => ['open', 'kept'].includes(line.state))
    const asked = lines.map(line => line.id)
    const some = withDependents(alive, asked)
    const first = some[0].call
    const later = alive.filter(line => line.call >= first)
    let list = some, data, lost
    if (some.length < later.length || review.edited >= first) {
      lost = { edits: review.edited >= fullCall(some), ...laterEdits(some, review.deck) }
      data = await without(now, some, copy).catch(error => { if (!isDeckFault(error)) throw error })
    }
    const whole = !data
    if (whole) {
      // This copy still has the earlier batches that the user discarded after it was made.
      const { before } = review.calls.find(call => call.number === first)
      const gone = before.changes.filter(line => line.state !== 'discarded' && review.changes.find(({ id }) => id === line.id).state === 'discarded')
      list = later
      lost = { edits: review.edited >= first, slides: [], order: false }
      data = await without(await copy(first), gone, copy)
    }
    const confirm = { ...lost, calls: list.filter(line => !asked.includes(line.id)).map(line => line.id) }
    // The consent counts only for what the question said.
    if ((confirm.edits || confirm.order || confirm.slides.length || confirm.calls.length) && !isDeepStrictEqual(confirmed, confirm)) {
      return { ...this.state(doc), confirm }
    }
    await store.history.record(doc, now, 'review')
    if (fingerprint(await this.flush(doc)) !== review.print) return { ...this.state(doc), changed: true }
    doc.reopen = true
    const ids = new Set(list.map(line => line.id))
    const call = whole ? first : fullCall(list)
    const edited = review.calls.find(({ number }) => number === call)?.before.edited ?? review.edited
    const next = {
      ...review, edited, last: { print: fingerprint(data), edited }, calls: review.calls.filter(({ number }) => !whole || number < first),
      changes: review.changes.map(line => ids.has(line.id) ? { ...line, state: 'discarded' } : line),
      report: [...review.report.filter(entry => !list.some(line => line.state === 'kept' && isDeepStrictEqual(entry, told(line)))),
        ...list.map(line => told({ ...line, state: 'discarded' }))]
    }
    // With all edits of the user on slides that went back, the draft is the original again.
    if (edited && next.changes.every(line => line.state === 'discarded')) {
      const original = await readFile(doc.file).catch(() => '')
      if (digest(original) === review.base && !batchOf(original, data)) next.edited = false
    }
    if (life(next) === 'none') {
      await this.close(doc, next)
      this.set(doc, null)
      return { ...this.state(doc), unchanged: true }
    }
    await this.write(doc, next, data)
    this.set(doc, next)
    if (whole) for (const { number } of review.calls) if (number >= first) await rm(this.copy(doc, number), { force: true }).catch(() => {})
    // After the last decision, the page still has the old draft, so the save does not ask it.
    const end = life(next) === 'open' ? {} : await this.save(() => store.replace(doc, data, 'save', undefined, 'agent'))
    return { ...this.state(doc), ...end, reopen: true, rest: [] }
  }

  async save(run) {
    try { await run() }
    catch (error) {
      if (error.key !== 'save.conflict') throw error
      return { conflict: true }
    }
    return { saved: true }
  }

  // After the last decision. The state "decided" stays when the save fails.
  async finish(doc) {
    const { store } = this
    if (!doc.review) return { changed: true }
    if (life(doc.review) === 'open') return {}
    if (life(doc.review) === 'none') {
      // Nothing was kept, so the original opens again as it is. An edit of the user during a call or a decision cannot be told
      // from it, so the last draft goes to the versions.
      doc.reopen = true
      await store.history.record(doc, await readFile(doc.draft), 'review')
      await this.close(doc, doc.review)
      this.set(doc, null)
      return { unchanged: true }
    }
    return this.save(() => store.write(doc, 'save', undefined, 'agent'))
  }
}
