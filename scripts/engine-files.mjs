// Changed in 2026 by the fork billchizhang/dsh-office-live
import { access, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { assertSupported, engineFiles as requiredFiles } from '../host/platform.js'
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
}
