import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFile, cp, link, mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { platform, platformOf } from '../host/platform.js'
import { Runtime } from '../host/runtime.js'
import { checkEngineFiles, markSource, requiredFiles } from '../scripts/engine-files.mjs'
import { say } from '../host/texts.js'

const project = fileURLToPath(new URL('..', import.meta.url))

// The script runs in a copy of its files with an own PATH. A download stops with the text BLOCKED.
async function copy(t, language = 'en') {
  const root = await mkdtemp(join(tmpdir(), 'office-setup-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const target = join(root, 'copy')
  await mkdir(target)
  for (const part of ['host', 'scripts']) await cp(join(project, part), join(target, part), { recursive: true })
  await writeFile(join(target, 'package.json'), '{"type":"module"}')
  const block = join(root, 'block.mjs')
  await writeFile(block, "globalThis.fetch = async () => { throw Error('BLOCKED ' + process.execArgv.join(' ')) }\n")
  let count = 0
  async function run(tools, ...args) {
    const bin = join(root, 'bin-' + ++count)
    await mkdir(bin)
    // Node.js answers `--version` and `-p`, so it can stand in for each tool.
    for (const tool of tools) {
      const file = join(bin, tool)
      if (platform.id === 'win32-x64') await link(process.execPath, file + '.exe').catch(() => copyFile(process.execPath, file + '.exe'))
      else await symlink(process.execPath, file)
    }
    const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^(?:path|node_options|programfiles\(x86\))$/i.test(key)))
    const { status, stdout, stderr } = spawnSync(process.execPath, ['--import', pathToFileURL(block).href, join(target, 'scripts/setup.mjs'), ...args], {
      cwd: target, encoding: 'utf8', windowsHide: true, env: { ...env, DSH_OFFICE_LANG: language, PATH: bin, 'ProgramFiles(x86)': bin }
    })
    return { status, text: stdout + stderr, downloaded: (await readdir(target)).includes('.local') }
  }
  return { target, run }
}

const commands = [...new Set(platform.tools.flatMap(tool => tool.test.map(([command]) => command)))].filter(command => !/[\\/]/.test(command))

test('Setup names all missing tools in one message and downloads nothing', async t => {
  for (const [language, nothing] of [['en', /Nothing was downloaded\./], ['zh', /没有下载/]]) {
    const { run } = await copy(t, language)
    const { status, text, downloaded } = await run([])
    assert.equal(status, 1)
    assert.equal(downloaded, false)
    assert.doesNotMatch(text, /BLOCKED|\n\s+at /)
    assert.match(text, nothing)
    for (const tool of platform.tools) assert.ok(text.includes('- ' + tool.name + '\n  ' + say(language, tool.help)), tool.name)
  }
})

test('Setup names each hidden tool, and only what needs it', async t => {
  const { run } = await copy(t)
  for (const hidden of commands) {
    const there = commands.filter(command => command !== hidden)
    const { status, text, downloaded } = await run(there)
    assert.equal(status, 1)
    assert.equal(downloaded, false)
    assert.doesNotMatch(text, /BLOCKED/)
    const named = platform.tools.filter(tool => text.includes('- ' + tool.name + '\n')).map(tool => tool.name)
    assert.deepEqual(named, platform.tools.filter(tool => tool.test.some(([command]) => !there.includes(command))).map(tool => tool.name), hidden)
  }
})

test('The preparation needs only Git, and a download starts only after the check', async t => {
  const { run } = await copy(t)
  const git = platform.tools.find(tool => tool.name === 'Git').test.map(([command]) => command)
  const { text, downloaded } = await run(git, '--prepare-only')
  assert.match(text, /BLOCKED.*--use-system-ca/, 'a download trusts the certificates of the system')
  assert.equal(downloaded, true)
})

test('The command starts with no option that an old Node.js refuses before the check of its version', async () => {
  const { scripts } = JSON.parse(await readFile(join(project, 'package.json'), 'utf8'))
  assert.equal(scripts.setup, 'node scripts/setup.mjs')
})

test('Setup stops on a system that is not supported before it looks for a tool', async t => {
  const { target, run } = await copy(t)
  const reason = say('en', platformOf('darwin-x64').reason)
  await copyFile(join(project, 'host/platform.js'), join(target, 'host/real.js'))
  await writeFile(join(target, 'host/platform.js'), [
    "export * from './real.js'",
    "import { assertSupported as check, platformOf } from './real.js'",
    "export const platform = platformOf('darwin-x64')",
    'export const assertSupported = () => check(platform)'
  ].join('\n'))
  const { status, text, downloaded } = await run([])
  assert.equal(status, 1)
  assert.equal(downloaded, false)
  assert.equal(text.trim(), reason)
})

const git = (cwd, ...args) => {
  const { status, stdout, stderr } = spawnSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@localhost', ...args], { cwd, encoding: 'utf8', windowsHide: true })
  assert.equal(status, 0, stderr)
  return stdout
}

