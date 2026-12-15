import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { checkEngineFiles } from './engine-files.mjs'

export async function probe(engine) {
  await checkEngineFiles(engine.root)
  const data = await mkdtemp(join(tmpdir(), 'dsh-office-'))
  engine.data = data
  try {
    const state = await engine.start()
    const tools = await engine.request(state, 'tools/list', {}, state.key)
    const names = tools.tools.map(tool => tool.name)
    for (const name of ['open_documents', 'run_docx_tool', 'apply_sheet_ops', 'apply_slide_ops']) {
      if (!names.includes(name)) throw Error('编辑器缺少 ' + name)
    }
    console.log('GenOffice 已就绪，检测到 ' + names.length + ' 个编辑工具。')
  } finally {
    engine.stop()
    await rm(data, { recursive: true, force: true, maxRetries: 6, retryDelay: 300 }).catch(() => {})
  }
}
