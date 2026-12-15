import { access, readFile } from 'node:fs/promises'
import { join } from 'node:path'

export const requiredFiles = [
  'node_modules/electron/dist/electron.exe',
  'apps/shell/out/main/index.js',
  'apps/shell/web-preloads/client.js',
  'apps/sheets/native/xlsx-engine/target/release/xlsx-sidecar.exe',
  'apps/sheets/native/win-clipboard-helper/target/release/win-clipboard-helper.exe',
  ...['docs', 'sheets', 'slides'].flatMap(app => [
    'apps/' + app + '/out/renderer/index.html',
    'apps/shell/web-preloads/preload-' + app + '.js'
  ])
]

export async function checkEngineFiles(root) {
  for (const file of requiredFiles) {
    try { await access(join(root, file)) }
    catch { throw Error('缺少运行文件 ' + file + '。请检查 DSH_OFFICE_RUNTIME 或运行 npm run setup。') }
  }
  const main = await readFile(join(root, 'apps/shell/out/main/index.js'), 'utf8')
  if (!main.includes('SameSite=None; Secure; Partitioned')) throw Error('当前编辑器缺少桌面补丁，请运行 npm run setup。')
}
