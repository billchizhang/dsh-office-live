import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { Runtime } from '../host/runtime.js'
import { checkEngineFiles } from './engine-files.mjs'

const data = await mkdtemp(join(tmpdir(), 'dsh-office-'))
const engine = new Runtime(undefined, data)
try {
  await checkEngineFiles(engine.root)
  const profile = join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'profiles', 'desktop')
  try {
    const manifest = JSON.parse((await readFile(join(profile, 'package.json'), 'utf8')).replace(/^\uFEFF/, ''))
    if (!manifest.dsh?.profile?.bundles?.includes('@deepseek-ai/dsh-desktop-host')) throw Error('缺少桌面宿主')
    console.log('已找到 DSH 桌面配置。')
  } catch {
    console.warn('未检测到有效的 DSH 桌面配置，请在安装插件前先打开一次桌面应用。')
  }
  const state = await engine.start()
  const tools = await engine.request(state, 'tools/list', {}, state.key)
  const names = tools.tools.map(tool => tool.name)
  for (const name of ['open_documents', 'run_docx_tool', 'apply_sheet_ops', 'apply_slide_ops']) {
    if (!names.includes(name)) throw Error('编辑器缺少 ' + name)
  }
  console.log('GenOffice 已就绪，检测到 ' + names.length + ' 个编辑工具。')
} finally {
  engine.stop()
  await rm(data, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => {})
}
