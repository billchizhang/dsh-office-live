// Changed in 2026 by the fork billchizhang/dsh-office-live
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readdir, readFile, writeFile, rm, realpath, rename } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { checkEngineFiles, requiredFiles } from '../scripts/engine-files.mjs'
import { installDesktop } from '../scripts/desktop.mjs'
import { prepareDesktopEngine, prepareExcelEngine, prepareSlidesEngine, prepareWordEngine } from '../scripts/desktop-engine.mjs'
import { engineRoot } from '../host/runtime.js'
import { explain } from '../host/texts.js'

// A made-up editor: the files that the check asks for, with the words that it looks for.
const main = 'apps/shell/out/main/index.js'
const editor = { ...Object.fromEntries(requiredFiles.map(part => [part, ''])), [main]: 'SameSite=None; Secure; Partitioned',
  'apps/docs/out/renderer/assets/index.js': 'dsh_review', 'apps/sheets/out/renderer/assets/index.js': 'dsh_review',
  'apps/slides/out/renderer/assets/index.js': 'dsh:review-frames' }

async function temp(t) {
  const root = await mkdtemp(join(tmpdir(), 'office-desktop-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  return root
}

test('The plugin can be installed and removed again and again, and the other plugins and settings of the profile stay', async t => {
  const home = await temp(t)
  const folder = join(home, 'profiles/desktop')
  const path = join(folder, 'package.json')
  const original = { dependencies: { example: '1' }, dsh: { profile: { bundles: ['@deepseek-ai/dsh-desktop-host', 'example'] } } }
  await mkdir(folder, { recursive: true })
  await writeFile(path, JSON.stringify(original))
  const previous = process.env.DSH_OFFICE_RUNTIME
  process.env.DSH_OFFICE_RUNTIME = home
  try {
    await assert.rejects(installDesktop(home), { key: 'engine.file' })
    assert.equal(await readFile(path, 'utf8'), JSON.stringify(original))
    for (const [part, text] of Object.entries(editor)) {
      await mkdir(dirname(join(home, part)), { recursive: true })
      await writeFile(join(home, part), part === main ? '' : text)
    }
    await assert.rejects(checkEngineFiles(home), { key: 'engine.patch' })
    await writeFile(join(home, main), editor[main])
    for (const part of Object.keys(editor).filter(part => part.endsWith('assets/index.js'))) {
      await writeFile(join(home, part), 'an older build')
      await assert.rejects(checkEngineFiles(home), { key: 'engine.review' }, part)
      await writeFile(join(home, part), editor[part])
    }
    const { backup } = await installDesktop(home)
    assert.deepEqual(JSON.parse(await readFile(backup, 'utf8')), original)
    assert.equal((await installDesktop(home)).changed, false)
    assert.equal(await realpath(join(folder, 'node_modules/dsh-office-live')), await realpath('.'))
    assert.equal((await installDesktop(home, true)).changed, true)
    assert.deepEqual(JSON.parse(await readFile(path, 'utf8')), original)
    assert.equal((await installDesktop(home, true)).changed, false)
  } finally {
    if (previous === undefined) delete process.env.DSH_OFFICE_RUNTIME
    else process.env.DSH_OFFICE_RUNTIME = previous
  }
})

test('When the desktop host is missing, an installation restores it and Office, and the other plugins, their order and the local link stay', async t => {
  const home = await temp(t)
  const profile = join(home, 'profiles/desktop')
  const target = join(home, 'office')
  const path = join(profile, 'package.json')
  const base = '@deepseek-ai/dsh-base'
  const web = '@deepseek-ai/dsh-web-app'
  const desktop = '@deepseek-ai/dsh-desktop-host'
  const plugin = 'dsh-office-live'
  await mkdir(profile, { recursive: true })
  await mkdir(target, { recursive: true })
  await writeFile(join(target, 'release.json'), '{}')
  for (const [part, text] of Object.entries(editor)) {
    const file = join(target, 'runtime', part)
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, text)
  }
  const initial = { name: 'dsh-profile-desktop', dependencies: { other: '1.0' }, dsh: { profile: { bundles: [base, web, desktop, 'other'] } } }
  await writeFile(path, JSON.stringify(initial))
  await installDesktop(home, false, target)
  for (const keepOffice of [false, true]) {
    const damaged = JSON.parse(await readFile(path, 'utf8'))
    damaged.dsh.profile.bundles = [base, web, 'other', ...(keepOffice ? [plugin] : [])]
    await writeFile(path, JSON.stringify(damaged))
    const { changed, backup } = await installDesktop(home, false, target)
    assert.equal(changed, true)
    assert.deepEqual(JSON.parse(await readFile(backup, 'utf8')), damaged)
    const fixed = JSON.parse(await readFile(path, 'utf8'))
    assert.deepEqual(fixed.dsh.profile.bundles, [base, web, desktop, 'other', plugin])
    assert.deepEqual(fixed.dependencies, damaged.dependencies)
    assert.equal((await installDesktop(home, false, target)).changed, false)
  }
  await installDesktop(home, true, target)
  const wrong = JSON.stringify({ ...initial, name: 'dsh-profile-web', dsh: { profile: { bundles: [base, web] } } })
  await writeFile(path, wrong)
  await assert.rejects(installDesktop(home, false, target), { key: 'desktop.none' })
  assert.equal(await readFile(path, 'utf8'), wrong)
})

test('When another folder is connected, the message names it and how to remove it, and nothing changes', async t => {
  const home = await temp(t)
  const profile = join(home, 'profiles/desktop')
  const file = join(profile, 'package.json')
  const link = join(profile, 'node_modules/dsh-office-live')
  const [first, second] = [join(home, 'first author'), join(home, 'fork')]
  for (const dir of [first, second]) for (const [part, text] of Object.entries({ 'release.json': '{}', ...Object.fromEntries(Object.entries(editor).map(([part, text]) => ['runtime/' + part, text])) })) {
    await mkdir(dirname(join(dir, part)), { recursive: true })
    await writeFile(join(dir, part), text)
  }
  const original = JSON.stringify({ dependencies: { other: '1' }, dsh: { profile: { bundles: ['@deepseek-ai/dsh-desktop-host', 'other'] } } })
  await mkdir(profile, { recursive: true })
  await writeFile(file, original)
  await installDesktop(home, false, first)
  const state = async () => [await readFile(file, 'utf8'), (await readdir(profile)).sort()]
  const before = await state()
  const refused = async (key, command, remove) => {
    const error = await installDesktop(home, remove, second).then(() => assert.fail('it was replaced'), error => error)
    assert.equal(error.key, key)
    for (const language of ['en', 'zh']) {
      const text = explain(error, language)
      assert.ok(text.includes(first) && text.includes(command), text)
    }
  }
  for (const remove of [false, true]) await refused('desktop.package', 'uninstall.cmd', remove)
  await rm(join(first, 'release.json'))
  for (const remove of [false, true]) await refused('desktop.same', 'npm run remove:desktop', remove)
  assert.deepEqual(await state(), before)
  assert.equal(await realpath(link), await realpath(first))

  // The folder was deleted or moved, so its own command cannot run any more.
  await rename(first, first + ' moved')
  await refused('desktop.gone', 'npm run remove:desktop')
  assert.deepEqual(await state(), before)
  assert.equal((await installDesktop(home, true, second)).changed, true)
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), JSON.parse(original))
  await installDesktop(home, false, second)
  assert.equal(await realpath(link), await realpath(second))

  // A plugin that is not a link belongs to somebody else. It is never removed.
  await installDesktop(home, true, second)
  await mkdir(link, { recursive: true })
  for (const remove of [false, true]) await assert.rejects(installDesktop(home, remove, second), { key: 'desktop.copy' })
  assert.deepEqual(await readdir(join(profile, 'node_modules')), ['dsh-office-live'])
})

