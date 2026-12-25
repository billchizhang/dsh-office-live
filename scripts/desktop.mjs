// Changed in 2026 by the fork billchizhang/dsh-office-live
import { existsSync } from 'node:fs'
import { readFile, writeFile, rename, unlink, symlink, readlink, realpath, lstat, mkdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomUUID } from 'node:crypto'
import { checkEngineFiles } from './engine-files.mjs'
import { engineRoot } from '../host/runtime.js'
import { linkType } from '../host/platform.js'
import { Fault, say } from '../host/texts.js'
import { explainFaults, language } from './language.mjs'

const name = 'dsh-office-live'
const source = resolve(fileURLToPath(new URL('..', import.meta.url)))
const desktopHost = '@deepseek-ai/dsh-desktop-host'
const shell = ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app']

// The desktop plugin manager can remove its private host bundle. Recognize
// that profile only by its desktop identity AND the complete base pair.
export function desktopProfile(manifest) {
  const bundles = manifest?.dsh?.profile?.bundles
  if (!Array.isArray(bundles)) throw new Fault('desktop.none')
  const needsHost = !bundles.includes(desktopHost)
  if (needsHost && (manifest.name !== 'dsh-profile-desktop' || !shell.every(id => bundles.includes(id)))) {
    throw new Fault('desktop.none')
  }
  return { bundles, needsHost, enabled: bundles.includes(name) }
}

const missing = error => { if (error.code !== 'ENOENT') throw error }

// The folder of a plugin with the same name that is not the one in `expected`, or nothing.
async function otherFolder(link, stat, dependency, expected) {
  if ((stat && !stat.isSymbolicLink()) || (dependency && !dependency.startsWith('link:'))) {
    throw new Fault('desktop.copy', { place: stat && !stat.isSymbolicLink() ? link : dependency })
  }
  const real = await realpath(expected)
  const others = []
  if (stat && await realpath(link).catch(missing) !== real) others.push(resolve(dirname(link), await readlink(link)))
  if (dependency && dependency !== 'link:' + expected.replaceAll('\\', '/')) others.push(resolve(dependency.slice(5)))
  return others.find(folder => existsSync(folder)) || others[0]
}

// Keep the running Desktop's profile, plugin order and all unrelated settings.
export async function installDesktop(home, remove = false, target = source, previous) {
  const profile = join(home, 'profiles', 'desktop')
  const file = join(profile, 'package.json')
  const link = join(profile, 'node_modules', name)
  const raw = await readFile(file, 'utf8')
  const manifest = JSON.parse(raw.replace(/^\uFEFF/, ''))
  const { bundles, needsHost, enabled } = desktopProfile(manifest)
  const entry = 'link:' + target.replaceAll('\\', '/')
  const expected = previous || target
  const dependency = manifest.dependencies?.[name]
  const stat = await lstat(link).catch(missing)
  const folder = await otherFolder(link, stat, dependency, expected)
  // The other folder removes its own connection. When it is gone, a removal from here is the only way.
  if (folder && existsSync(folder)) throw new Fault(existsSync(join(folder, 'release.json')) ? 'desktop.package' : 'desktop.same', { folder })
  if (folder && !remove) throw new Fault('desktop.gone', { folder })
  const before = stat && resolve(dirname(link), await readlink(link))
  if (!remove) {
    await checkEngineFiles(engineRoot(target))
    if (stat && dependency === entry && enabled && !needsHost) return { changed: false, profile }
    // Same insertion point as DSH Desktop's startup profile repair.
    if (needsHost) bundles.splice(bundles.findLastIndex(id => shell.includes(id)) + 1, 0, desktopHost)
    manifest.dependencies ??= {}
    manifest.dependencies[name] = entry
    if (!bundles.includes(name)) bundles.push(name)
  } else {
    if (!dependency && !bundles.includes(name) && !stat) return { changed: false, profile }
    if (dependency) delete manifest.dependencies[name]
    manifest.dsh.profile.bundles = bundles.filter(item => item !== name)
  }
  const backup = file + '.bak-office-' + Date.now() + '-' + randomUUID().slice(0, 8)
  const temp = file + '.' + randomUUID() + '.tmp'
  let linked = false
  let detached = false
  try {
    await writeFile(backup, raw, { flag: 'wx' })
    await writeFile(temp, JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' })
    if (await readFile(file, 'utf8') !== raw) throw new Fault('desktop.updated')
    if (stat && (remove || previous)) {
      await unlink(link)
      detached = true
    }
    if (!remove && (!stat || previous)) {
      await mkdir(dirname(link), { recursive: true })
      await symlink(target, link, linkType)
      linked = true
    }
    await rename(temp, file)
  } catch (error) {
    if (linked) await unlink(link)
    if (detached) await symlink(before, link, linkType)
    throw error
  } finally {
    await unlink(temp).catch(() => {})
  }
  return { changed: true, profile, backup }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  explainFaults()
  const remove = process.argv.includes('--remove')
  const result = await installDesktop(process.env.DSH_HOME || join(homedir(), '.dsh'), remove)
  console.log(say(language, remove ? 'desktop.removed' : 'desktop.installed'))
  if (result.backup) console.log(say(language, 'desktop.backup', { file: result.backup }))
  if (result.changed) console.log(say(language, 'desktop.restart'))
}
