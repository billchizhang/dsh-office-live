import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFile, cp, link, mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { platform, platformOf } from '../host/platform.js'

const project = fileURLToPath(new URL('..', import.meta.url))

// The script runs in a copy of its files with an own PATH. A download stops with the text BLOCKED.
async function copy(t) {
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
      cwd: target, encoding: 'utf8', windowsHide: true, env: { ...env, PATH: bin, 'ProgramFiles(x86)': bin }
    })
    return { status, text: stdout + stderr, downloaded: (await readdir(target)).includes('.local') }
  }
  return { target, run }
}

const commands = [...new Set(platform.tools.flatMap(tool => tool.test.map(([command]) => command)))].filter(command => !/[\\/]/.test(command))

test('Setup names all missing tools in one message and downloads nothing', async t => {
  const { run } = await copy(t)
  const { status, text, downloaded } = await run([])
  assert.equal(status, 1)
  assert.equal(downloaded, false)
  assert.doesNotMatch(text, /BLOCKED|\n\s+at /)
  assert.match(text, /Nothing was downloaded\.\n.*没有下载/)
  for (const tool of platform.tools) {
    assert.ok(text.includes('- ' + tool.name), tool.name)
    for (const line of tool.help.split('\n')) assert.ok(text.includes(line), line)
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
  const reason = platformOf('darwin-x64').reason
  await writeFile(join(target, 'host/platform.js'), [
    'export * from ' + JSON.stringify(pathToFileURL(join(project, 'host/platform.js')).href),
    'import { assertSupported as check, platformOf } from ' + JSON.stringify(pathToFileURL(join(project, 'host/platform.js')).href),
    "export const platform = platformOf('darwin-x64')",
    'export const assertSupported = () => check(platform)'
  ].join('\n'))
  const { status, text, downloaded } = await run([])
  assert.equal(status, 1)
  assert.equal(downloaded, false)
  assert.equal(text.trim(), reason)
})
