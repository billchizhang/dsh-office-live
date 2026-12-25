// Changed in 2026 by the fork billchizhang/dsh-office-live
import { randomUUID } from 'node:crypto'
import { digest, History } from './history.js'
import { open, readFile, writeFile, mkdir, realpath, readdir, stat } from 'node:fs/promises'
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { discard, move, sameName, sibling } from './platform.js'
import { isSame, life, Reviews } from './review.js'
import { Fault, say } from './texts.js'

const kinds = { '.docx': 'docs', '.xlsx': 'sheets', '.pptx': 'slides' }
const kind = file => kinds[extname(file).toLowerCase()]
const clean = path => path.split(sep).join('/')

// `gone` permits a file that was moved or deleted. Its folder must be there.
export async function inside(cwd, path, directory = false, gone = false) {
  if (!isAbsolute(cwd || '')) throw new Fault('path.none')
  if (typeof path !== 'string' || path.includes('\0') || /^(?:\\\\|\/\/)/.test(path)) throw new Fault('path.invalid')
  const root = await realpath(cwd)
  const place = resolve(root, path)
  let there = true
  const file = await realpath(place).catch(async error => {
    if (!gone || error.code !== 'ENOENT') throw error
    there = false
    return join(await realpath(dirname(place)), basename(place))
  })
  const rel = relative(root, file)
  if (rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel)) throw new Fault('path.outside')
  const info = there && await stat(file)
  if (directory ? !info.isDirectory() : (there && !info.isFile()) || !kind(file)) throw new Fault('path.type')
  return { file, path: clean(rel) }
}

export async function files(cwd, folder = '', language = 'en') {
  const { file, path } = await inside(cwd, folder, true)
  const rows = (await readdir(file, { withFileTypes: true }))
    .filter(x => !x.name.startsWith('~$') && (x.isDirectory() ? !x.name.startsWith('.') && x.name !== 'node_modules' : x.isFile() && kind(x.name)))
    .map(x => ({ name: x.name, folder: x.isDirectory(), path: clean(join(path, x.name)) }))
    .sort((a, b) => Number(a.folder) - Number(b.folder) || a.name.localeCompare(b.name, language, { numeric: true }))
  return { path, rows }
}

// A new file next to the original, with the rights of the original. A fault leaves no file.
async function writeBeside(file, target, data, copy = false) {
  const out = await sibling(file, target, { copy })
  try { await out.writeFile(data) }
  catch (error) {
    await out.close()
    await discard(target)
    throw error
  }
  await out.close()
}

export async function atomicWrite(file, data, base) {
  const temp = join(dirname(file), '.office-' + randomUUID() + '.tmp')
  // An access list can forbid a change, too. `access` does not see this on Windows, so the file is opened, with no change.
  // EBUSY is no question of rights: another program has the file open, and it can close it before the last step.
  await open(file, 'r+').then(out => out.close(), cause => {
    if (cause.code === 'EBUSY') return
    if (!['EACCES', 'EPERM', 'EROFS'].includes(cause.code)) throw cause
    throw new Fault('file.readonly', {}, { cause })
  })
  await writeBeside(file, temp, data)
  try {
    await move(temp, file, async () => {
      if (digest(await readFile(file)) !== base) throw new Fault('save.conflict')
    })
  } finally {
    await discard(temp)
  }
}

// The present content of the original. The user can move or delete the file at any time.
const original = ({ file }) => readFile(file).catch(cause => { throw cause.code === 'ENOENT' ? new Fault('file.missing', {}, { cause }) : cause })

// GenOffice writes only the session copy. The workspace file changes after
// a successful compare-and-save, even for its own Ctrl+S / AutoSave commands.
export class Documents {
  constructor(runtime, data) {
    this.runtime = runtime
    this.data = data
    this.docs = new Map()
    this.queue = new Map()
    this.history = new History(data)
    this.reviews = new Reviews(data, this)
    // How long a rewrite waits for the page. The panel gives up after 8 seconds.
    this.patience = 10_000
  }

  async exclusive(key, fn) {
    const current = (this.queue.get(key) || Promise.resolve()).catch(() => {}).then(fn)
    this.queue.set(key, current)
    try { return await current } finally { if (this.queue.get(key) === current) this.queue.delete(key) }
  }

  // A step that writes the draft, the review, or the original runs with no other one for this file, in all conversations.
  alone(doc, fn) {
    return this.exclusive(doc.file, async () => {
      await this.verify(doc)
      return fn()
    })
  }