// A small source with the state that the script asks for: the first commit, a patch, and the packages that Git ignores.
async function engine(target, mark) {
  const root = join(target, '.local/gen')
  const files = {
    'apps/docs/a.ts': 'first', '.gitignore': 'node_modules/\nout/\n',
    'apps/shell/src/web/open-documents.ts': '', 'node_modules/tool.js': 'tool', 'apps/docs/out/built.js': 'built'
  }
  for (const [name, text] of Object.entries(files)) {
    await mkdir(dirname(join(root, name)), { recursive: true })
    await writeFile(join(root, name), text)
  }
  git(root, 'init', '-q')
  git(root, 'add', '-A')
  git(root, 'commit', '-q', '-m', 'first')
  await writeFile(join(root, 'apps/docs/a.ts'), 'patched')
  await writeFile(join(root, 'apps/docs/b.ts'), 'from a patch')
  await copyFile(join(target, 'scripts/upstream.json'), join(root, '.office-pins.json'))
  if (mark) markSource(root)
  return root
}

// Stands in for the changes of this repository; `version` is the version of the plugin.
const changes = (version, added) => `import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
export function prepareDesktopEngine(root) {
  const text = readFileSync(root + '/apps/docs/a.ts', 'utf8')
  if (text !== 'patched') throw Error('NOT CLEAN ' + text)
  writeFileSync(root + '/apps/docs/a.ts', text + ' ${version}')
}
export const prepareWordEngine = root => writeFileSync(root + '/apps/docs/${added}', '${version}')
export const prepareExcelEngine = root => appendFileSync(root + '/apps/docs/a.ts', ' and Excel')
export const prepareSlidesEngine = root => appendFileSync(root + '/apps/docs/a.ts', ' and PowerPoint')
export const repairWordBlocks = root => appendFileSync(root + '/apps/docs/a.ts', ' and the repair')
`
const setup = target => spawnSync(process.execPath, [join(target, 'scripts/setup.mjs'), '--prepare-only'], { cwd: target, encoding: 'utf8', windowsHide: true })

test('An update starts from the patched source, and what was built or downloaded stays', async t => {
  const { target } = await copy(t)
  const root = await engine(target, true)
  const list = async () => (await readdir(join(root, 'apps/docs'))).sort()
  const read = name => readFile(join(root, name), 'utf8')
  for (const [version, added] of [['one', 'old.ts'], ['two', 'new.ts'], ['two', 'new.ts']]) {
    await writeFile(join(target, 'scripts/desktop-engine.mjs'), changes(version, added))
    const { status, stderr } = setup(target)
    assert.equal(status, 0, stderr)
    assert.equal(await read('apps/docs/a.ts'), 'patched ' + version + ' and Excel and PowerPoint and the repair')
    assert.deepEqual(await list(), ['a.ts', 'b.ts', added, 'out'].sort())
  }
  assert.equal(await read('apps/docs/b.ts'), 'from a patch')
  assert.equal(await read('node_modules/tool.js'), 'tool')
  assert.equal(await read('apps/docs/out/built.js'), 'built')
})

test('A folder with no mark must be made again; setup says so and deletes nothing', async t => {
  const { target } = await copy(t)
  const root = await engine(target, false)
  // A repository around the folder, even one with the same mark, is never touched.
  await writeFile(join(target, 'own.txt'), 'own')
  git(target, 'init', '-q')
  git(target, 'add', 'own.txt')
  git(target, 'commit', '-q', '-m', 'own')
  git(target, 'update-ref', 'refs/dsh/patched', 'HEAD')
  await writeFile(join(target, 'own.txt'), 'changed')
  await writeFile(join(target, 'scripts/desktop-engine.mjs'), changes('one', 'old.ts'))
  for (const step of ['no mark', 'no repository']) {
    if (step === 'no repository') await rm(join(root, '.git'), { recursive: true })
    const { status, stderr } = setup(target)
    assert.equal(status, 1, step)
    assert.match(stderr, /Nothing was deleted\.[^]*npm run setup/)
    assert.doesNotMatch(stderr, /\n\s+at /)
    assert.equal(await readFile(join(root, 'apps/docs/a.ts'), 'utf8'), 'patched')
    assert.equal(await readFile(join(root, 'node_modules/tool.js'), 'utf8'), 'tool')
    assert.equal(await readFile(join(target, 'own.txt'), 'utf8'), 'changed')
  }
})

test('An editor with no review part is reported as old', async t => {
  const { target } = await copy(t)
  const root = join(target, 'editor')
  const put = async (name, text) => {
    await mkdir(dirname(join(root, name)), { recursive: true })
    await writeFile(join(root, name), text)
  }
  for (const file of requiredFiles) await put(file, 'SameSite=None; Secure; Partitioned')
  const built = app => 'apps/' + app + '/out/renderer/assets/index-abc.js'
  await assert.rejects(checkEngineFiles(root), /older build.*npm run setup/)
  await put(built('docs'), 'before "dsh_review" after')
  await put(built('sheets'), 'something else')
  await assert.rejects(checkEngineFiles(root), /older build/)
  await put(built('sheets'), 'before "dsh_review" after')
  await put(built('slides'), 'before "dsh_review" after')
  await assert.rejects(checkEngineFiles(root), /older build/)
  // The host asks the same before a change of the agent, because the page of PowerPoint cannot answer.
  assert.equal(await new Runtime(root).hasSlideReview(), false)
  await put(built('slides'), 'before "dsh:review-frames" after')
  await checkEngineFiles(root)
  assert.equal(await new Runtime(root).hasSlideReview(), true)
})
