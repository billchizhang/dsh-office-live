// Changed in 2026 by the fork billchizhang/dsh-office-live
import { randomUUID } from 'node:crypto'
import { digest, History } from './history.js'
import { access, constants, readFile, writeFile, rename, mkdir, realpath, readdir, stat } from 'node:fs/promises'
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { discard, sameName, sibling } from './platform.js'
import { Fault, say } from './texts.js'

const kinds = { '.docx': 'docs', '.xlsx': 'sheets', '.pptx': 'slides' }
const kind = file => kinds[extname(file).toLowerCase()]
const clean = path => path.split(sep).join('/')

export async function inside(cwd, path, directory = false) {
  if (!isAbsolute(cwd || '')) throw new Fault('path.none')
  if (typeof path !== 'string' || path.includes('\0') || /^(?:\\\\|\/\/)/.test(path)) throw new Fault('path.invalid')
  const root = await realpath(cwd)
  const file = await realpath(resolve(root, path))
  const rel = relative(root, file)
  if (rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel)) throw new Fault('path.outside')
  const info = await stat(file)
  if (directory ? !info.isDirectory() : !info.isFile() || !kind(file)) throw new Fault('path.type')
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
  await access(file, constants.W_OK).catch(cause => {
    if (!['EACCES', 'EPERM', 'EROFS'].includes(cause.code)) throw cause
    throw new Fault('file.readonly', {}, { cause })
  })
  await writeBeside(file, temp, data)
  try {
    if (digest(await readFile(file)) !== base) throw new Fault('save.conflict')
    await rename(temp, file)
  } finally {
    await discard(temp)
  }
}

// GenOffice writes only the session copy. The workspace file changes after
// a successful compare-and-save, even for its own Ctrl+S / AutoSave commands.
export class Documents {
  constructor(runtime, data) {
    this.runtime = runtime
    this.data = data
    this.docs = new Map()
    this.queue = new Map()
    this.history = new History(data)
  }

  async exclusive(key, fn) {
    const current = (this.queue.get(key) || Promise.resolve()).catch(() => {}).then(fn)
    this.queue.set(key, current)
    try { return await current } finally { if (this.queue.get(key) === current) this.queue.delete(key) }
  }

  async open(session, cwd, path, reload = false, language) {
    const src = await inside(cwd, path)
    return this.exclusive(src.file, async () => {
      const engine = await this.runtime.start(language)
      let doc = [...this.docs.values()].find(d => d.session === session && d.file === src.file)
      if (!doc || reload || doc.reopen) {
        const original = await readFile(src.file)
        const id = randomUUID()
        const draft = join(this.data, 'drafts', id, basename(src.file))
        await mkdir(dirname(draft), { recursive: true })
        await writeFile(draft, original, { flag: 'wx' })
        if (doc) this.docs.delete(doc.id)
        doc = { ...src, id, draft, cwd, session, kind: kind(src.file), base: digest(original), opened: Date.now() }
        this.docs.set(doc.id, doc)
      }
      const url = new URL('/' + doc.kind + '/', engine.origin)
      url.searchParams.set('path', doc.draft)
      url.searchParams.set('token', engine.token)
      return { id: doc.id, path: doc.path, kind: doc.kind, url: url.href }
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
    return fits[0] || this.get(session, name)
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
    const [tab, info] = await Promise.all([this.target(doc), stat(doc.file)])
    const signature = [info.mtimeMs, info.size, info.ino].join('/')
    if (signature !== doc.signature) {
      doc.external = digest(await readFile(doc.file))
      doc.signature = signature
    }
    const conflict = doc.external !== doc.base
    const dirty = tab.dirty || (conflict && digest(await readFile(doc.draft)) !== doc.base)
    return { dirty, conflict, saved: doc.saved, editing: !!(doc.editing || doc.polishing), external: conflict ? doc.external : undefined }
  }

  async verify(doc) {
    if (this.get(doc.session, doc.id) !== doc || doc.reopen) throw new Fault('document.reloaded')
    if ((await inside(doc.cwd, doc.path)).file !== doc.file) throw new Fault('path.changed')
  }

  async flush(doc, tab) {
    await this.runtime.call('open_documents', { action: 'save', target: tab.id })
    return readFile(doc.draft)
  }

  async edit(doc, apply) {
    if (doc.editing || doc.polishing || doc.reopen) throw new Fault('document.busy')
    doc.editing = true
    try {
      const state = await this.status(doc)
      if (state.conflict) throw new Fault('edit.conflict')
      if (state.dirty) await this.save(doc)
      const result = await apply()
      if (result?.mutated === false || result?.applied === false || result?.unchanged) return result
      try {
        await this.save(doc, 'save', undefined, 'agent')
        return { ...result, saved: true }
      } catch (error) {
        throw new Fault('edit.unsaved', { reason: error })
      }
    } finally { doc.editing = false }
  }

  async save(doc, mode = 'save', expected, reason = 'save', language = 'en') {
    return this.exclusive(doc.file, async () => {
      await this.verify(doc)
      const data = mode === 'sync' ? await readFile(doc.draft) : await this.flush(doc, await this.target(doc))
      if (mode === 'copy') {
        const ext = extname(doc.file)
        const copy = basename(doc.file, ext) + say(language, 'copy.mark') + Date.now() + ext
        await writeBeside(doc.file, join(dirname(doc.file), copy), data, true)
        return { copy }
      }
      const next = digest(data)
      if (next !== doc.base || mode === 'keep') {
        const disk = await readFile(doc.file)
        const compare = mode === 'keep' ? expected : doc.base
        if (digest(disk) !== compare) throw new Fault('save.conflict')
        await this.history.record(doc, disk, mode === 'keep' ? 'external' : reason)
        await atomicWrite(doc.file, data, compare)
        doc.base = next
        doc.signature = undefined
      }
      doc.saved = Date.now()
      return { saved: doc.saved, path: doc.path }
    })
  }

  // Serialise restore with save. Retire the old tab before the renderer is
  // replaced so a delayed auto-save cannot write the discarded draft back.
  async changeVersion(doc, action, { version, expected } = {}) {
    return this.exclusive(doc.file, async () => {
      await this.verify(doc)
      if (doc.polishing || doc.editing) throw new Fault('version.busy')
      const disk = await readFile(doc.file)
      const diskHash = digest(disk)
      if (diskHash !== (action === 'restore' ? doc.base : expected)) throw new Fault('version.changed')
      const chosen = action === 'restore' ? await this.history.read(doc, version) : disk
      const tab = await this.target(doc)
      if (action === 'refresh' && tab.dirty) return { skipped: true }
      const local = tab.dirty ? await this.flush(doc, tab) : await readFile(doc.draft)
      if (action === 'refresh' && digest(local) !== doc.base) return { skipped: true }
      if (action === 'refresh') {
        await this.history.record(doc, local, 'reload')
      } else {
        await this.history.record(doc, disk, action === 'restore' ? 'restore' : 'external')
        if (digest(local) !== diskHash) await this.history.record(doc, local, 'local')
      }
      if ((await this.target(doc)).dirty) throw new Fault('version.edited')
      if (action === 'restore') await atomicWrite(doc.file, chosen, diskHash)
      doc.reopen = true
      return { reopen: true }
    })
  }
}