  async open(session, cwd, path, reload = false, language, endReview) {
    // A file that was moved or deleted opens when it has a review.
    const src = await inside(cwd, path).catch(async error => {
      const src = error.code === 'ENOENT' && await inside(cwd, path, false, true).catch(() => null)
      const review = src && await this.reviews.load({ session, ...src }).catch(cause => { throw new Fault('file.missing', {}, { cause }) })
      if (!review) throw error
      return src
    })
    return this.exclusive(src.file, async () => {
      const engine = await this.runtime.start(language)
      let doc = [...this.docs.values()].find(d => d.session === session && d.file === src.file)
      let more = {}
      if (doc?.review && doc.kind !== 'slides' && !doc.reopen && digest(await readFile(doc.draft)) !== doc.review.ours) await this.reviews.aside(doc)
      if (!doc || reload || doc.reopen) {
        const data = await original(src).catch(error => { if (error.key !== 'file.missing') throw error })
        const id = randomUUID()
        const draft = join(this.data, 'drafts', id, basename(src.file))
        await mkdir(dirname(draft), { recursive: true })
        const next = { ...src, id, draft, cwd, session, kind: kind(src.file), base: data && digest(data), opened: Date.now() }
        more = { ...await this.reviews.resume(next, data, endReview), aside: doc?.aside }
        if (doc) this.docs.delete(doc.id)
        doc = next
        this.docs.set(doc.id, doc)
      }
      const url = new URL('/' + doc.kind + '/', engine.origin)
      url.searchParams.set('path', doc.draft)
      url.searchParams.set('token', engine.token)
      return { id: doc.id, path: doc.path, kind: doc.kind, url: url.href, review: this.reviews.state(doc), ...more, elsewhere: await this.reviews.elsewhere(doc) }
    })
  }

  get(session, id) {
    const doc = this.docs.get(id)
    if (!doc || doc.session !== session) throw new Fault('document.none')
    return doc
  }

  // The same name comes first, and then the file that the disk finds. The other Unicode form
  // of a name counts only when the disk has no file of that name.
  async resolveTarget(session, name) {
    const docs = [...this.docs.values()].filter(d => d.session === session)
    const matches = docs.filter(d => d.path === name)
    if (matches.length === 1) return matches[0]
    if (typeof name !== 'string' || this.docs.has(name)) return this.get(session, name)
    const found = await Promise.all(docs.map(async d => {
      const disk = await inside(d.cwd, name).catch(error => error)
      return disk.file ? disk.file === d.file : disk.code === 'ENOENT' && sameName(d.path, name)
    }))
    const fits = docs.filter((_, i) => found[i])
    if (fits.length > 1) throw new Fault('document.many')
    if (fits[0]) return fits[0]
    const place = isAbsolute(name) ? await realpath(name).catch(() => name) : name
    const waits = (await this.reviews.waiting(session)).some(({ path, file }) => sameName(path, place) || sameName(file, place))
    if (waits) throw new Fault('review.waiting')
    return this.get(session, name)
  }

  async tabs() {
    const list = await this.runtime.call('open_documents', { action: 'list' })
    return list.documents.filter(x => x.path && x.id.startsWith('web:'))
  }

  // The editor can report the path of the draft in the other Unicode form.
  tabsOf(doc, tabs) {
    const exact = tabs.filter(t => resolve(t.path) === doc.draft)
    return exact.length ? exact : tabs.filter(t => sameName(resolve(t.path), doc.draft))
  }

  async active(session) {
    const docs = [...this.docs.values()].filter(d => d.session === session && !d.reopen)
    if (!docs.length) return []
    const tabs = await this.tabs()
    return docs.flatMap(d => {
      const [tab] = this.tabsOf(d, tabs)
      return tab ? [{ document: d.id, path: d.path, kind: d.kind, dirty: tab.dirty }] : []
    })
  }

  async target(doc) {
    if (doc.reopen) throw new Fault('document.switching')
    const tabs = this.tabsOf(doc, await this.tabs()).filter(t => t.kind === doc.kind)
    if (tabs.length !== 1) throw new Fault(tabs.length ? 'document.twice' : 'document.closed')
    return tabs[0]
  }

