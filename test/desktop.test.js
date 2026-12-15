import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, writeFile, rm, realpath } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { checkEngineFiles, requiredFiles } from '../scripts/engine-files.mjs'
import { installDesktop } from '../scripts/desktop.mjs'
import { prepareDesktopEngine } from '../scripts/desktop-engine.mjs'

async function temp(t) {
  const root = await mkdtemp(join(tmpdir(), 'office-desktop-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  return root
}

test('桌面配置可重复安装和卸载，保留原有插件和设置', async t => {
  const home = await temp(t)
  const folder = join(home, 'profiles/desktop')
  const path = join(folder, 'package.json')
  const original = { dependencies: { example: '1' }, dsh: { profile: { bundles: ['@deepseek-ai/dsh-desktop-host', 'example'] } } }
  await mkdir(folder, { recursive: true })
  await writeFile(path, JSON.stringify(original))
  const previous = process.env.DSH_OFFICE_RUNTIME
  process.env.DSH_OFFICE_RUNTIME = home
  try {
    await assert.rejects(installDesktop(home), /缺少运行文件/)
    assert.equal(await readFile(path, 'utf8'), JSON.stringify(original))
    for (const part of requiredFiles) {
      await mkdir(dirname(join(home, part)), { recursive: true })
      await writeFile(join(home, part), '')
    }
    await assert.rejects(checkEngineFiles(home), /缺少桌面补丁/)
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

test('仅为桌面应用来源使用分区 Cookie，重复构建不会重复修改', async t => {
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
