// Changed in 2026 by the fork billchizhang/dsh-office-live
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { copyFileSync, createReadStream, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { defaultRoot as gen } from '../host/runtime.js'
import { Fault, languages, say } from '../host/texts.js'
import { checkEngineFiles } from './engine-files.mjs'
import { explainFaults, language } from './language.mjs'

explainFaults()
if (process.platform !== 'win32' || process.arch !== 'x64') throw new Fault('build.system')
const project = resolve(fileURLToPath(new URL('..', import.meta.url)))
const read = file => readFileSync(file, 'utf8')
const json = file => JSON.parse(read(file))
const { name, version } = json(join(project, 'package.json'))
const pins = json(join(project, 'scripts/upstream.json'))
const native = join(project, '.local/release-native')
const run = (cmd, args, options = {}) => execFileSync(cmd, args, { cwd: gen, windowsHide: true, stdio: 'inherit', ...options })
const crates = ['win-clipboard-helper', 'xlsx-engine']
const flags = ['-C', 'target-feature=+crt-static', '--remap-path-prefix=' + process.env.USERPROFILE + '=/build', '--remap-path-prefix=' + gen + '=/src']
for (const crate of crates) {
  run('cargo', ['build', '--release', '--locked', '--target-dir', native, '--manifest-path', 'apps/sheets/native/' + crate + '/Cargo.toml'], {
    env: { ...process.env, CARGO_ENCODED_RUSTFLAGS: flags.join('\x1f'), CARGO_PROFILE_RELEASE_STRIP: 'symbols' }
  })
}
run(process.execPath, ['tools/gen-third-party-notices.mjs'])
const thirdParty = read(join(gen, 'apps/shell/build/THIRD-PARTY-NOTICES.txt'))
if (!thirdParty.includes('PDFium') || thirdParty.includes('cargo metadata unavailable')) throw new Fault('build.notices')

const dist = join(project, 'dist')
mkdirSync(dist, { recursive: true })
const stage = mkdtempSync(join(project, '.local/zip-'))
const dir = join(stage, 'DSH-Office-Live')
const engine = join(dir, 'runtime')
const files = {}
const unix = s => s.split(sep).join('/')
function put(path, content) {
  const file = join(dir, path)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, content, { flag: 'wx' })
}
function copy(source, to) {
  mkdirSync(dirname(to), { recursive: true })
  copyFileSync(source, to)
}
function tree(from, to, allow) {
  for (const file of readdirSync(from, { withFileTypes: true })) {
    const source = join(from, file.name)
    const dest = join(to, file.name)
    if (file.isSymbolicLink()) throw new Fault('build.link', { file: source })
    if (file.isDirectory()) tree(source, dest, allow)
    else if (file.isFile() && allow(file.name, source)) copy(source, dest)
  }
}

// Do not copy the checkout, a working profile, the build environment or any logs.
for (const path of ['client.js', 'package.json', 'cordis.patch.yml', 'LICENSE', 'NOTICE', 'icon.svg',
  'locale/zh.json', 'locale/en.json', 'scripts/desktop.mjs', 'scripts/engine-files.mjs',
  'scripts/check.mjs', 'scripts/probe.mjs', 'scripts/offline.mjs', 'scripts/language.mjs', 'scripts/upstream.json']) {
  copy(join(project, path), join(dir, path))
}
const hosts = run('git', ['ls-files', 'host/*.js'], { cwd: project, stdio: 'pipe', encoding: 'utf8' })
for (const path of hosts.trim().split(/\r?\n/)) copy(join(project, path), join(dir, path))
for (const dep of ['fflate', '@xmldom/xmldom']) {
  const path = join('node_modules', dep)
  tree(join(project, path), join(dir, path), f => /^(LICENSE|package\.json)$|\.(?:js|mjs|cjs)$/.test(f))
}
for (const mode of ['install', 'uninstall', 'check']) {
  const lines = [
    '@echo off', 'setlocal', 'chcp 65001 >nul', 'cd /d "%~dp0"',
    'set "ELECTRON_RUN_AS_NODE=1"', 'set "NODE_OPTIONS="', 'set "NODE_PATH="',
    '"%~dp0runtime\\node_modules\\electron\\dist\\electron.exe" "%~dp0scripts\\offline.mjs" ' + mode,
    'set "result=%errorlevel%"', 'if not "%result%"=="0" echo ' + languages.map(each => say(each, 'build.failed')).join(' / '),
    'if not defined DSH_OFFICE_NO_PAUSE pause', 'exit /b %result%', ''
  ]
  put(mode + '.cmd', lines.join('\r\n'))
}
for (const [guide, source] of [['README.txt', 'docs/OFFLINE.txt'], ['README.zh.txt', 'docs/OFFLINE.zh.txt']]) {
  put(guide, '\uFEFF' + read(join(project, source)).replace(/\r?\n/g, '\r\n'))
}

