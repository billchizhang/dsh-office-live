// Changed in 2026 by the fork billchizhang/dsh-office-live
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Fault, say } from '../host/texts.js'
import { checkEngineFiles } from './engine-files.mjs'
import { language } from './language.mjs'

export async function probe(engine) {
  await checkEngineFiles(engine.root)
  const data = await mkdtemp(join(tmpdir(), 'dsh-office-'))
  engine.data = data
  try {
    const state = await engine.start()
    const tools = await engine.request(state, 'tools/list', {}, state.key)
    const names = tools.tools.map(tool => tool.name)
    for (const name of ['open_documents', 'run_docx_tool', 'apply_sheet_ops', 'apply_slide_ops']) {
      if (!names.includes(name)) throw new Fault('engine.tool', { name })
    }
    console.log(say(language, 'engine.ready', { count: names.length }))
  } finally {
    engine.stop()
    await rm(data, { recursive: true, force: true, maxRetries: 6, retryDelay: 300 }).catch(() => {})
  }
}
