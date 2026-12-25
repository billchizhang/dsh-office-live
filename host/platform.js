// All differences between the systems are in this file. Other code asks it and does not look at the system.
import { execFile, execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { chmodSync, mkdirSync, statSync } from 'node:fs'
import { mkdir, mkdtemp, open, readdir, readFile, rename, rm, stat, unlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join, parse, toNamespacedPath } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { promisify } from 'node:util'
import { Fault } from './texts.js'

const build = (program, sidecar, helpers = []) => [
  program,
  'apps/shell/out/main/index.js',
  'apps/shell/web-preloads/client.js',
  'apps/sheets/native/xlsx-engine/target/release/' + sidecar,
  ...helpers,
  ...['docs', 'sheets', 'slides'].flatMap(app => [
    'apps/' + app + '/out/renderer/index.html',
    'apps/shell/web-preloads/preload-' + app + '.js'
  ])
]

// A tool is there when each of its commands ends with 0 and prints something. `help` is the key of a text.
const rust = help => ({ name: 'Rust', test: [['rustc', ['--version']], ['cargo', ['--version']]], help })
// Without the tools of Xcode, /usr/bin/git opens a window of macOS. This question comes first and opens none.
const xcode = ['xcode-select', ['-p']]

const electron = {
  windows: 'node_modules/electron/dist/electron.exe',
  mac: 'node_modules/electron/dist/Electron.app/Contents/MacOS/Electron'
}

// The entries of an access list, in their order. The first line of `ls` is the file.
async function entries(run, file) {
  const { stdout } = await run('/bin/ls', ['-leqd', file])
  return stdout.split('\n').slice(1).filter(Boolean).map(line => line.replace(/^ *\d+: /, ''))
}

// `cp -p` copies the mode, the own entries of the access list, and the Finder tags. It leaves out
// the inherited entries, and it does not say so when it cannot set the owner or the group.
async function keepOnMac(file, temp, run, copy) {
  const inherited = list => list.filter(entry => / inherited (?:allow|deny) /.test(entry))
  const same = (a, b) => a.join('\n') === b.join('\n')
  const [want, have] = await Promise.all([file, temp].map(path => entries(run, path)))
  if (!same(inherited(want), inherited(have))) {
    await run('/bin/chmod', ['-N', temp])
    for (const [i, entry] of inherited(want).entries()) {
      await run('/bin/chmod', ['+ai#', String(i), entry.replace(/ inherited (allow|deny) /, ' $1 '), temp])
    }
  }
  await run('/bin/cp', ['-p', file, temp])
  const [from, to, list] = await Promise.all([stat(file), stat(temp), entries(run, temp)])
  // Another group changes nothing when the group has the same rights as all others.
  return same(want, list) && from.mode === to.mode && (copy || from.uid === to.uid) &&
    (from.gid === to.gid || (from.mode >> 3 & 7) === (from.mode & 7))
}

// Gives a file its new name. On Windows, another program, for example a virus scanner, can hold a new file for a moment.
// `check` runs before each try, because the file with the name `to` can change during the wait.
export async function move(from, to, check) {
  for (let tries = 1; ; tries++) {
    await check?.()
    try { return await rename(from, to) }
    catch (error) { if (error.code !== 'EBUSY' || tries > 5) throw error }
    await wait(50 * tries)
  }
}

const system32 = (process.env.SystemRoot || 'C:\\Windows') + '\\System32\\'
const icacls = system32 + 'icacls.exe'
const long = path => path.length < 248 ? path : toNamespacedPath(path)

// Gives `temp` the exact access list of `file`. `icacls /restore` needs administrator rights for this, and robocopy does not.
// But robocopy needs a file with the same name in another folder. So `temp` goes into a folder of its own for this step, and
// an empty file holds its name.
async function copyList(file, temp, run) {
  const folder = join(dirname(temp), '.office-' + randomUUID())
  const twin = join(folder, basename(file))
  // robocopy reads a name with - at its start as a switch. ? stands for one letter.
  const name = basename(file).replace(/^-/, '?')
  await mkdir(folder)
  try {
    await move(temp, twin)
    await writeFile(temp, '', { flag: 'wx' })
    // The owner (S-1-3-4) may do all here. The rights that come from the folder of the document can be too few for robocopy,
    // and the new rights of the file can forbid its way back. If this step fails, robocopy says what is not possible.
    await run(icacls, [long(folder), '/grant', '*S-1-3-4:F', '/T']).catch(() => {})
    // Only the access list (/COPY:S) of the file that is there already (/XL), with one try (/R:0) and with the reason of a
    // fault in the last line (/NJS). A code below 8 is no fault: it says what was copied.
    await run(system32 + 'robocopy.exe', [dirname(file), folder, name, '/COPY:S', '/XL', '/R:0', '/NJS'])
      .catch(error => { if (!(error.code < 8)) throw error })
    await move(twin, temp)
  } finally {
    await discard(twin)
    await rm(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }).catch(() => {})
  }
}