const el = 'node_modules/electron/dist'
tree(join(gen, el), join(engine, el), f => /^(?:electron\.exe|default_app\.asar|version|LICENSE|LICENSES\.chromium\.html|vk_swiftshader_icd\.json)$|\.(?:dll|pak|bin|dat)$/i.test(f))
const product = json(join(gen, 'apps/shell/package.json'))
put('runtime/apps/shell/package.json', JSON.stringify({
  name: product.name, productName: product.productName, version: product.version,
  main: product.main, license: product.license, private: true
}, null, 2))
const renderer = read(join(gen, 'apps/docs/out/renderer/index.html'))
for (const app of ['shell','docs','slides','sheets','html','pdf','markdown']) {
  const path = 'apps/' + app + '/out'
  tree(join(gen, path), join(engine, path), (f, src) => {
    if (app === 'docs' && src.includes('renderer') && /^index-[\w-]+\.(js|css)$/.test(f) && !renderer.includes(f)) return false
    return /\.(?:[cm]?js|json|html|css|wasm|png|jpe?g|gif|webp|svg|ico|ttf|otf|woff2?|bin|dat)$/i.test(f)
  })
}
tree(join(gen, 'apps/shell/web-preloads'), join(engine, 'apps/shell/web-preloads'), f => /\.js$/.test(f))
for (const crate of crates) {
  const exe = (crate === 'xlsx-engine' ? 'xlsx-sidecar' : crate) + '.exe'
  copy(join(native, 'release', exe), join(engine, 'apps/sheets/native', crate, 'target/release', exe))
}
for (const wasm of ['node_modules/@embedpdf/pdfium/dist/pdfium.wasm','apps/pdf/node_modules/harfbuzzjs/hb-subset.wasm','node_modules/@rhwp/core/rhwp_bg.wasm']) {
  copy(join(gen, wasm), join(engine, wasm))
}
const cli = 'packages/cli/dist'
tree(join(gen, cli, 'node_modules'), join(engine, cli, 'node_modules'), f =>
  !/\.(?:map|log|ts|tsx|zip|tgz|exe|cmd|bat|ps1|pem|key)$/i.test(f) && !f.startsWith('.'))
let cliText = read(join(gen, cli, 'genoffice.cjs'))
for (const path of [gen.replaceAll('\\','\\\\'), gen, unix(gen)]) cliText = cliText.replaceAll(path, '/genoffice')
put('runtime/' + cli + '/genoffice.cjs', cliText)

for (const path of ['LICENSE','NOTICE','LICENSE-UNICODE.txt','apps/docs/src/renderer/fonts/LICENSE-OFL.txt','apps/docs/src/renderer/fonts/README.md']) {
  copy(join(gen, path), join(engine, path))
}
copy(join(gen, el, 'LICENSES.chromium.html'), join(engine, 'LICENSES.chromium.html'))
const metadata = JSON.parse(run('cargo', ['metadata','--locked','--format-version','1','--manifest-path','apps/sheets/native/win-clipboard-helper/Cargo.toml'], { stdio: 'pipe', maxBuffer: 8e6 }))
const { licenseText } = await import(pathToFileURL(join(gen, 'tools/license-text.mjs')))
const clipboardNotices = metadata.packages.filter(p => p.source).map(p =>
  [p.name, p.version, p.license, p.repository, licenseText(p.name, dirname(p.manifest_path))].filter(Boolean).join('\n'))
put('runtime/THIRD-PARTY-NOTICES.txt', [thirdParty, 'Windows clipboard helper', ...clipboardNotices].join('\n\n'))
put('runtime/CHANGES.txt', 'DSH Office Live desktop integration build. Includes five web and editing patches, desktop session cookie handling, tracked Word selection updates, a repair of tracked deletions and moves of whole blocks in Word (scripts/word-blocks.patch of the source), and a launcher for the local editor. Build inputs are recorded in scripts/upstream.json.\n')
await checkEngineFiles(engine)

const forbidden = [process.env.USERPROFILE, process.env.USERPROFILE.replaceAll('\\','\\\\'), unix(process.env.USERPROFILE), process.env.USERNAME]
  .filter(x => x && x.length >= 6).flatMap(x => ['utf8','utf16le'].map(enc => Buffer.from(x, enc)))
let bytes = 0
for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue
  const path = join(entry.parentPath, entry.name)
  const rel = unix(relative(dir, path))
  if (/(?:^|\/)(?:\.env|\.git|\.npmrc|app-settings\.json|app-update\.yml|templates\/)|\.(?:log|dmp|pdb|map|docx|dotx|docm|dotm|xlsx|pptx|potx|pptm|potm|key|pem|sqlite|jsonl)$/i.test(rel)) throw new Fault('build.file', { file: rel })
  const data = readFileSync(path)
  if (forbidden.some(s => data.includes(s))) throw new Fault('build.local', { file: rel })
  bytes += data.length
  files[rel] = createHash('sha256').update(data).digest('hex')
}
for (const required of ['host/index.js', 'host/templates.js', 'node_modules/fflate/esm/index.mjs',
  'node_modules/@xmldom/xmldom/lib/index.js', 'runtime/' + el + '/resources/default_app.asar']) {
  if (!files[required]) throw new Fault('build.missing', { file: required })
}
await import(pathToFileURL(join(dir, 'host/index.js')))
put('release.json', JSON.stringify({ name, version, platform: 'win32-x64', genOffice: pins.genOffice, electron: read(join(engine,el,'version')).trim(), bytes, files }, null, 2))
const zip = join(dist, 'DSH-Office-Live-v' + version + '-win-x64.zip')
if (existsSync(zip)) throw new Fault('build.exists')
console.log(say(language, 'build.staged', { folder: dir, count: Object.keys(files).length, bytes }))
run('tar.exe', ['-a', '-cf', zip, '-C', stage, basename(dir)])
const hash = createHash('sha256')
for await (const chunk of createReadStream(zip)) hash.update(chunk)
const checksum = hash.digest('hex')
writeFileSync(zip + '.sha256', checksum + '  ' + basename(zip) + '\n')
console.log(checksum, basename(zip))
