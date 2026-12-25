// Changed in 2026 by the fork billchizhang/dsh-office-live
import { access, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { assertSupported, engineFiles as requiredFiles } from '../host/platform.js'

export { requiredFiles }

export async function checkEngineFiles(root) {
  assertSupported()
  for (const file of requiredFiles) {
    try { await access(join(root, file)) }
    catch { throw Error('缺少运行文件 ' + file + '。请检查 DSH_OFFICE_RUNTIME 或运行 npm run setup。') }
  }
  const main = await readFile(join(root, 'apps/shell/out/main/index.js'), 'utf8')
  if (!main.includes('SameSite=None; Secure; Partitioned')) throw Error('当前编辑器缺少桌面补丁，请运行 npm run setup。')
}