test('Only the desktop app gets a partitioned cookie, and a second build changes nothing again', async t => {
  const root = await temp(t)
  const dir = join(root, 'apps/shell/src/web')
  await mkdir(dir, { recursive: true })
  const file = join(dir, 'static.ts')
  await writeFile(file, '  return `${tokenCookieName(port)}=${token}; Path=/; HttpOnly; SameSite=Strict`')
  prepareDesktopEngine(root)
  const adapted = await readFile(file, 'utf8')
  assert.ok(adapted.includes("url.searchParams.get('host') === 'dsh-app://app'"))
  assert.ok(adapted.includes("desktop ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Strict'"))
  prepareDesktopEngine(root)
  assert.equal(await readFile(file, 'utf8'), adapted)
})

test('An offline package uses its own editor first, and can be updated, set back and removed', async t => {
  const home = await temp(t)
  const profile = join(home, 'profiles/desktop')
  const link = join(profile, 'node_modules/dsh-office-live')
  const file = join(profile, 'package.json')
  const original = { dependencies: { unrelated: '1.0.0' }, dsh: { profile: { bundles: ['@deepseek-ai/dsh-desktop-host', 'unrelated'] } } }
  await mkdir(profile, { recursive: true })
  await writeFile(file, JSON.stringify(original))
  const old = join(home, 'versions/v0.3.1')
  const next = join(home, 'versions/v0.3.2')
  for (const dir of [old, next]) {
    await mkdir(dir, { recursive: true })
    await writeFile(join(dir, 'release.json'), '{}')
    assert.equal(engineRoot(dir), join(dir, 'runtime'))
    for (const [part, text] of Object.entries(editor)) {
      const out = join(dir, 'runtime', part)
      await mkdir(dirname(out), { recursive: true })
      await writeFile(out, text)
    }
  }
  await installDesktop(home, false, old)
  await assert.rejects(installDesktop(home, false, next), { key: 'desktop.package' })
  await installDesktop(home, false, next, old)
  assert.equal(await realpath(link), await realpath(next))
  await installDesktop(home, false, old, next)
  assert.equal(await realpath(link), await realpath(old))
  await installDesktop(home, true, old)
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), original)
})

