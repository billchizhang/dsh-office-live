import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { Runtime } from '../host/runtime.js'
import { probe } from './probe.mjs'
import { desktopProfile } from './desktop.mjs'

const profile = join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'profiles', 'desktop')
try {
  const manifest = JSON.parse((await readFile(join(profile, 'package.json'), 'utf8')).replace(/^\uFEFF/, ''))
  const { needsHost, enabled } = desktopProfile(manifest)
  console.log('已找到 DSH 桌面配置。', enabled ? 'Office 已列入启动项。' : 'Office 尚未启用。')
  if (needsHost) console.warn('桌面宿主启动项缺失，重新安装插件时将自动补齐。')
} catch {
  console.warn('未检测到有效的 DSH 桌面配置，请在安装插件前先打开一次桌面应用。')
}
await probe(new Runtime())
