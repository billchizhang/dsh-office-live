// Checks the rules of section 4 of the Apache License for this fork: the licence and the notices of the first
// author stay, and each changed file says that the fork changed it. It changes no file and needs no network.
import { execFileSync } from 'node:child_process'
import { isUtf8 } from 'node:buffer'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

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
export function findings({ base, now, moved, record }) {
  const list = []
  const add = (rule, file, en, zh) => list.push({ rule, file, text: `${en} / ${zh}` })

  if (!now.has('LICENSE') || plain(now.get('LICENSE')) !== plain(base.get('LICENSE'))) {
    add('licence', 'LICENSE', 'It must stay as the first author wrote it. Put the old content back.',
      '必须与原作者的文件一致，请恢复原内容。')
  }

  const notice = now.has('NOTICE') ? compareNotice(base.get('NOTICE'), now.get('NOTICE')) : { missing: lines(base.get('NOTICE'))[0] }
  if (notice.missing !== undefined) {
    add('notice', 'NOTICE', `A line of the first author is missing or moved, near "${notice.missing}". Put it back.`,
      '原作者的声明缺失或顺序改变，请恢复。')
  } else if (!notice.section.includes(record.copyright)) {
    add('notice', 'NOTICE', `Below all other notices, add the line "${record.copyright}".`, '请在所有原有声明之后加入本分支的版权行。')
  }

  const said = statement(record.fork)
  const named = new Set((notice.section ?? lines(now.get('NOTICE') ?? '')).map(line => line.trim()))
  for (const [file, text] of now) {
    const old = moved.get(file) ?? file
    if (file === 'LICENSE' || file === 'NOTICE' || !base.has(old) || plain(base.get(old)) === plain(text)) continue
    if (named.has(file) || lines(text).slice(0, 5).some(line => said.test(line))) continue
    add('statement', file,
      `Add "Changed in <year> by the fork ${record.fork}" as a comment in the first 5 lines. If the file cannot hold a comment, add its path as a line of its own to the section of the fork in NOTICE.`,
      '请在文件前 5 行以注释写明本分支的改动；若文件不能写注释，请在 NOTICE 的本分支部分单独一行写上其路径。')
  }
  return list
}

class CannotRun extends Error {}

function git(args, env) {
  return execFileSync('git', args, { cwd: root, env: { ...process.env, ...env }, maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] })
}

function succeeds(args) {
  try { git(args); return true } catch (error) {
    if (error.code === 'ENOENT') throw new CannotRun('Git is not installed. / 未安装 Git。')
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

const decode = data => data.toString(isUtf8(data) ? 'utf8' : 'latin1')

function run() {
  const record = JSON.parse(readFileSync(join(root, 'scripts/fork.json'), 'utf8'))
  if (!/^[0-9a-f]{40}$/.test(record.base)) throw new CannotRun('"base" in scripts/fork.json is not a full commit ID. / scripts/fork.json 中的 base 不是完整的提交号。')
  if (!succeeds(['rev-parse', '--verify', 'HEAD'])) throw new CannotRun('This folder is not a clone with a history. / 此目录不是带有历史记录的 Git 克隆。')
  if (!succeeds(['cat-file', '-e', `${record.base}^{commit}`])) {
    throw new CannotRun(`The base commit ${record.base} is not in this clone. Get the history with "git fetch --unshallow". / 当前克隆缺少基准提交，请运行 git fetch --unshallow 获取完整历史。`)
  }

  const base = new Map(['LICENSE', 'NOTICE'].map(file => [file, decode(git(['cat-file', 'blob', `${record.base}:${file}`]))]))
  const now = new Map(['LICENSE', 'NOTICE'].filter(file => existsSync(join(root, file))).map(file => [file, decode(readFileSync(join(root, file)))]))
  const moved = new Map()
  let count = 0
  for (const { state, old, file } of changes(record.base)) {
    if (state === 'A' || state === 'D') continue
    count++
    base.set(old, decode(git(['cat-file', 'blob', `${record.base}:${old}`])))
    now.set(file, decode(readFileSync(join(root, file))))
    if (old !== file) moved.set(file, old)
  }

  const list = findings({ base, now, moved, record })
  if (!succeeds(['merge-base', '--is-ancestor', record.base, 'HEAD'])) {
    list.unshift({ rule: 'base', file: 'scripts/fork.json', text: `The commit ${record.base} is not in the history of HEAD. / 基准提交不在当前历史中。` })
  }
  for (const { rule, file, text } of list) console.error(`${rule} ${file}: ${text}`)
  if (list.filter(item => item.rule === 'statement').length >= many) {
    console.error(`Many files have no statement. If you merged a new version of ${record.upstream}, set "base" in scripts/fork.json to its commit. / 若刚合并了原作者的新版本，请更新 scripts/fork.json 中的 base。`)
  }
  if (!list.length) console.log(`Licence check: no finding. Changed files: ${count} / 许可检查：未发现问题。改动文件：${count}`)
  return list.length ? 1 : 0
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  try { process.exitCode = run() } catch (error) {
    console.error(error instanceof CannotRun ? error.message : `The licence check could not run: ${error.message} / 许可检查无法运行。`)
    process.exitCode = 2
  }
}
