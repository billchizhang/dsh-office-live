// Changed in 2026 by the fork billchizhang/dsh-office-live
// Runs through the bundled Electron Node runtime, without a system Node installation.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, statSync, mkdirSync, copyFileSync, renameSync, mkdtempSync, realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve, basename } from 'node:path'
import { fileURLToPath } from 'node:url'
import { desktopProfile, installDesktop } from './desktop.mjs'
import { checkEngineFiles } from './engine-files.mjs'
import { Fault, say } from '../host/texts.js'
import { failed, language } from './language.mjs'

// The installer hashes and copies default_app.asar as a single opaque file.
// Electron's virtual directory view is only needed in the launched editor.
if (process.versions.electron) process.noAsar = true

const root = resolve(fileURLToPath(new URL('..', import.meta.url)))
const home = process.env.DSH_HOME || join(homedir(), '.dsh')
const name = 'dsh-office-live'
const json = file => JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
const versions = join(process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local'), 'DSH-Office-Live', 'versions')

function checkFiles(folder, files, destination) {
  for (const [path, hash] of Object.entries(files)) {
    if (!path || /[:\\]/.test(path) || path.split('/').some(s => !s || s === '..' || s === '.')) throw new Fault('offline.path')
    const source = join(folder, path)
    if (!statSync(source).isFile() || createHash('sha256').update(readFileSync(source)).digest('hex') !== hash) {
      throw new Fault('offline.file', { file: path })
    }
    if (destination) {
      const out = join(destination, path)
      mkdirSync(dirname(out), { recursive: true })
      copyFileSync(source, out)
    }
  }
}

function activeTarget(manifest) {
  const dependency = manifest.dependencies?.[name]
  if (!dependency) return
  const previous = dependency.startsWith('link:') ? resolve(dependency.slice(5)) : ''
  if (!previous || dirname(previous) !== resolve(versions) || !/^v\d+\.\d+\.\d+$/.test(basename(previous)) ||
      !existsSync(join(previous, 'release.json')) || json(join(previous, 'package.json')).name !== name) {
    throw new Fault('offline.foreign')
  }
  return previous
}

async function run() {
  const command = process.argv[2]
  if (!['install', 'uninstall', 'check'].includes(command)) throw new Fault('offline.command')
  const release = json(join(root, 'release.json'))
  if (release.name !== name || !/^\d+\.\d+\.\d+$/.test(release.version) ||
      release.version !== json(join(root, 'package.json')).version) throw new Fault('offline.list')
  const file = join(home, 'profiles', 'desktop', 'package.json')
  if (command === 'check') {
    console.log(say(language, 'offline.checking'))
    checkFiles(root, release.files)
    await import('./check.mjs')
    return
  }
  if (!existsSync(file)) throw new Fault('offline.first')
  const profile = json(file)
  desktopProfile(profile)
  const active = activeTarget(profile)
  if (command === 'uninstall') {
    if (!active) return console.log(say(language, 'offline.none'))
    await installDesktop(home, true, active)
    console.log(say(language, 'offline.removed'))
    return
  }
  const version = 'v' + release.version
  const target = join(versions, version)
  console.log(say(language, 'offline.installing', { version }))
  mkdirSync(versions, { recursive: true })
  if (existsSync(target)) {
    if (dirname(realpathSync(target)) !== realpathSync(versions)) throw new Fault('offline.folder')
    if (!readFileSync(join(target, 'release.json')).equals(readFileSync(join(root, 'release.json')))) {
      throw new Fault('offline.same')
    }
    checkFiles(target, release.files)
  } else {
    const temp = mkdtempSync(join(versions, '.install-'))
    checkFiles(root, release.files, temp)
    copyFileSync(join(root, 'release.json'), join(temp, 'release.json'))
    await checkEngineFiles(join(temp, 'runtime'))
    renameSync(temp, target)
  }
  // Verify the real installed path before switching the DSH profile.
  await import(new URL('../host/index.js', import.meta.url))
  const { Runtime } = await import('../host/runtime.js')
  const { probe } = await import('./probe.mjs')
  await probe(new Runtime(join(target, 'runtime')))
  const result = await installDesktop(home, false, target, active !== target ? active : undefined)
  if (result.backup) console.log(say(language, 'offline.backup', { file: result.backup }))
  console.log(say(language, 'offline.done'))
  console.log(say(language, 'offline.place', { folder: target }))
}

run().catch(error => {
  console.error(failed(error))
  process.exitCode = 1
})