test('The Word part sends keys, also in an editor source that was prepared before', async t => {
  const root = await temp(t)
  const dir = join(root, 'apps/docs/src/renderer')
  await mkdir(dir, { recursive: true })
  const file = join(dir, 'host-bridge.ts')
  await writeFile(file, [
    'if (event.source !== win.parent || event.origin !== origin) return',
    "if (data.type === 'genoffice:reveal-block') reveal()",
    'post({ selection: selectionForHost(editor), })'
  ].join('\n'))
  await writeFile(join(dir, 'mcp-bridge.ts'), 'if (isAgentCommand(command)) {')
  prepareWordEngine(root)
  const adapted = await readFile(file, 'utf8')
  assert.match(adapted, /catch \{ error = 'selection\.failed' \}/)
  await writeFile(file, adapted.replace("'selection.failed'", "'当前选区无法应用修订。'"))
  prepareWordEngine(root)
  assert.equal(await readFile(file, 'utf8'), adapted)
  for (const text of [adapted, await readFile(join(dir, 'dsh-selection.ts'), 'utf8')]) assert.doesNotMatch(text, /[\u3000-\uffef]/)
  await writeFile(file, adapted.replace("catch { error = 'selection.failed' }", ''))
  assert.throws(() => prepareWordEngine(root), /host-bridge\.ts/)
})

