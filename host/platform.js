// All differences between the systems are in this file. Other code asks it and does not look at the system.
import { execFile, execFileSync } from 'node:child_process'
import { chmodSync, mkdirSync, statSync } from 'node:fs'
import { mkdtemp, open, readFile, rm, stat, unlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join, parse, toNamespacedPath } from 'node:path'
import { promisify } from 'node:util'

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

// A tool is there when each of its commands ends with 0 and prints something.
const rust = help => ({ name: 'Rust', test: [['rustc', ['--version']], ['cargo', ['--version']]], help })
// Without the tools of Xcode, /usr/bin/git opens a window of macOS. This question comes first and opens none.
const xcode = ['xcode-select', ['-p']]
const xcodeHelp = 'Run: xcode-select --install\n请运行：xcode-select --install'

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

// `icacls /save` writes the name in one line and the list in the next one, for example
// D:PAI(A;;FA;;;SY). P means that the folder adds nothing, and ID marks an inherited entry.
const icacls = (process.env.SystemRoot || 'C:\\Windows') + '\\System32\\icacls.exe'
async function keepOnWindows(file, temp, run) {
  const long = path => path.length < 248 ? path : toNamespacedPath(path)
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
    return { list, closed: flags.includes('P'), rules: none + own }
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
    // The second try is for inherited entries that Windows takes from the folder again: they become own entries.
    for (const list of [want.list, 'D:PAI' + want.rules]) {
      const saved = join(folder, String(++count))
      await writeFile(saved, basename(temp) + '\r\n' + list + '\r\n', 'utf16le')
      await run(icacls, [long(dirname(temp)), '/restore', saved])
      if (fits(want, await read(temp))) return true
    }
    return false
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
    release: file => [[icacls, [file, '/reset']]],
    git: ['-c', 'core.autocrlf=false', '-c', 'core.longpaths=true'],
    tools: [
      { name: 'Git', test: [['git', ['--version']]], help: 'Install Git for Windows: https://git-scm.com/download/win\n请安装 Git for Windows：https://git-scm.com/download/win' },
      {
        name: 'Visual Studio C++ Build Tools', build: true,
        test: [[(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)') + '\\Microsoft Visual Studio\\Installer\\vswhere.exe',
          ['-latest', '-prerelease', '-products', '*', '-requires', 'Microsoft.VisualStudio.Component.VC.Tools.x86.x64', '-property', 'installationPath']]],
        help: 'Install the workload "Desktop development with C++": https://visualstudio.microsoft.com/visual-cpp-build-tools/\n' +
          '请安装「使用 C++ 的桌面开发」：https://visualstudio.microsoft.com/visual-cpp-build-tools/'
      },
      { ...rust('Install Rust with the MSVC toolchain and open a new terminal: https://rustup.rs/\n请安装 Rust 的 MSVC 工具链，并重新打开终端：https://rustup.rs/'), build: true }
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
      { name: 'Git', test: [xcode, ['git', ['--version']]], help: xcodeHelp },
      { name: 'Command Line Tools for Xcode', build: true, test: [xcode, ['clang', ['--version']]], help: xcodeHelp },
      { ...rust("Run this command and open a new terminal: curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh\n" +
        "请运行以下命令，并重新打开终端：curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh"), build: true }
    ]
  }
}

export function platformOf(id) {
  if (Object.hasOwn(systems, id)) return { id, supported: true, ...systems[id] }
  return { id, supported: false, engineFiles: [], linkType: 'dir',
    reason: id === 'darwin-x64'
      ? 'Apple silicon and the Node.js for it are needed. This Node.js is for Intel processors.\n需要 Apple 芯片及其对应的 Node.js。当前的 Node.js 适用于 Intel 处理器。'
      : 'Windows x64 or a Mac with Apple silicon is needed. This system is ' + id + '.\n需要 Windows x64 或 Apple 芯片的 Mac。当前系统是 ' + id + '。' }
}

export const platform = platformOf(process.platform + '-' + process.arch)
export const { engineFiles, linkType } = platform

export function assertSupported(system = platform) {
  if (!system.supported) throw Error(system.reason)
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

const nodeTool = { name: 'Node.js 22.19 or 24', help: 'Install Node.js 24 LTS: https://nodejs.org/\n请安装 Node.js 24 LTS：https://nodejs.org/' }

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
    throw Error('The folder permits no new file, so nothing was saved. Your changes stay in the draft.\n' +
      '所在文件夹不允许新建文件，因此没有保存。编辑内容仍保留在草稿中。', { cause })
  }
  let cause
  try {
    if (await system.keepRights(file, temp, (program, args) => run(program, args, { windowsHide: true }), copy)) {
      await out.truncate()
      return out
    }
  } catch (error) { cause = error }
  await out.close()
  await discard(temp)
  const detail = /([ -~]+)\s*$/.exec(cause?.stderr || '')?.[1].split(': ').pop()
  throw Error('The access rights of the file cannot be kept, so nothing was saved. Your changes stay in the draft.' + (detail ? ' (' + detail + ')' : '') +
    '\n无法保留文件的访问权限，因此没有保存。编辑内容仍保留在草稿中。', { cause })
}

export const sameName = (a, b) => a.normalize('NFC') === b.normalize('NFC')

// The drafts and the older versions are copies of private files.
export function privateFolder(folder, system = platform) {
  if (!system.privateMode) return
  mkdirSync(folder, { recursive: true })
  if (statSync(folder).mode & 0o077) chmodSync(folder, system.privateMode)
}
