// Runs through the bundled Electron Node runtime, without a system Node installation.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, statSync, mkdirSync, copyFileSync, renameSync, mkdtempSync, realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve, basename } from 'node:path'
import { fileURLToPath } from 'node:url'
import { installDesktop } from './desktop.mjs'
import { checkEngineFiles } from './engine-files.mjs'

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
    if (!path || /[:\\]/.test(path) || path.split('/').some(s => !s || s === '..' || s === '.')) throw Error('无效清单路径')
    const source = join(folder, path)
    if (!statSync(source).isFile() || createHash('sha256').update(readFileSync(source)).digest('hex') !== hash) {
      throw Error('文件校验失败，请重新下载并完整解压。' + path)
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
    throw Error('检测到其他来源的同名插件。请先在旧源码目录中执行 npm.cmd run remove:desktop，再安装离线版。')
  }
  return previous
}

async function run() {
  const command = process.argv[2]
  if (!['install', 'uninstall', 'check'].includes(command)) throw Error('请使用安装包中的 .cmd 文件。')
  const release = json(join(root, 'release.json'))
  if (release.name !== name || !/^\d+\.\d+\.\d+$/.test(release.version) ||
      release.version !== json(join(root, 'package.json')).version) throw Error('版本清单无效。')
  const file = join(home, 'profiles', 'desktop', 'package.json')
  if (command === 'check') {
    console.log('正在校验离线包文件…')
    checkFiles(root, release.files)
    await import('./check.mjs')
    return
  }
  if (!existsSync(file)) throw Error('请先安装并启动一次 DSH 桌面端，完全退出后重试。')
  const profile = json(file)
  if (!profile.dsh?.profile?.bundles?.includes('@deepseek-ai/dsh-desktop-host')) throw Error('未检测到 DSH 桌面配置。')
  const active = activeTarget(profile)
  if (command === 'uninstall') {
    if (!active) return console.log('未检测到该插件的离线安装。')
    await installDesktop(home, true, active)
    console.log('已取消桌面插件注册。保留了工作区文件、历史记录和版本目录。')
    return
  }
  const version = 'v' + release.version
  const target = join(versions, version)
  console.log('正在校验并安装 DSH Office Live ' + version + '…')
  mkdirSync(versions, { recursive: true })
  if (existsSync(target)) {
    if (dirname(realpathSync(target)) !== realpathSync(versions)) throw Error('版本目录指向了其他位置。')
    if (!readFileSync(join(target, 'release.json')).equals(readFileSync(join(root, 'release.json')))) {
      throw Error('已存在同版本的其他安装。请先备份并移走该版本目录。')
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
  const { Runtime } = await import('../host/runtime.js')
  const { probe } = await import('./probe.mjs')
  await probe(new Runtime(join(target, 'runtime')))
  const result = await installDesktop(home, false, target, active !== target ? active : undefined)
  if (result.backup) console.log('已备份原桌面配置', result.backup)
  console.log('安装完成。请重新打开 DSH，在对话右侧栏选择 Office。')
  console.log('安装位置', target)
}

run().catch(error => {
  console.error('操作失败。' + error.message)
  process.exitCode = 1
})