test('The review of Word is connected at one place, or nothing changes', async t => {
  const root = await temp(t)
  const dir = join(root, 'apps/docs/src/renderer')
  await mkdir(dir, { recursive: true })
  const names = ['host-bridge.ts', 'mcp-bridge.ts']
  const place = 'if (isAgentCommand(command)) {'
  const read = () => Promise.all(names.map(name => readFile(join(dir, name), 'utf8')))
  const bridge = "if (event.source !== win.parent || event.origin !== origin) return\nif (data.type === 'genoffice:reveal-block') reveal()\npost({ selection: selectionForHost(editor), })"
  await writeFile(join(dir, names[0]), bridge)
  for (const wrong of ['', place + '\n' + place]) {
    await writeFile(join(dir, names[1]), wrong)
    assert.throws(() => prepareWordEngine(root), { key: 'setup.word', values: { file: names[1] } })
    assert.deepEqual(await read(), [bridge, wrong])
  }
  await writeFile(join(dir, names[1]), 'first line\n' + place + '\nlast line\n')
  prepareWordEngine(root)
  const done = await read()
  assert.match(done[1], /^\/\/ Changed in 2026 by the fork .*\nimport \{ runReview \} from '\.\/dsh-review-docs'\nfirst line\n[^]*\nlast line\n$/)
  // Before the editor looks for the tool, because it does not know this one.
  assert.match(done[1], /if \(command === 'run_tool' && name === 'dsh_review'\) \{\n +return runReview\(.*deps\.getCtx.*\n +\}\n +if \(isAgentCommand\(command\)\) \{/)
  assert.equal(await readFile(join(dir, 'dsh-review-docs.ts'), 'utf8'), await readFile('scripts/dsh-review-docs.ts', 'utf8'))
  prepareWordEngine(root)
  assert.deepEqual(await read(), done)
})

test('The Excel part is connected at one place in each of three files, or nothing changes', async t => {
  const root = await temp(t)
  const dir = join(root, 'apps/sheets/src/renderer')
  await mkdir(dir, { recursive: true })
  const places = {
    'mcp-agent-commands.ts': 'if (!WORKBOOK_TOOLS.some((tool) => tool.name === name) || RUN_TOOL_EXCLUDED.has(name)) {',
    'op-executor.ts': 'const run = applyQueue.then(() => applyChangePlanNow(plan, ctx, options))',
    'App.tsx': ["      void handleSaveRef.current('recovery')", '    return () => window.clearInterval(id)',
      '    const aiBusyRangeDisposable = installAiBusyRange(runtime)'].join('\n')
  }
  const write = files => Promise.all(Object.entries(files).map(([name, text]) => writeFile(join(dir, name), 'first line\n' + text + '\nlast line\n')))
  const main = join(root, 'apps/sheets/src/main/sheets-main.ts')
  await mkdir(dirname(main))
  // The host reads the crash copy, so its place must be the known one.
  const crash = ["userDataPath('sheets-autosave')", "`${createHash('sha1').update(filePath).digest('hex').slice(0, 16)}.xlsx`"]
  await write(places)
  for (const part of crash) {
    await writeFile(main, part)
    assert.throws(() => prepareExcelEngine(root), { key: 'setup.excel', values: { file: 'sheets-main.ts' } })
  }
  await writeFile(main, crash.join('\n'))
  const read = () => Promise.all(Object.keys(places).map(name => readFile(join(dir, name), 'utf8')))
  for (const [name, text] of Object.entries(places)) for (const place of text.split('\n')) {
    for (const wrong of ['', place + '\n' + place]) {
      await write({ ...places, [name]: text.replace(place, wrong) })
      const before = await read()
      assert.throws(() => prepareExcelEngine(root), { key: 'setup.excel', values: { file: name } })
      assert.deepEqual(await read(), before)
    }
  }
  await write(places)
  prepareExcelEngine(root)
  const [commands, plans, app] = await read()
  for (const text of [commands, plans, app]) assert.match(text, /^\/\/ Changed in 2026 by the fork .*\nimport \{ [\w, ]+ \} from '\.\/dsh-review-sheets'\nfirst line\n[^]*\nlast line\n$/)
  assert.match(commands, /if \(name === 'dsh_review'\) return runReview\(.*\n +if \(!WORKBOOK_TOOLS/)
  assert.match(plans, /applyQueue\.then\(\(\) => reviewPlan\(plan, \(\) => applyChangePlanNow\(plan, ctx, options\)\)\)/)
  assert.match(app, /const endReview = installReview\(runtime, lazyWorkbookRef\)[^]*endReview\(\); endBusy\(\)/)
  // The host asks the timer of the crash copy for a copy, and gets its result.
  assert.match(app, /import \{ crashCopy, installReview \}[^]*\n +return crashCopy\(\(\) => handleSaveRef\.current\('recovery'\)\)\n +crashCopy\.tick = tick\n +return \(\) => window/)
  assert.equal(await readFile(join(dir, 'dsh-review-sheets.tsx'), 'utf8'), await readFile('scripts/dsh-review-sheets.tsx', 'utf8'))
  prepareExcelEngine(root)
  assert.deepEqual(await read(), [commands, plans, app])
})

test('The PowerPoint part is connected at one place in each of two files, or nothing changes', async t => {
  const root = await temp(t)
  const dir = join(root, 'apps/slides/src/renderer')
  await mkdir(dir, { recursive: true })
  const places = {
    'host-bridge.ts': 'if (event.source !== window.parent || event.origin !== origin) return',
    'App.tsx': '{hostAi.busy && hostAi.busy.slide === current && ('
  }
  const write = files => Promise.all(Object.entries(files).map(([name, text]) => writeFile(join(dir, name), 'first line\n' + text + '\nlast line\n')))
  const read = () => Promise.all(Object.keys(places).map(name => readFile(join(dir, name), 'utf8')))
  for (const [name, place] of Object.entries(places)) {
    for (const wrong of ['', place + '\n' + place]) {
      await write({ ...places, [name]: wrong })
      const before = await read()
      assert.throws(() => prepareSlidesEngine(root), { key: 'setup.slides', values: { file: name } })
      assert.deepEqual(await read(), before)
    }
  }
  await write(places)
  prepareSlidesEngine(root)
  const [bridge, app] = await read()
  for (const text of [bridge, app]) assert.match(text, /^\/\/ Changed in 2026 by the fork .*\nimport \{ \w+ \} from '\.\/dsh-review-slides'\nfirst line\n[^]*\nlast line\n$/)
  // A message is read only after the check of its window and its origin.
  assert.match(bridge, /if \(event\.source !== window\.parent \|\| event\.origin !== origin\) return\n +if \(takeReview\(event\.data\)\) return\n/)
  assert.match(app, /<ReviewFrames [^\n]*\/>\n\s+\{hostAi\.busy && /)
  assert.equal(await readFile(join(dir, 'dsh-review-slides.tsx'), 'utf8'), await readFile('scripts/dsh-review-slides.tsx', 'utf8'))
  prepareSlidesEngine(root)
  assert.deepEqual(await read(), [bridge, app])
})
