// Changed in 2026 by the fork billchizhang/dsh-office-live
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, writeFile, rm, realpath } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { checkEngineFiles, requiredFiles } from '../scripts/engine-files.mjs'
import { installDesktop } from '../scripts/desktop.mjs'
import { prepareDesktopEngine, prepareWordEngine } from '../scripts/desktop-engine.mjs'
import { engineRoot } from '../host/runtime.js'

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
    for (const part of requiredFiles) {
      await mkdir(dirname(join(home, part)), { recursive: true })
      await writeFile(join(home, part), '')
    }
    await assert.rejects(checkEngineFiles(home), { key: 'engine.patch' })
    await writeFile(join(home, 'apps/shell/out/main/index.js'), 'SameSite=None; Secure; Partitioned')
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
  for (const part of requiredFiles) {
    const file = join(target, 'runtime', part)
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, part.endsWith('main/index.js') ? 'SameSite=None; Secure; Partitioned' : '')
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
    for (const part of requiredFiles) {
      const out = join(dir, 'runtime', part)
      await mkdir(dirname(out), { recursive: true })
      await writeFile(out, part.endsWith('main/index.js') ? 'SameSite=None; Secure; Partitioned' : '')
    }
  }
  await installDesktop(home, false, old)
  await assert.rejects(installDesktop(home, false, next), { key: 'desktop.same' })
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
