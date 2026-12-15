import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { Runtime } from '../host/runtime.js'
import { probe } from './probe.mjs'

const profile = join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'profiles', 'desktop')
try {
  const manifest = JSON.parse((await readFile(join(profile, 'package.json'), 'utf8')).replace(/^\uFEFF/, ''))
  if (!manifest.dsh?.profile?.bundles?.includes('@deepseek-ai/dsh-desktop-host')) throw Error('缺少桌面宿主')
  console.log('已找到 DSH 桌面配置。')
} catch {
  console.warn('未检测到有效的 DSH 桌面配置，请在安装插件前先打开一次桌面应用。')
}
await probe(new Runtime())
