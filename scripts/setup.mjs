// Prepare a private, pinned GenOffice checkout. Never patch the user's DSH installation.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { defaultRoot as root } from '../host/runtime.js'
import { prepareDesktopEngine, prepareWordEngine } from './desktop-engine.mjs'

const pins = JSON.parse(readFileSync(new URL('./upstream.json', import.meta.url), 'utf8'))
const prepareOnly = process.argv.includes('--prepare-only')
if (process.platform !== 'win32' || process.arch !== 'x64') throw Error('当前安装脚本支持 Windows x64。')
const run = (cwd, command, args) => execFileSync(command, args, { cwd, stdio: 'inherit', windowsHide: true })
const npm = args => run(root, process.execPath, [process.env.npm_execpath, ...args])

async function download(patch) {
  const response = await fetch('https://api.github.com/repos/knowflow-ai/KnowWork/git/blobs/' + patch.blob, {
    headers: { 'User-Agent': 'dsh-office-live' }, signal: AbortSignal.timeout(60000)
  })
  if (!response.ok) throw Error(patch.name + ' 下载失败，GitHub HTTP ' + response.status)
  const bytes = Buffer.from((await response.json()).content, 'base64')
  if (createHash('sha256').update(bytes).digest('hex') !== patch.sha256) {
    throw Error(patch.name + ' 校验失败，未应用补丁。')
  }
  return bytes
}

const cache = dirname(root)
mkdirSync(cache, { recursive: true })
if (!existsSync(root)) {
  const patches = []
  for (const patch of pins.patches) {
    const file = join(cache, patch.name)
    const cached = existsSync(file) && createHash('sha256').update(readFileSync(file)).digest('hex') === patch.sha256
    if (!cached) writeFileSync(file, await download(patch))
    patches.push(file)
  }
  const staging = mkdtempSync(join(cache, 'gen-prepare-'))
  const git = (...args) => run(staging, 'git', ['-c', 'core.autocrlf=false', '-c', 'core.longpaths=true', ...args])
  git('init', '-q')
  git('fetch', '--depth=1', 'https://github.com/genspark-ai/genoffice.git', pins.genOffice)
  git('checkout', '-q', '--detach', pins.genOffice)
  // Each patch is based on the preceding one. Only publish the complete tree.
  for (const file of patches) git('apply', '--whitespace=nowarn', file)
  writeFileSync(join(staging, '.office-pins.json'), JSON.stringify(pins))
  renameSync(staging, root)
}
const state = join(root, '.office-pins.json')
const installed = existsSync(state) ? JSON.parse(readFileSync(state, 'utf8')) : null
if ((installed && (installed.genOffice !== pins.genOffice ||
    JSON.stringify(installed.patches) !== JSON.stringify(pins.patches))) ||
    !existsSync(join(root, 'apps/shell/src/web/open-documents.ts'))) {
  throw Error('现有 .local/gen 与上游版本不匹配。请先退出 DSH，备份并移走该目录，再重新运行 npm run setup。')
}
prepareDesktopEngine(root)
prepareWordEngine(root)
console.log('GenOffice 源码和桌面补丁已准备好。')
if (!prepareOnly) {
  const source = dirname(cache)
  if (!existsSync(join(source, 'node_modules/fflate/package.json')) ||
      !existsSync(join(source, 'node_modules/@xmldom/xmldom/package.json'))) {
    run(source, process.execPath, [process.env.npm_execpath, 'ci', '--ignore-scripts', '--no-audit', '--no-fund'])
  }
  process.env.PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD = '1'
  process.env.NODE_USE_SYSTEM_CA = '1'
  if (!existsSync(join(root, 'node_modules/electron/dist/electron.exe')) ||
      !existsSync(join(root, 'node_modules/.bin/electron-vite.cmd'))) {
    npm(['ci', '--prefer-offline', '--no-audit', '--no-fund'])
  }
  npm(['run', 'build:all'])
}