  async status(doc) {
    if (doc.reopen) return { reopen: true }
    const [tab, info] = await Promise.all([this.target(doc), stat(doc.file).catch(error => { if (error.code !== 'ENOENT') throw error })])
    if (!info) {
      doc.signature = undefined
      return { dirty: tab.dirty, conflict: false, missing: true, saved: doc.saved, editing: !!(doc.editing || doc.polishing), review: this.reviews.state(doc) }
    }
    const signature = [info.mtimeMs, info.size, info.ino].join('/')
    if (signature !== doc.signature) {
      doc.external = digest(await readFile(doc.file))
      doc.signature = signature
    }
    const conflict = doc.external !== doc.base
    const dirty = tab.dirty || (conflict && !this.isBase(doc, await readFile(doc.draft)))
    return { dirty, conflict, saved: doc.saved, editing: !!(doc.editing || doc.polishing), external: conflict ? doc.external : undefined,
      review: this.reviews.state(doc) }
  }

  async verify(doc) {
    if (this.get(doc.session, doc.id) !== doc || doc.reopen) throw new Fault('document.reloaded')
    if ((await inside(doc.cwd, doc.path, false, true)).file !== doc.file) throw new Fault('path.changed')
  }

  async flush(doc, tab) {
    await this.runtime.call('open_documents', { action: 'save', target: tab.id })
    return readFile(doc.draft)
  }

  // If a draft has the content of the original as last read or written. `packed` is a draft with other bytes that the review compared.
  isBase(doc, data) {
    return [doc.base, doc.packed].includes(digest(data))
  }

  // `work` gets a function for its one step that changes the document, with the names of its operations. This step goes through the review
  // and saves nothing to the original.
  async edit(doc, work) {
    if (doc.editing || doc.polishing || doc.reopen) throw new Fault('document.busy')
    doc.editing = true
    try {
      const state = await this.status(doc)
      if (state.missing) throw new Fault('file.missing')
      if (state.conflict) throw new Fault('edit.conflict')
      if (await this.reviewed(doc)) {
        await this.reviews.ready(doc)
        return await work((run, names) => this.alone(doc, () => this.reviews.change(doc, run, names)))
      }
      if (state.dirty || doc.review) await this.save(doc)
      const result = await work(run => run())
      if (result?.mutated === false || result?.applied === false || result?.unchanged) return result
      try {
        await this.save(doc, 'save', undefined, 'agent')
        return { ...result, saved: true }
      } catch (error) {
        throw new Fault('edit.unsaved', { reason: error })
      }
    } finally { doc.editing = false }
  }

  // With the switch off, an open review goes on, because the file has only one draft.
  async reviewed(doc) {
    return life(doc.review) === 'open' || (await this.reviews.settings()).review
  }