// `icacls /save` writes the name in one line and the list in the next one, for example
// D:PAI(A;;FA;;;SY). P means that the folder adds nothing, and ID marks an inherited entry.
async function keepOnWindows(file, temp, run) {
  const folder = await mkdtemp(join(tmpdir(), 'dsh-office-'))
  let count = 0
  async function read(path) {
    const saved = join(folder, String(++count))
    try { await run(icacls, [long(path), '/save', saved]) }
    catch (error) {
      if (typeof error.code !== 'number') throw error
      return
    }
    const text = await readFile(saved, 'utf16le')
    const [list, none = '', flags, rules] = /^D:(NO_ACCESS_CONTROL)?([A-Z]*)(.*)$/m.exec(text) || []
    if (!list) throw Error('icacls: no access list')
    const own = rules.replace(/\(([A-Z]+);([A-Z]*);/g, (_, type, marks) => '(' + type + ';' + marks.replace(/../g, x => x === 'ID' ? '' : x) + ';')
    return { closed: flags.includes('P'), rules: none + own }
  }
  const fits = (want, have) => !!have && want.rules === have.rules && (have.closed || !want.closed)
  try {
    const want = await read(file)
    const have = await read(temp)
    if (!want && !have) {
      // A disk with no access lists has nothing to keep. Then its first folder has none, too.
      const root = parse(file).root
      return await run(icacls, [root, '/save', join(folder, 'root')]).then(() => false, error => typeof error.code === 'number')
    }
    if (!want || !have) return false
    if (fits(want, have)) return true
    await copyList(file, temp, run)
    return fits(want, await read(temp))
  } finally { await rm(folder, { recursive: true, force: true }) }
}

const systems = {
  'win32-x64': {
    program: electron.windows,
    engineFiles: build(electron.windows, 'xlsx-sidecar.exe', ['apps/sheets/native/win-clipboard-helper/target/release/win-clipboard-helper.exe']),
    installFiles: [electron.windows, 'node_modules/.bin/electron-vite.cmd'],
    linkType: 'junction',
    ownTemp: true,
    keepRights: keepOnWindows,
    release: file => [[icacls, [long(file), '/reset']]],
    git: ['-c', 'core.autocrlf=false', '-c', 'core.longpaths=true'],
    tools: [
      { name: 'Git', test: [['git', ['--version']]], help: 'tool.git' },
      {
        name: 'Visual Studio C++ Build Tools', build: true,
        test: [[(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)') + '\\Microsoft Visual Studio\\Installer\\vswhere.exe',
          ['-latest', '-prerelease', '-products', '*', '-requires', 'Microsoft.VisualStudio.Component.VC.Tools.x86.x64', '-property', 'installationPath']]],
        help: 'tool.visual'
      },
      { ...rust('tool.msvc'), build: true }
    ]
  },
  'darwin-arm64': {
    program: electron.mac,
    settings: 'node_modules/electron/dist/Electron.app/Contents/Info.plist',
    engineFiles: build(electron.mac, 'xlsx-sidecar'),
    installFiles: [electron.mac, 'node_modules/.bin/electron-vite'],
    linkType: 'dir',
    // macOS gives each user a private temporary folder. A path in the data folder can be too long for a socket.
    ownTemp: false,
    keepRights: keepOnMac,
    release: file => [['/usr/bin/chflags', ['nouchg', file]], ['/bin/chmod', ['600', file]], ['/bin/chmod', ['-N', file]]],
    privateMode: 0o700,
    git: ['-c', 'core.autocrlf=false'],
    tools: [
      { name: 'Git', test: [xcode, ['git', ['--version']]], help: 'tool.xcode' },
      { name: 'Command Line Tools for Xcode', build: true, test: [xcode, ['clang', ['--version']]], help: 'tool.xcode' },
      { ...rust('tool.rust'), build: true }
    ]
  }
}

export function platformOf(id) {
  if (Object.hasOwn(systems, id)) return { id, supported: true, ...systems[id] }
  return { id, supported: false, engineFiles: [], linkType: 'dir',
    reason: id === 'darwin-x64' ? 'system.intel' : 'system.unknown' }
}

export const platform = platformOf(process.platform + '-' + process.arch)
export const { engineFiles, linkType } = platform

export function assertSupported(system = platform) {
  if (!system.supported) throw new Fault(system.reason, { id: system.id })
}

// If the built page of an app has a word of our own part, for example the name of a message.
export async function pageHas(root, app, word) {
  const folder = join(root, 'apps', app, 'out/renderer/assets')
  for (const name of await readdir(folder).catch(() => [])) {
    if (name.endsWith('.js') && (await readFile(join(folder, name))).includes(word)) return true
  }
  return false
}

export function enginePaths(root, system = platform) {
  assertSupported(system)
  return { program: join(root, system.program), shell: join(root, 'apps/shell') }
}

// The editor hides its Dock icon with its first line of code, and that is too late: the icon shows for a moment.
// macOS reads this file before the program starts. Only the private copy of Electron changes.
export function hideProgram(root, system = platform, run = execFileSync) {
  if (system.settings) run('/usr/bin/plutil', ['-replace', 'LSUIElement', '-bool', 'YES', join(root, system.settings)], { stdio: 'pipe' })
}

export function engineEnv(profile, system = platform) {
  if (!system.ownTemp) return {}
  const temp = join(profile, 'tmp')
  return { TEMP: temp, TMP: temp }
}

function answers(command, args) {
  try { return !!execFileSync(command, args, { stdio: ['ignore', 'pipe', 'ignore'], encoding: 'utf8', windowsHide: true, timeout: 30000 }).trim() }
  catch { return false }
}

const nodeTool = { name: 'Node.js 22.19 / 24', help: 'tool.node' }

export function missingTools({ system = platform, prepareOnly = false, run = answers, version = process.versions.node } = {}) {
  assertSupported(system)
  const [major, minor] = version.split('.').map(Number)
  return [
    ...(major >= 24 || (major === 22 && minor >= 19) ? [] : [nodeTool]),
    ...system.tools.filter(tool => !(prepareOnly && tool.build) && !tool.test.every(([command, args]) => run(command, args)))
  ]
}

const execute = promisify(execFile)

// Removes a file that `sibling` made. The rights of a protected original can forbid the removal.
export async function discard(file) {
  try { await unlink(file) }
  catch (error) {
    if (error.code === 'ENOENT') return
    for (const [program, args] of platform.release(file)) await execute(program, args, { windowsHide: true }).catch(() => {})
    await unlink(file).catch(() => {})
  }
}

// Makes `temp` as an empty file with the rights of `file`, and returns it open for the new content:
// the rights of a read-only file permit no second opening. It fails when it cannot keep the rights.
// A copy is a new file, so it belongs to the person who makes it.
export async function sibling(file, temp, { copy = false, system = platform, run = execute } = {}) {
  assertSupported(system)
  let out
  try { out = await open(temp, 'wx', 0o600) }
  catch (cause) {
    if (!['EACCES', 'EPERM', 'EROFS'].includes(cause.code)) throw cause
    throw new Fault('folder.readonly', {}, { cause })
  }
  let cause
  try {
    if (await system.keepRights(file, temp, (program, args) => run(program, args, { windowsHide: true }), copy)) {
      await out.truncate()
      return out
    }
  } catch (error) { cause = error }
  await out.close()
  // Another program took the name in the moment when it was free. Its file stays.
  if (cause?.code === 'EEXIST') throw cause
  await discard(temp)
  const detail = /([ -~]+)\s*$/.exec(cause?.stderr || cause?.stdout || '')?.[1].split(': ').pop()
  throw new Fault('rights.lost', { detail: detail ? ' (' + detail + ')' : '' }, { cause })
}

export const sameName = (a, b) => a.normalize('NFC') === b.normalize('NFC')

// The drafts and the older versions are copies of private files.
export function privateFolder(folder, system = platform) {
  if (!system.privateMode) return
  mkdirSync(folder, { recursive: true })
  if (statSync(folder).mode & 0o077) chmodSync(folder, system.privateMode)
}
