import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import fs, { chmod, mkdir, mkdtemp, readdir, readFile, rename, rm, stat, symlink, writeFile } from 'node:fs/promises'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { basename, dirname, join, toNamespacedPath } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { atomicWrite, Documents, inside } from '../host/files.js'
import { digest } from '../host/history.js'
import { apply } from '../host/index.js'
import { Runtime } from '../host/runtime.js'
import { definitions } from '../host/tools.js'
import * as system from '../host/platform.js'
import { explain, say } from '../host/texts.js'
import { assertSupported, engineEnv, engineFiles, enginePaths, linkType, missingTools, platform, platformOf } from '../host/platform.js'

const windows = platformOf('win32-x64')
const mac = platformOf('darwin-arm64')
const project = fileURLToPath(new URL('..', import.meta.url))

const apps = ['docs', 'sheets', 'slides'].flatMap(app => ['apps/' + app + '/out/renderer/index.html', 'apps/shell/web-preloads/preload-' + app + '.js'])

test('Each system has its program and its list of files', () => {
  assert.deepEqual(windows.engineFiles, [
    'node_modules/electron/dist/electron.exe', 'apps/shell/out/main/index.js', 'apps/shell/web-preloads/client.js',
    'apps/sheets/native/xlsx-engine/target/release/xlsx-sidecar.exe',
    'apps/sheets/native/win-clipboard-helper/target/release/win-clipboard-helper.exe', ...apps
  ])
  assert.deepEqual(mac.engineFiles, [
    'node_modules/electron/dist/Electron.app/Contents/MacOS/Electron', 'apps/shell/out/main/index.js', 'apps/shell/web-preloads/client.js',
    'apps/sheets/native/xlsx-engine/target/release/xlsx-sidecar', ...apps
  ])
  const root = join(project, 'engine')
  assert.deepEqual(enginePaths(root, windows), { program: join(root, 'node_modules/electron/dist/electron.exe'), shell: join(root, 'apps/shell') })
  assert.equal(enginePaths(root, mac).program, join(root, 'node_modules/electron/dist/Electron.app/Contents/MacOS/Electron'))
  assert.deepEqual(windows.installFiles, ['node_modules/electron/dist/electron.exe', 'node_modules/.bin/electron-vite.cmd'])
  assert.deepEqual(mac.installFiles, ['node_modules/electron/dist/Electron.app/Contents/MacOS/Electron', 'node_modules/.bin/electron-vite'])
  assert.equal(engineFiles, platform.engineFiles)
})

test('The temporary folder, the folder link and the Git settings follow the system', () => {
  const profile = join(project, 'profile')
  assert.deepEqual(engineEnv(profile, windows), { TEMP: join(profile, 'tmp'), TMP: join(profile, 'tmp') })
  assert.deepEqual(engineEnv(profile, mac), {})
  assert.equal(windows.linkType, 'junction')
  assert.equal(mac.linkType, 'dir')
  assert.equal(linkType, platform.linkType)
  assert.deepEqual(windows.git, ['-c', 'core.autocrlf=false', '-c', 'core.longpaths=true'])
  assert.deepEqual(mac.git, ['-c', 'core.autocrlf=false'])
})

