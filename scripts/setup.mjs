// Changed in 2026 by the fork billchizhang/dsh-office-live
// Prepare a private, pinned GenOffice checkout. Never patch the user's DSH installation.
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { defaultRoot as root } from '../host/runtime.js'
import { assertSupported, hideProgram, missingTools, platform } from '../host/platform.js'
import { explain, Fault, say } from '../host/texts.js'
import { prepareDesktopEngine, prepareExcelEngine, prepareSlidesEngine, prepareWordEngine, repairWordBlocks } from './desktop-engine.mjs'
import { markSource, resetSource } from './engine-files.mjs'
import { explainFaults, language } from './language.mjs'

const pins = JSON.parse(readFileSync(new URL('./upstream.json', import.meta.url), 'utf8'))
const prepareOnly = process.argv.includes('--prepare-only')
// All checks come before the first download.
try {
  assertSupported()
  const missing = missingTools({ prepareOnly })
  if (missing.length) {
    throw new Fault('setup.tools', { tools: missing.map(tool => '- ' + tool.name + '\n  ' + say(language, tool.help)).join('\n') })
  }
} catch (error) {
  console.error(explain(error, language))
  process.exit(1)
}
// An old Node.js refuses this option before the script can say what is needed. So it comes after the check.
if (!process.execArgv.includes('--use-system-ca')) {
  const { status } = spawnSync(process.execPath, [...process.execArgv, '--use-system-ca', ...process.argv.slice(1)], { stdio: 'inherit', windowsHide: true })
  process.exit(status ?? 1)
}
explainFaults()
const run = (cwd, command, args) => execFileSync(command, args, { cwd, stdio: 'inherit', windowsHide: true })
const npm = args => run(root, process.execPath, [process.env.npm_execpath, ...args])

async function download(patch) {
  const response = await fetch('https://api.github.com/repos/knowflow-ai/KnowWork/git/blobs/' + patch.blob, {
    headers: { 'User-Agent': 'dsh-office-live' }, signal: AbortSignal.timeout(60000)
  })
  if (!response.ok) throw new Fault('setup.download', { file: patch.name, status: response.status })
  const bytes = Buffer.from((await response.json()).content, 'base64')
  if (createHash('sha256').update(bytes).digest('hex') !== patch.sha256) {
    throw new Fault('setup.checksum', { file: patch.name })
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
  const git = (...args) => run(staging, 'git', [...platform.git, ...args])
  git('init', '-q')
  git('fetch', '--depth=1', 'https://github.com/genspark-ai/genoffice.git', pins.genOffice)
  git('checkout', '-q', '--detach', pins.genOffice)
  // Each patch is based on the preceding one. Only publish the complete tree.
  for (const file of patches) git('apply', '--whitespace=nowarn', file)
  writeFileSync(join(staging, '.office-pins.json'), JSON.stringify(pins))
  markSource(staging)
  renameSync(staging, root)
}
const state = join(root, '.office-pins.json')
const installed = existsSync(state) ? JSON.parse(readFileSync(state, 'utf8')) : null
if ((installed && (installed.genOffice !== pins.genOffice ||
    JSON.stringify(installed.patches) !== JSON.stringify(pins.patches))) ||
    !existsSync(join(root, 'apps/shell/src/web/open-documents.ts'))) {
  throw new Fault('setup.pins')
}
resetSource(root)
prepareDesktopEngine(root)
prepareWordEngine(root)
prepareExcelEngine(root)
prepareSlidesEngine(root)
repairWordBlocks(root)
console.log(say(language, 'setup.ready'))
if (!prepareOnly) {
  const source = dirname(cache)
  if (!existsSync(join(source, 'node_modules/fflate/package.json')) ||
      !existsSync(join(source, 'node_modules/@xmldom/xmldom/package.json'))) {
    run(source, process.execPath, [process.env.npm_execpath, 'ci', '--ignore-scripts', '--no-audit', '--no-fund'])
  }
  process.env.PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD = '1'
  process.env.NODE_USE_SYSTEM_CA = '1'
  if (!platform.installFiles.every(file => existsSync(join(root, file)))) {
    npm(['ci', '--prefer-offline', '--no-audit', '--no-fund'])
  }
  hideProgram(root)
  npm(['run', 'build:all'])
}
