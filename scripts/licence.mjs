// Checks the rules of section 4 of the Apache License for this fork: the licence and the notices of the first
// author stay, and each changed file says that the fork changed it. It changes no file and needs no network.
import { execFileSync } from 'node:child_process'
import { isUtf8 } from 'node:buffer'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { explain, Fault, say } from '../host/texts.js'
import { language } from './language.mjs'

const root = resolve(fileURLToPath(new URL('..', import.meta.url)))
const many = 10

const plain = text => text?.replaceAll('\r', '')
const lines = text => plain(text).split('\n').map(line => line.trimEnd())

function statement(fork) {
  const name = fork.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return RegExp(`Changed in \\d{4} by the fork ${name}(?![\\w-]|[./]\\w)`)
}

// Finds each line of the first author in the same order. Returns the lines below the last one, or the first line
// that is not where it belongs.
function compareNotice(base, now) {
  const present = lines(now)
  let next = 0
  let moved
  for (const line of lines(base).filter(Boolean)) {
    const found = present.indexOf(line, next)
    if (present.slice(next, found < 0 ? undefined : found).some(Boolean) || found < 0) moved ??= line
    if (found < 0) return { missing: moved }
    next = found + 1
  }
  return { section: present.slice(next) }
}

// base and now: path → content. moved: new path → old path.
export function findings({ base, now, moved, record, language = 'en' }) {
  const list = []
  const add = (rule, file, key, values) => list.push({ rule, file, text: say(language, key, values) })

  if (!now.has('LICENSE') || plain(now.get('LICENSE')) !== plain(base.get('LICENSE'))) {
    add('licence', 'LICENSE', 'licence.text')
  }

  const notice = now.has('NOTICE') ? compareNotice(base.get('NOTICE'), now.get('NOTICE')) : { missing: lines(base.get('NOTICE'))[0] }
  if (notice.missing !== undefined) {
    add('notice', 'NOTICE', 'licence.notice', { line: notice.missing })
  } else if (!notice.section.includes(record.copyright)) {
    add('notice', 'NOTICE', 'licence.copyright', { line: record.copyright })
  }

  const said = statement(record.fork)
  const named = new Set((notice.section ?? lines(now.get('NOTICE') ?? '')).map(line => line.trim()))
  for (const [file, text] of now) {
    const old = moved.get(file) ?? file
    if (file === 'LICENSE' || file === 'NOTICE' || !base.has(old) || plain(base.get(old)) === plain(text)) continue
    if (named.has(file) || lines(text).slice(0, 5).some(line => said.test(line))) continue
    add('statement', file, 'licence.statement', { fork: record.fork })
  }
  return list
}

function git(args, env) {
  return execFileSync('git', args, { cwd: root, env: { ...process.env, ...env }, maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] })
}

function succeeds(args) {
  try { git(args); return true } catch (error) {
    if (error.code === 'ENOENT') throw new Fault('licence.git')
    return false
  }
}

// Compares the base with the working copy. A copy of the index with all new files in it lets Git also find a
// renamed file that is not in a commit yet. The index and all new objects are in the temporary folder, so .git stays
// as it is.
function changes(base) {
  const temp = mkdtempSync(join(tmpdir(), 'dsh-licence-'))
  try {
    const objects = join(temp, 'objects')
    mkdirSync(objects)
    const env = {
      GIT_INDEX_FILE: join(temp, 'index'),
      GIT_OBJECT_DIRECTORY: objects,
      GIT_ALTERNATE_OBJECT_DIRECTORIES: resolve(root, git(['rev-parse', '--git-path', 'objects']).toString('utf8').trim())
    }
    git(['read-tree', 'HEAD'], env)
    git(['add', '--all', '--intent-to-add'], env)
    const parts = git(['diff', '--name-status', '-z', '-M', '-C', base, '--'], env).toString('utf8').split('\0')
    const result = []
    while (parts[0]) {
      const state = parts.shift()[0]
      const old = parts.shift()
      result.push({ state, old, file: state === 'R' || state === 'C' ? parts.shift() : old })
    }
    return result
  } finally { rmSync(temp, { recursive: true, force: true }) }
}

// The Chinese documents of the first author have a new name with ".zh.". Git finds the old name only while the texts are similar.
export const origin = ({ state, old, file }) => state === 'A' ? file.replace('.zh.', '.') : old

const decode = data => data.toString(isUtf8(data) ? 'utf8' : 'latin1')

function run() {
  const record = JSON.parse(readFileSync(join(root, 'scripts/fork.json'), 'utf8'))
  if (!/^[0-9a-f]{40}$/.test(record.base)) throw new Fault('licence.record')
  if (!succeeds(['rev-parse', '--verify', 'HEAD'])) throw new Fault('licence.clone')
  if (!succeeds(['cat-file', '-e', `${record.base}^{commit}`])) {
    throw new Fault('licence.commit', { commit: record.base })
  }

  const base = new Map(['LICENSE', 'NOTICE'].map(file => [file, decode(git(['cat-file', 'blob', `${record.base}:${file}`]))]))
  const now = new Map(['LICENSE', 'NOTICE'].filter(file => existsSync(join(root, file))).map(file => [file, decode(readFileSync(join(root, file)))]))
  const moved = new Map()
  let count = 0
  for (const change of changes(record.base)) {
    const { state, file } = change
    const old = origin(change)
    if (state === 'D' || (state === 'A' && (old === file || !succeeds(['cat-file', '-e', `${record.base}:${old}`])))) continue
    count++
    base.set(old, decode(git(['cat-file', 'blob', `${record.base}:${old}`])))
    now.set(file, decode(readFileSync(join(root, file))))
    if (old !== file) moved.set(file, old)
  }

  const list = findings({ base, now, moved, record, language })
  if (!succeeds(['merge-base', '--is-ancestor', record.base, 'HEAD'])) {
    list.unshift({ rule: 'base', file: 'scripts/fork.json', text: say(language, 'licence.history', { commit: record.base }) })
  }
  for (const { rule, file, text } of list) console.error(`${rule} ${file}: ${text}`)
  if (list.filter(item => item.rule === 'statement').length >= many) {
    console.error(say(language, 'licence.many', { upstream: record.upstream }))
  }
  if (!list.length) console.log(say(language, 'licence.good', { count }))
  return list.length ? 1 : 0
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  try { process.exitCode = run() } catch (error) {
    console.error(error instanceof Fault ? explain(error, language) : say(language, 'licence.failed', { reason: error }))
    process.exitCode = 2
  }
}