test('macOS never shows the editor as an app of its own, and a missing file stops the build', async t => {
  const root = await mkdtemp(join(tmpdir(), 'office-dock-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const calls = []
  system.hideProgram(root, windows, (...call) => calls.push(call))
  assert.deepEqual(calls, [])
  const file = join(root, 'node_modules/electron/dist/Electron.app/Contents/Info.plist')
  system.hideProgram(root, mac, (...call) => calls.push(call))
  assert.deepEqual(calls.map(([program, args]) => [program, ...args]), [['/usr/bin/plutil', '-replace', 'LSUIElement', '-bool', 'YES', file]])

  const text = '<?xml version="1.0" encoding="UTF-8"?>\n<plist version="1.0"><dict><key>CFBundleName</key><string>Electron</string></dict></plist>\n'
  const onMac = platform.id === mac.id
  if (onMac) assert.throws(() => system.hideProgram(root))
  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, text)
  // A second run changes nothing.
  for (let i = 0; i < 2; i++) system.hideProgram(root)
  const after = await readFile(file, 'utf8')
  if (!onMac) return assert.equal(after, text)
  assert.equal(after.match(/<key>LSUIElement<\/key>\s*<true\/>/g)?.length, 1)
  assert.match(after, /<string>Electron<\/string>/)
})

test('An Intel Mac and Linux get a message that says what is needed', () => {
  assertSupported()
  assertSupported(windows)
  assertSupported(mac)
  const intel = platformOf('darwin-x64')
  assert.equal(intel.supported, false)
  assert.throws(() => assertSupported(intel), error => {
    assert.match(error.message, /^Apple silicon and the Node\.js for it are needed\. This Node\.js is for Intel processors\.$/)
    assert.match(explain(error, 'zh'), /Apple 芯片.*Intel/)
    return true
  })
  assert.throws(() => assertSupported(platformOf('linux-x64')), error => {
    for (const language of ['en', 'zh']) assert.match(explain(error, language), /linux-x64/)
    return true
  })
  assert.throws(() => enginePaths(project, intel), /Apple silicon/)
})

test('Each missing tool is in one list with a way to get it, and the preparation needs only Git', () => {
  for (const system of [windows, mac]) {
    const all = system.tools.map(tool => tool.name)
    assert.equal(all.length, 3)
    assert.deepEqual(missingTools({ system, run: () => true }), [])
    assert.deepEqual(missingTools({ system, run: () => false }).map(tool => tool.name), all)
    assert.deepEqual(missingTools({ system, run: () => false, prepareOnly: true }).map(tool => tool.name), ['Git'])
    assert.deepEqual(missingTools({ system, run: command => command !== 'cargo' }).map(tool => tool.name), ['Rust'])
    for (const version of ['20.19.0', '22.18.9', '23.11.0']) {
      assert.match(missingTools({ system, run: () => true, version })[0].name, /^Node\.js/)
    }
    for (const version of ['22.19.0', '24.0.0', '26.1.0']) assert.deepEqual(missingTools({ system, run: () => true, version }), [])
    for (const tool of missingTools({ system, run: () => false, version: '20.0.0' })) {
      for (const language of ['en', 'zh']) assert.match(say(language, tool.help), /https:\/\/|xcode-select --install/)
      assert.match(say('zh', tool.help), /[\u4e00-\u9fff]/)
    }
  }
})

// The Windows offline package has its own scripts. Everything else asks host/platform.js.
const windowsOnly = ['scripts/offline.mjs', 'scripts/package-win.mjs']
const systemTest = /process\s*(?:\?\.|\.)\s*(?:platform|arch)\b|process\s*\[|\}\s*=\s*process\b|\bos\.(?:platform|arch|type|machine)\b|\b(?:platform|arch|type|machine)\b[^;\n]*from 'node:os'/
const programName = /\.(?:exe|cmd)\b|'junction'/i

test('Only host/platform.js looks at the system or names a program of one system', async () => {
  const folders = await Promise.all(['host', 'scripts'].map(async dir => (await readdir(join(project, dir))).map(name => dir + '/' + name)))
  const files = ['client.js', ...folders.flat()].filter(file => /\.(?:js|mjs|ts)$/.test(file) && !windowsOnly.includes(file))
  assert.ok(files.includes('host/platform.js') && files.includes('scripts/setup.mjs') && files.length > 15)
  const found = []
  for (const file of files) {
    const text = await readFile(join(project, file), 'utf8')
    if (systemTest.test(text) || programName.test(text)) found.push(file)
  }
  assert.deepEqual(found, ['host/platform.js'])
  for (const text of ['process.platform', 'process.arch', "process['platform']", 'const { platform } = process', 'os.platform()', "import { arch } from 'node:os'"]) assert.match(text, systemTest)
  assert.match("'electron.exe'", programName)
  assert.doesNotMatch('pattern.exec(text)', programName)
})

// The tools of each system that set and read the access rights in a test.
const start = promisify(execFile)
const call = async (program, ...args) => (await start(program, args, { windowsHide: true })).stdout
const guests = '*S-1-5-32-546'
const user = [process.env.USERDOMAIN, process.env.USERNAME].filter(Boolean).join('\\')
const access = {
  'darwin-arm64': {
    makePrivate: file => chmod(file, 0o600),
    addEntry: file => call('/bin/chmod', '+a', 'everyone allow readextattr', file),
    addTag: file => call('/usr/bin/xattr', '-w', 'com.apple.metadata:_kMDItemUserTags', '("Red\\n6")', file),
    openToOthers: folder => call('/bin/chmod', '+a', 'everyone allow list,search,read,readattr,file_inherit', folder),
    onlyChange: async () => {}, // On macOS, the owner of a file can always change its rights.
    noChange: file => call('/bin/chmod', '+a', 'everyone deny write', file),
    noNewFile: folder => chmod(folder, 0o555),
    newFile: folder => chmod(folder, 0o755),
    noRemoval: file => call('/bin/chmod', '+a', 'everyone deny delete', file),
    removal: file => call('/bin/chmod', '-N', file),
    async rights(file) {
      const { mode, uid, gid } = await stat(file)
      const list = (await call('/bin/ls', '-leqd', file)).split('\n').slice(1)
      return [(mode & 0o7777).toString(8), uid, gid, ...list].join('\n').trim()
    },
    tags: file => call('/usr/bin/xattr', '-p', 'com.apple.metadata:_kMDItemUserTags', file),
    onlyForUser: async folder => ((await stat(folder)).mode & 0o777) === 0o700
  },
  'win32-x64': {
    makePrivate: file => call('icacls', toNamespacedPath(file), '/inheritance:r', '/grant:r', user + ':F'),
    addEntry: file => call('icacls', file, '/grant', guests + ':(R)'),
    addTag: async () => {}, // Windows has no Finder tags.
    openToOthers: folder => call('icacls', folder, '/grant', guests + ':(OI)(CI)(RX)'),
    onlyChange: folder => call('icacls', folder, '/inheritance:r', '/grant:r', user + ':(OI)(CI)(M)'),
    noChange: file => call('icacls', file, '/deny', user + ':(WD,AD)'),
    noNewFile: folder => call('icacls', folder, '/deny', user + ':(WD)'),
    newFile: folder => call('icacls', folder, '/remove:d', user),
    noRemoval: file => call('icacls', file, '/deny', user + ':(DE)'),
    removal: file => call('icacls', file, '/reset'),
    rights: async file => (await call('icacls', toNamespacedPath(file))).split(/\r?\n\r?\n/)[0].replace(toNamespacedPath(file), '').split(/\r?\n/).map(line => line.trim()).join('\n'),
    tags: async () => '',
    onlyForUser: async () => true // The rights of the user profile hold here, as before.
  }
}[platform.id]

async function workspace(t, name = 'Report.docx', folder = '') {
  const root = await mkdtemp(join(tmpdir(), 'office-rights-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const cwd = join(root, 'workspace', folder)
  await mkdir(cwd, { recursive: true })
  const file = join(cwd, name)
  await writeFile(file, 'first')
  const seen = {}
  const runtime = {
    start: () => ({ origin: 'http://localhost:4010', token: 'test' }),
    call: async (tool, args) => args.action === 'list'
      ? { documents: [...store.docs.values()].map(d => ({ id: 'web:' + d.id, path: seen.path?.(d.draft) || d.draft, kind: d.kind, dirty: false })) }
      : { ok: true }
  }
  const store = new Documents(runtime, join(root, 'data'))
  const open = async (path = file, folder = cwd) => store.get('session', (await store.open('session', folder, path)).id)
  return { root, cwd, file, store, open, seen }
}

const left = async cwd => (await readdir(cwd, { recursive: true })).filter(name => name.startsWith('.office-'))

// Saves, goes back to the older version and saves a copy. The rights stay the same each time.
async function check({ cwd, file, store, open }) {
  const now = async path => [await access.rights(path), await access.tags(path).catch(() => '')]
  const before = await now(file)
  let doc = await open()
  await writeFile(doc.draft, 'second')
  await store.save(doc, 'sync')
  assert.equal(await readFile(file, 'utf8'), 'second')
  assert.deepEqual(await now(file), before, 'save')
  const [version] = await store.history.list(doc)
  await store.changeVersion(doc, 'restore', { version: version.id })
  assert.equal(await readFile(file, 'utf8'), 'first')
  assert.deepEqual(await now(file), before, 'version change')
  doc = await open()
  await writeFile(doc.draft, 'a longer third text')
  const { copy } = await store.save(doc, 'copy')
  assert.equal(await readFile(join(cwd, copy), 'utf8'), 'a longer third text')
  // icacls cannot print each letter of the name, so the copy gets a plain one first.
  const plain = join(cwd, 'copy.docx')
  await rename(join(cwd, copy), plain)
  assert.deepEqual(await now(plain), before, 'copy')
  assert.deepEqual(await left(cwd), [])
}

test('A save, a version change and a copy keep a private file private', async t => {
  const space = await workspace(t)
  await access.makePrivate(space.file)
  await check(space)
})

test('A save, a version change and a copy keep an own entry of the access list and the Finder tags', async t => {
  const space = await workspace(t)
  await access.addEntry(space.file)
  await access.addTag(space.file)
  await check(space)
})

test('A private file stays private in a folder that gives its rights to each new file', async t => {
  const space = await workspace(t)
  await access.makePrivate(space.file)
  const outside = join(space.root, 'moved.docx')
  await rename(space.file, outside)
  await access.openToOthers(space.cwd)
  await rename(outside, space.file)
  await check(space)
})

test('A private file stays private in a folder that gives the right to change files and no more', async t => {
  const space = await workspace(t)
  await access.onlyChange(space.cwd)
  await access.makePrivate(space.file)
  await check(space)
})

test('A file keeps the rights that it got from another folder', async t => {
  const space = await workspace(t)
  const other = join(space.root, 'other')
  await mkdir(other)
  await access.openToOthers(other)
  await writeFile(join(other, 'Report.docx'), 'first')
  await rename(join(other, 'Report.docx'), space.file)
  await check(space)
})

for (const [what, ...place] of [
  ['with a hyphen at the start of its name', '-1.docx'],
  ['in a folder with a long path', 'Report.docx', join('a'.repeat(120), 'b'.repeat(120))]
]) {
  test('A private file ' + what + ' stays private', async t => {
    const space = await workspace(t, ...place)
    await access.makePrivate(space.file)
    await check(space)
  })
}

test('The new file never has content that more people can read than the original', async t => {
  const { cwd, file } = await workspace(t)
  await access.makePrivate(file)
  const outside = join(dirname(cwd), 'moved.docx')
  await rename(file, outside)
  await access.openToOthers(cwd)
  await rename(outside, file)
  const temp = join(cwd, '.office-test.tmp')
  const expected = await access.rights(file)
  let steps = 0
  const out = await system.sibling(file, temp, { async run(program, args, options) {
    try { return await start(program, args, options) }
    finally {
      // On Windows, the new file is in a folder of its own for a moment.
      for (const path of (await left(cwd)).map(name => join(cwd, name))) {
        if ((await stat(path)).size) assert.equal(await access.rights(path), expected)
      }
      steps++
    }
  } })
  await out.close()
  assert.ok(steps > 0)
  assert.equal(await access.rights(temp), expected)
})

test('A tool that fails, or that leaves out the rights with no error, stops the save', async t => {
  const { cwd, file } = await workspace(t)
  await access.addEntry(file)
  const make = fault => system.sibling(file, join(cwd, '.office-test.tmp'), {
    run: async (program, args, options) => /^\/bin\/cp$|\\robocopy\.exe$/.test(program) ? fault() : start(program, args, options)
  })
  await assert.rejects(make(() => ({ stdout: '' })), { key: 'rights.lost' })
  // cp and robocopy give the reason in different places. The codes of robocopy below 8 are no faults.
  for (const place of ['stderr', 'stdout']) {
    const full = Object.assign(Error('failed'), { code: 8, stderr: '', [place]: 'cp: ' + file + ': No space left on device\n' })
    await assert.rejects(make(() => { throw full }), { key: 'rights.lost', message: /access rights.*\(No space left on device\)$/ })
  }
  assert.deepEqual(await readdir(cwd), [basename(file)])
  assert.equal(await readFile(file, 'utf8'), 'first')
})

const busy = () => Object.assign(Error('held'), { code: 'EBUSY' })

test('A program that holds the new file for a moment does not stop a save, and one that does not let go leaves the original', async t => {
  const { cwd, file } = await workspace(t)
  await access.makePrivate(file)
  const before = await access.rights(file)
  const tries = new Map()
  let held = 2
  replace(t, 'rename', async (real, from, to) => {
    // Each rename of the save is held, also a second one of the same file.
    const step = from + ' > ' + to
    tries.set(step, (tries.get(step) || 0) + 1)
    if (tries.get(step) <= held) throw busy()
    return real(from, to)
  })
  await atomicWrite(file, 'second', digest('first'))
  assert.equal(await readFile(file, 'utf8'), 'second')
  held = Infinity
  await assert.rejects(atomicWrite(file, 'third', digest('second')))
  assert.equal(await readFile(file, 'utf8'), 'second')
  assert.equal(await access.rights(file), before)
  assert.deepEqual(await readdir(cwd), [basename(file)])
})

test('A change of the original during a save stops it, and the other version stays', async t => {
  const { cwd, file } = await workspace(t)
  let steps = 0
  // The content arrives in parts, so the change comes after the temporary file is there.
  async function* content() {
    yield 'mine'
    assert.equal((await left(cwd)).length, 1)
    await writeFile(file, 'theirs')
    steps++
  }
  await assert.rejects(atomicWrite(file, content(), digest('first')), { key: 'save.conflict' })
  assert.equal(steps, 1)
  assert.equal(await readFile(file, 'utf8'), 'theirs')
  assert.deepEqual(await readdir(cwd), [basename(file)])
})

test('A change of the original while the last step waits also stops the save, and the other version stays', async t => {
  const { cwd, file } = await workspace(t)
  let tries = 0
  replace(t, 'rename', async (real, from, to) => {
    if (to !== file) return real(from, to)
    tries++
    await writeFile(file, 'theirs')
    throw busy()
  })
  await assert.rejects(atomicWrite(file, 'mine', digest('first')), { key: 'save.conflict' })
  assert.equal(tries, 1)
  assert.equal(await readFile(file, 'utf8'), 'theirs')
  assert.deepEqual(await readdir(cwd), [basename(file)])
})

test('A program that has the original open at the start and closes it in time does not stop a save', async t => {
  const { file } = await workspace(t)
  let times = 0
  replace(t, 'open', async (real, path, ...more) => {
    if (path !== file) return real(path, ...more)
    times++
    throw busy()
  })
  await atomicWrite(file, 'second', digest('first'))
  assert.equal(times, 1)
  assert.equal(await readFile(file, 'utf8'), 'second')
})

for (const [what, protect, release] of [
  ['A read-only file', file => chmod(file, 0o444), file => chmod(file, 0o644)],
  ['A file with an entry of the access list that forbids a change', access.noChange, access.removal]
]) {
  test(what + ' is not changed, the draft stays, and a copy is possible', async t => {
    const { cwd, file, store, open } = await workspace(t)
    const doc = await open()
    await writeFile(doc.draft, 'second')
    await protect(file)
    const before = await access.rights(file)
    try {
      await assert.rejects(store.save(doc, 'sync'), { key: 'file.readonly' })
      assert.equal(await readFile(file, 'utf8'), 'first')
      assert.equal(await readFile(doc.draft, 'utf8'), 'second')
      assert.equal(await access.rights(file), before)
      assert.deepEqual(await left(cwd), [])
      const { copy } = await store.save(doc, 'copy')
      assert.equal(await readFile(join(cwd, copy), 'utf8'), 'second')
      await release(join(cwd, copy))
    } finally { await release(file) }
  })
}

for (const [where, prepare] of [['', async () => {}], [' in a folder that gives the right to change files and no more', access.onlyChange]]) {
  test('A file that must not be removed' + where + ' stays whole, no temporary file is left, and a copy is possible', async t => {
    const { cwd, file, store, open } = await workspace(t)
    await prepare(cwd)
    const doc = await open()
    await writeFile(doc.draft, 'second')
    await access.noRemoval(file)
    const before = await access.rights(file)
    try {
      const saved = await store.save(doc, 'sync').then(() => true, () => false)
      assert.equal(await readFile(file, 'utf8'), saved ? 'second' : 'first')
      assert.equal(await access.rights(file), before)
      assert.deepEqual(await readdir(cwd), [basename(file)])
      const { copy } = await store.save(doc, 'copy')
      assert.equal(await readFile(join(cwd, copy), 'utf8'), 'second')
      assert.deepEqual((await readdir(cwd)).sort(), [basename(file), copy].sort())
    } finally { for (const name of await readdir(cwd)) await access.removal(join(cwd, name)) }
  })
}

test('A folder that permits no new file stops the save, and the original and the draft stay', async t => {
  const { cwd, file, store, open } = await workspace(t)
  const doc = await open()
  await writeFile(doc.draft, 'second')
  await access.noNewFile(cwd)
  try {
    for (const mode of ['sync', 'copy']) await assert.rejects(store.save(doc, mode), { key: 'folder.readonly' })
    assert.equal(await readFile(file, 'utf8'), 'first')
    assert.equal(await readFile(doc.draft, 'utf8'), 'second')
    assert.deepEqual(await readdir(cwd), [basename(file)])
  } finally { await access.newFile(cwd) }
})

// icacls writes the list of a file to a text file: the name in one line, the list in the next one. robocopy gives a list to
// the file with the same name in another folder, and ends with 1 when it did. The list stays with a file that gets a new name.
const everyone = 'D:AI(A;ID;FA;;;SY)(A;ID;FA;;;WD)'
const onlyMe = 'D:PAI(A;;FA;;;S-1-5-21-1-2-3-1001)'
const number = async path => (await stat(path, { bigint: true })).ino
async function tools(file, list = everyone, { copied = list, fault } = {}) {
  const calls = []
  const lists = new Map([[await number(file), list]])
  return { calls, lists, async run(program, args) {
    const [, tool] = /\\System32\\(icacls|robocopy)\.exe$/.exec(program)
    calls.push(tool)
    if (tool === 'icacls') {
      const [path, action, saved] = args
      if (action === '/grant') {
        assert.deepEqual(args.slice(2), ['*S-1-3-4:F', '/T'])
        return fault?.('grant', path)
      }
      assert.equal(action, '/save')
      fault?.(tool, path)
      return writeFile(saved, basename(path) + '\r\n' + (lists.get(await number(path)) || everyone) + '\r\n', 'utf16le')
    }
    const [from, to, name, ...switches] = args
    assert.equal(join(from, name), file)
    // The list and never the content, only for a file that is there, with one try, and with the reason of a fault at the end.
    assert.deepEqual(switches, ['/COPY:S', '/XL', '/R:0', '/NJS'])
    fault?.(tool, join(to, name))
    lists.set(await number(join(to, name)), copied)
    throw Object.assign(Error(tool), { code: 1 })
  } }
}

test('Windows: the access list goes to the new file, and a list that cannot be kept stops the save', async t => {
  const { cwd, file } = await workspace(t)
  const temp = join(cwd, '.office-test.tmp')
  const make = async tool => {
    try { await (await system.sibling(file, temp, { system: windows, run: tool.run })).close() }
    finally { assert.equal(await readFile(file, 'utf8'), 'first') }
    assert.equal(await readFile(temp, 'utf8'), '')
    assert.deepEqual(await left(cwd), [basename(temp)])
    const list = tool.lists.get(await number(temp))
    await rm(temp)
    return list
  }
  const refused = async (tool, reason = '') => {
    await assert.rejects(make(tool), { key: 'rights.lost', values: { detail: reason } })
    assert.deepEqual(await readdir(cwd), [basename(file)])
  }
  const code = (value, stdout) => () => { throw Object.assign(Error('tool'), { code: value, stdout }) }

  let tool = await tools(file)
  await make(tool)
  assert.deepEqual(tool.calls, ['icacls', 'icacls'], 'the folder already gives the same list')

  // The second list has the inherited entries of another folder. They stay inherited.
  for (const list of [onlyMe, 'D:AI(A;ID;FA;;;SY)(A;ID;FR;;;BU)']) {
    tool = await tools(file, list)
    assert.equal(await make(tool), list)
    assert.deepEqual(tool.calls, ['icacls', 'icacls', 'icacls', 'robocopy', 'icacls'])
  }

  // The full rights for the owner are only a help for robocopy.
  assert.equal(await make(await tools(file, onlyMe, { fault: tool => { if (tool === 'grant') code(5)() } })), onlyMe)

  await refused(await tools(file, onlyMe, { copied: everyone }))
  // The entries are the same, but a later change of the folder would open the file.
  await refused(await tools(file, 'D:PAI(A;;FA;;;SY)', { copied: 'D:AI(A;ID;FA;;;SY)' }))

  const copying = fault => tool => { if (tool === 'robocopy') fault() }
  await refused(await tools(file, onlyMe, { fault: copying(code(2)) }))
  await refused(await tools(file, onlyMe, { fault: copying(code('ENOENT')) }))
  const denied = '2026/12/25 00:31:21 ERROR 5 (0x00000005) Copying NTFS Security to Destination File ' + file + '\r\nAccess is denied.\r\r\n\r\n'
  await refused(await tools(file, onlyMe, { fault: copying(code(8, denied)) }), ' (Access is denied.)')

  await make(await tools(file, everyone, { fault: code(1) }))
  await refused(await tools(file, everyone, { fault: (_, path) => { if (path.startsWith(cwd)) code(5)() } }))
  await refused(await tools(file, everyone, { fault: (_, path) => { if (path === file) code(5)() } }))
  await refused(await tools(file, everyone, { fault: (_, path) => { if (path === temp) code(5)() } }))
  await refused(await tools(file, everyone, { fault: code('ENOENT') }))
})

// The plugin gets `step` in the place of this function of node:fs/promises until the test ends.
function replace(t, name, step) {
  const real = fs[name]
  t.mock.method(fs, name, (...args) => step(real, ...args))
  syncBuiltinESMExports()
  t.after(() => {
    t.mock.restoreAll()
    syncBuiltinESMExports()
  })
}

test('Windows: a file that takes the name of the new file in the meantime stays', async t => {
  const { cwd, file } = await workspace(t)
  const copy = join(cwd, 'Copy.docx')
  replace(t, 'rename', async (real, from, to) => {
    await real(from, to)
    if (from === copy) await writeFile(copy, 'theirs')
  })
  const { run } = await tools(file, onlyMe)
  await assert.rejects(system.sibling(file, copy, { copy: true, system: windows, run }), { code: 'EEXIST' })
  assert.equal(await readFile(copy, 'utf8'), 'theirs')
  assert.deepEqual((await readdir(cwd)).sort(), [basename(copy), basename(file)])
})

function host(t, home, undo = []) {
  const before = process.env.DSH_HOME
  process.env.DSH_HOME = home
  const routes = []
  const ctx = {
    on() {}, inject() {}, sessions: { get: () => ({ header: { cwd: home } }) },
    effect: fn => { const stop = fn(); if (typeof stop === 'function') undo.push(stop) },
    webServer: { register: route => { routes.push(route) } }, tools: { register() {} }
  }
  t.after(() => {
    if (before === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = before
    for (const stop of undo.splice(0)) stop()
  })
  apply(ctx)
  return async (body, headers = {}, remoteAddress = '127.0.0.1') => {
    const result = {}
    const res = { writeHead(status) { result.status = status; return res }, end(text) { result.text = text } }
    const req = {
      socket: { remoteAddress }, method: 'POST', headers: { host: '127.0.0.1', 'x-office-client': 'dsh', ...headers },
      async *[Symbol.asyncIterator]() { result.read = true; yield Buffer.from(JSON.stringify(body)) }
    }
    await routes[0].handler(req, res)
    return result
  }
}

test('A request from another page or computer is refused before it is read, also with a language', async t => {
  const { root } = await workspace(t)
  const request = host(t, join(root, 'home'))
  const body = { session: 'session', action: 'templates' }
  const language = { 'x-office-language': 'en' }
  for (const [headers, address] of [[{ 'sec-fetch-site': 'cross-site' }], [{ 'x-office-client': '' }], [{ host: 'example.com' }], [{}, '192.0.2.1']]) {
    assert.deepEqual(await request(body, { ...language, ...headers }, address), { status: 403, text: undefined })
  }
  assert.equal((await request(body, language)).status, 200)
})

test('At a normal quit, the editor stops after the drafts are saved, and nothing starts it again', async t => {
  const { root } = await workspace(t)
  const steps = []
  let runtime
  t.mock.method(Documents.prototype, 'close', async function () {
    runtime = this.runtime
    steps.push('save')
    await new Promise(resolve => setTimeout(resolve, 20))
    steps.push('saved')
  })
  t.mock.method(Runtime.prototype, 'stop', () => { steps.push('stop') })
  const launch = t.mock.method(Runtime.prototype, 'launch', async () => { throw Error('started') })
  const undo = []
  host(t, join(root, 'home'), undo)
  await Promise.all(undo.splice(0).map(stop => stop()))
  assert.deepEqual(steps, ['save', 'saved', 'stop'])
  await assert.rejects(runtime.call('open_documents', { action: 'list' }), { key: 'engine.start' })
  assert.equal(launch.mock.callCount(), 0)
})

test('The data folder of the plugin is only for the user, also when it had wider rights', async t => {
  const { root } = await workspace(t)
  const data = join(root, 'home', 'data', 'dsh-office-live')
  const parent = dirname(data)
  await mkdir(parent, { recursive: true })
  const request = host(t, join(root, 'home'))
  assert.ok(await access.onlyForUser(data), 'after the first start')
  await mkdir(data, { recursive: true })
  await chmod(data, 0o755)
  assert.equal((await request({ session: 'session', action: 'templates' })).status, 200)
  assert.ok(await access.onlyForUser(data), 'after a request')
  await chmod(data, 0o755)
  host(t, join(root, 'home'))
  assert.ok(await access.onlyForUser(data), 'after a start')
  assert.equal((await stat(parent)).mode & 0o077, (await stat(join(root, 'home'))).mode & 0o077, 'the folder of DSH stays as it is')
})

const composed = 'Résumé.docx'.normalize('NFC')
const decomposed = composed.normalize('NFD')
const mixed = 'Résumé'.normalize('NFC').slice(0, 4) + 'mé.docx'.normalize('NFD')
const exists = path => stat(path).then(() => true, () => false)

test('Two names are the same when only their Unicode form is different', () => {
  assert.equal(new Set([composed, decomposed, mixed]).size, 3)
  for (const name of [composed, decomposed, mixed]) assert.ok(system.sameName(name, composed))
  assert.ok(!system.sameName(composed, 'Resume.docx'))
  assert.ok(!system.sameName('NOW.docx', 'now.docx'))
})

test('The agent and the editor find an open file in each Unicode form of its name', async t => {
  for (const [disk, other] of [[composed, decomposed], [decomposed, composed]]) {
    const { cwd, store, open, seen } = await workspace(t, disk)
    const doc = await open(disk)
    assert.equal((await store.resolveTarget('session', disk)).id, doc.id)
    assert.equal((await store.resolveTarget('session', other)).id, doc.id)
    assert.equal((await store.resolveTarget('session', doc.id)).id, doc.id)
    if (await exists(join(cwd, other))) assert.equal((await open(other)).id, doc.id)
    const run = (name, args) => definitions(store).find(tool => tool.name === name).execute(args, { agent: { session: { id: 'session' } } })
    seen.path = path => path.replace(basename(path), other)
    assert.deepEqual(JSON.parse(await run('office_list', {})).map(row => row.document), [doc.id])
    assert.equal((await store.target(doc)).id, 'web:' + doc.id)
    await run('office_read', { document: other })
    await writeFile(doc.draft, 'second')
    await run('office_save', { document: other })
    assert.equal(await readFile(doc.file, 'utf8'), 'second')
    await assert.rejects(store.resolveTarget('other', other), { key: 'document.none' })
  }
})

test('The disk decides about upper and lower case', async t => {
  const { cwd, store, open } = await workspace(t, 'now.docx')
  const doc = await open('now.docx')
  if (await exists(join(cwd, 'NOW.DOCX'))) {
    assert.equal((await store.resolveTarget('session', 'NOW.DOCX')).id, doc.id)
    assert.equal((await open('NOW.DOCX')).id, doc.id)
  } else await assert.rejects(async () => store.resolveTarget('session', 'NOW.DOCX'), { key: 'document.none' })
})

test('Two open files that both fit are no match, but an exact name wins', async t => {
  const first = await workspace(t, composed)
  const second = join(first.root, 'second')
  await mkdir(second)
  await writeFile(join(second, decomposed), 'first')
  const one = await first.open(composed)
  const two = await first.open(decomposed, second)
  const find = async name => (await first.store.resolveTarget('session', name)).id
  assert.equal(await find(composed), one.id)
  assert.equal(await find(decomposed), two.id)
  await assert.rejects(find(mixed), { key: 'document.many' })
})

test('A name that the disk gives to another file never leads to the open one', async t => {
  const { cwd, store } = await workspace(t)
  const [here, there] = ['é'.normalize('NFC'), 'é'.normalize('NFD')]
  for (const folder of [here, 'other']) {
    await mkdir(join(cwd, folder))
    await writeFile(join(cwd, folder, 'a.docx'), folder)
  }
  const doc = store.get('session', (await store.open('session', cwd, here + '/a.docx')).id)
  assert.equal((await store.resolveTarget('session', there + '/a.docx')).id, doc.id)
  await rename(join(cwd, here), join(cwd, 'before'))
  await symlink(join(cwd, 'other'), join(cwd, there), linkType)
  await assert.rejects(async () => store.resolveTarget('session', there + '/a.docx'), { key: 'document.none' })
})

test('A link that leaves the workspace is refused in each form of its name', async t => {
  const { root, cwd, store } = await workspace(t)
  await mkdir(join(root, 'outside'))
  await writeFile(join(root, 'outside', composed), 'secret')
  await symlink(join(root, 'outside'), join(cwd, 'Résumé-link'.normalize('NFC')), linkType)
  await assert.rejects(inside(cwd, 'Résumé-link'.normalize('NFC') + '/' + composed), { key: 'path.outside' })
  for (const folder of ['Résumé-link'.normalize('NFD'), 'RÉSUMÉ-LINK'.normalize('NFC')]) {
    for (const name of [composed, decomposed]) {
      const path = folder + '/' + name
      const known = await exists(join(cwd, path))
      await assert.rejects(inside(cwd, path), known ? { key: 'path.outside' } : /ENOENT/)
      await assert.rejects(store.open('session', cwd, path), known ? { key: 'path.outside' } : /ENOENT/)
      await assert.rejects(async () => store.resolveTarget('session', path), { key: 'document.none' })
    }
  }
  assert.deepEqual([...store.docs.values()], [])
})