  // The page of Word applies a rewrite itself, and not a call of the host. So this step of the review stays open until the panel says
  // that the page is ready. With no answer, it counts as a call that stopped, and the draft from before it opens again.
  async rewrite(doc, key) {
    if (!(await this.reviewed(doc))) return {}
    if (typeof key !== 'string') throw new Fault('request.action')
    let end
    await new Promise((begun, failed) => {
      end = this.edit(doc, change => change(() => new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(Object.assign(Error('No answer of the page'), { name: 'TimeoutError' })), this.patience)
        doc.rewrite = { key, finish: error => { clearTimeout(timer); error ? reject(Error('The page did not apply the rewrite')) : resolve({}) } }
        begun()
      })))
      end.catch(failed).finally(() => { doc.rewrite = null })
    })
    doc.rewrite.end = end
    return { waits: true }
  }

  async rewritten(doc, { key, error }) {
    const { rewrite } = doc
    if (!rewrite || rewrite.key !== key) throw new Fault('polish.late')
    rewrite.finish(error)
    return rewrite.end
  }

  async save(doc, ...rest) {
    return this.alone(doc, () => this.write(doc, ...rest))
  }

  // Runs every 2 seconds. After a stop, only edits from the last 10 seconds can be missing.
  async drafts() {
    if (this.drafting) return
    this.drafting = true
    try {
      for (const doc of [...this.docs.values()]) {
        if (!doc.review || doc.reopen || Date.now() - (doc.kept ?? 0) < 8000) continue
        // With an open cell or a fault, the next try comes in 2 seconds.
        await this.alone(doc, async () => { if (doc.review && await this.reviews.keep(doc)) doc.kept = Date.now() }).catch(() => {})
      }
    } finally { this.drafting = false }
  }

  // The app quits: what the user typed in a review goes to the disk before the editor stops. With an open cell or composition, the usual save
  // is right here, because nobody types in the page any more. DSH gives all its plugins 5 seconds, and the editor needs a part of them for its end.
  async close(limit = 4000) {
    let timer
    const saves = [...this.docs.values()].filter(doc => doc.review && !doc.reopen)
      .map(doc => this.alone(doc, async () => doc.review && (await this.reviews.keep(doc) || this.reviews.refresh(doc))).catch(() => {}))
    await Promise.race([Promise.all(saves), new Promise(resolve => { timer = setTimeout(resolve, limit) })])
    clearTimeout(timer)
  }

  // With an open review, it saves the draft and nothing else.
  async write(doc, mode = 'save', expected, reason = 'save', language = 'en') {
    if (mode !== 'copy' && life(doc.review) === 'open') {
      if (mode === 'keep') throw new Fault('review.unfinished')
      await this.reviews.refresh(doc, false, mode === 'sync')
      // The user can edit the last open cell. Then the review is decided.
      if (life(doc.review) === 'open') return { held: true }
    }
    let data
    if (doc.review && mode === 'copy') data = await this.reviews.refresh(doc, true)
    else if (mode === 'sync' && !doc.review) data = await readFile(doc.draft)
    else {
      if (doc.review) await this.reviews.calculated(doc)
      data = await this.flush(doc, await this.target(doc))
    }
    if (mode === 'copy') {
      const ext = extname(doc.file)
      const copy = basename(doc.file, ext) + say(language, 'copy.mark') + Date.now() + ext
      const target = join(dirname(doc.file), copy)
      // With no original, there are no rights to take over, so only the user can read the copy.
      if (await stat(doc.file).catch(() => null)) await writeBeside(doc.file, target, data, true)
      else await writeFile(target, data, { flag: 'wx', mode: 0o600 })
      return { copy }
    }
    return this.replace(doc, data, mode, expected, reason)
  }

  // The only place that writes the original after an edit. `data` is the new content.
  async replace(doc, data, mode, expected, reason) {
    const next = digest(data)
    const disk = await original(doc)
    // A review can end with the content of the original in other bytes.
    if (doc.review && mode !== 'keep' && digest(disk) === doc.base && isSame(doc, disk, data)) doc.packed = next
    if (!this.isBase(doc, data) || mode === 'keep') {
      const compare = mode === 'keep' ? expected : doc.base
      if (digest(disk) !== compare) throw new Fault('save.conflict')
      await this.history.record(doc, disk, mode === 'keep' ? 'external' : reason)
      await atomicWrite(doc.file, data, compare)
      doc.base = next
      doc.packed = undefined
      doc.signature = undefined
    }
    if (doc.review) {
      await this.reviews.close(doc, doc.review)
      this.reviews.set(doc, null)
    }
    doc.saved = Date.now()
    return { saved: doc.saved, path: doc.path }
  }

  // Serialise restore with save. Retire the old tab before the renderer is
  // replaced so a delayed auto-save cannot write the discarded draft back.
  // It ends a review only with the consent of the user, and the draft goes to the history first.
  async changeVersion(doc, action, { version, expected, endReview } = {}) {
    return this.alone(doc, async () => {
      if (doc.polishing || doc.editing) throw new Fault('version.busy')
      if (doc.review && action === 'refresh') return { skipped: true }
      if (life(doc.review) === 'open' && endReview !== true) throw new Fault('review.unfinished')
      const disk = await original(doc)
      const diskHash = digest(disk)
      if (diskHash !== (action === 'restore' ? doc.base : expected ?? doc.base)) throw new Fault('version.changed')
      const chosen = action === 'restore' ? await this.history.read(doc, version) : disk
      const tab = await this.target(doc)
      if (action === 'refresh' && tab.dirty) return { skipped: true }
      const local = tab.dirty ? await this.flush(doc, tab) : await readFile(doc.draft)
      if (action === 'refresh' && !this.isBase(doc, local)) return { skipped: true }
      if (action === 'refresh') {
        await this.history.record(doc, local, 'reload')
      } else {
        await this.history.record(doc, disk, action === 'restore' ? 'restore' : 'external')
        if (digest(local) !== diskHash) await this.history.record(doc, local, 'local')
      }
      if ((await this.target(doc)).dirty) throw new Fault('version.edited')
      if (action === 'restore') await atomicWrite(doc.file, chosen, diskHash)
      doc.reopen = true
      if (doc.review) await this.reviews.close(doc, doc.review, true)
      return { reopen: true }
    })
  }
}
