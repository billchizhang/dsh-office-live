// Changed in 2026 by the fork billchizhang/dsh-office-live
// Runs word-blocks.check.ts with the source and the tools of the editor that setup built.
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { engineRoot } from '../host/runtime.js'

const root = engineRoot()
const docs = join(root, 'apps/docs'), runner = join(root, 'node_modules/vitest/vitest.mjs')
if (![join(docs, 'tests'), runner].every(existsSync)) {
  console.error('This check needs the source of the editor. Run npm run setup first.\n此项检查需要编辑器源码，请先运行 npm run setup。')
  process.exit(1)
}
const file = join(docs, 'tests/dsh-word-blocks.test.ts')
copyFileSync(new URL('./word-blocks.check.ts', import.meta.url), file)
try {
  const { status } = spawnSync(process.execPath, [runner, 'run', 'tests/dsh-word-blocks.test.ts'], { cwd: docs, stdio: 'inherit', windowsHide: true })
  process.exitCode = status ?? 1
} finally { rmSync(file, { force: true }) }
