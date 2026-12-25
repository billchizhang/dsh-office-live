// Changed in 2026 by the fork billchizhang/dsh-office-live
import { execFileSync } from 'node:child_process'
import { access, readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { assertSupported, engineFiles as requiredFiles, platform } from '../host/platform.js'
import { Fault } from '../host/texts.js'

export { requiredFiles }

export async function checkEngineFiles(root) {
  assertSupported()
  for (const file of requiredFiles) {
    try { await access(join(root, file)) }
    catch { throw new Fault('engine.file', { file }) }
  }
  const main = await readFile(join(root, 'apps/shell/out/main/index.js'), 'utf8')
  if (!main.includes('SameSite=None; Secure; Partitioned')) throw new Fault('engine.patch')
  for (const app of ['docs', 'sheets']) {
    if (!await hasReview(join(root, 'apps', app, 'out/renderer/assets'))) throw new Fault('engine.review')
  }
}

async function hasReview(folder) {
  for (const name of await readdir(folder).catch(() => [])) {
    if (name.endsWith('.js') && (await readFile(join(folder, name))).includes('dsh_review')) return true
  }
  return false
}

// The pinned source with its patches is a commit of its own. Each setup starts from it, so that no change
// of an older version stays. The options keep Git away from a repository around this folder.
const patched = 'refs/dsh/patched'
const git = (root, ...args) => execFileSync('git', ['--git-dir=.git', '--work-tree=.', ...platform.git, ...args],
  { cwd: root, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', windowsHide: true }).trim()

export function markSource(root) {
  git(root, 'add', '-A', '-f')
  const commit = git(root, '-c', 'user.name=setup', '-c', 'user.email=setup@localhost',
    'commit-tree', git(root, 'write-tree'), '-p', 'HEAD', '-m', 'Pinned source with its patches')
  git(root, 'update-ref', patched, commit)
}

// Git ignores the packages and the build, so they stay.
export function resetSource(root) {
  try { git(root, 'rev-parse', '-q', '--verify', patched) }
  catch { throw new Fault('setup.old') }
  git(root, 'reset', '-q', '--hard', patched)
  git(root, 'clean', '-fdq')
}
