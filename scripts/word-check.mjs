// Changed in 2026 by the fork billchizhang/dsh-office-live
// Runs word-blocks.check.ts with the source and the tools of the editor that setup built.
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { engineRoot } from '../host/runtime.js'
import { Fault } from '../host/texts.js'
import { explainFaults } from './language.mjs'

explainFaults()

const root = engineRoot()
const docs = join(root, 'apps/docs'), runner = join(root, 'node_modules/vitest/vitest.mjs')
if (![join(docs, 'tests'), runner].every(existsSync)) throw new Fault('check.source')
const file = join(docs, 'tests/dsh-word-blocks.test.ts')
copyFileSync(new URL('./word-blocks.check.ts', import.meta.url), file)
try {
  const { status } = spawnSync(process.execPath, [runner, 'run', 'tests/dsh-word-blocks.test.ts'], { cwd: docs, stdio: 'inherit', windowsHide: true })
  process.exitCode = status ?? 1
} finally { rmSync(file, { force: true }) }
