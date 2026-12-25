// Changed in 2026 by the fork billchizhang/dsh-office-live
import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readdir, readFile, writeFile, unlink, stat, rename } from 'node:fs/promises'
import { join } from 'node:path'
import { Fault, say } from './texts.js'

export const digest = data => createHash('sha256').update(data).digest('hex')
const limit = 20
const labels = { save: 'version.save', agent: 'version.agent', restore: 'version.restore', external: 'version.external', local: 'version.local', reload: 'version.reload', review: 'version.review' }
const parse = id => /^(\d{13})-([a-z]+)-([a-f0-9]{64})-([a-f0-9-]{36})\.bin$/.exec(id)

export class History {
  constructor(root) {
    this.root = join(root, 'history')
  }
  dir(doc) {
    return join(this.root, digest(JSON.stringify([doc.session, doc.file])))
  }
  async entries(doc) {
    let files
    try { files = await readdir(this.dir(doc), { withFileTypes: true }) }
    catch (error) { if (error.code === 'ENOENT') return []; throw error }
    return files.filter(f => f.isFile() && parse(f.name)).map(f => f.name).sort().reverse()
  }
  async list(doc, language = 'en') {
    return Promise.all((await this.entries(doc)).map(async id => {
      const [, time, reason, hash] = parse(id)
      return { id, time: Number(time), label: say(language, labels[reason] || reason), current: hash === doc.base, size: (await stat(join(this.dir(doc), id))).size }
    }))
  }
  async read(doc, id) {
    if (typeof id !== 'string' || !parse(id) || !(await this.entries(doc)).includes(id)) throw new Fault('version.none')
    const data = await readFile(join(this.dir(doc), id))
    if (digest(data) !== parse(id)[3]) throw new Fault('version.damaged')
    return data
  }
  async record(doc, data, reason) {
    const dir = this.dir(doc)
    await mkdir(dir, { recursive: true })
    const ids = await this.entries(doc)
    const hash = digest(data)
    const same = ids.find(id => parse(id)[3] === hash)
    if (same && ids[0] === same) return
    const time = Math.max(Date.now(), ids.length ? Number(parse(ids[0])[1]) + 1 : 0)
    const file = join(dir, time + '-' + reason + '-' + hash + '-' + randomUUID() + '.bin')
    await writeFile(file + '.tmp', data, { flag: 'wx' })
    await rename(file + '.tmp', file)
    const prune = ids.filter(id => id !== same).slice(limit - 1)
    if (same) prune.push(same)
    for (const old of prune) await unlink(join(dir, old))
  }
}
