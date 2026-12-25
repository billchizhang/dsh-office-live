// Changed in 2026 by the fork billchizhang/dsh-office-live
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { Fault } from '../host/texts.js'

// A desktop renderer is served at dsh-app://app. The editor cookie belongs
// to its top-level site only. Keep the normal policy for other embeddings.
export function prepareDesktopEngine(root) {
  const file = join(root, 'apps/shell/src/web/static.ts')
  const source = readFileSync(file, 'utf8')
  const original = '  return `${tokenCookieName(port)}=${token}; Path=/; HttpOnly; SameSite=Strict`'
  const replacement = [
    "  const desktop = url.searchParams.get('host') === 'dsh-app://app'",
    "  const policy = desktop ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Strict'",
    '  return `${tokenCookieName(port)}=${token}; Path=/; HttpOnly; ${policy}`'
  ].join('\n')
  if (source.includes(replacement)) return
  if (!source.includes(original)) throw new Fault('setup.desktop')
  writeFileSync(file, source.replace(original, replacement))
}

export function prepareWordEngine(root) {
  const dir = join(root, 'apps/docs/src/renderer')
  const file = join(dir, 'host-bridge.ts')
  const source = readFileSync(file, 'utf8')
  const anchor = 'selection: selectionForHost(editor),'
  const listener = "if (data.type === 'genoffice:reveal-block')"
  const bridge = `if (data.type === 'dsh:polish') {
      const { key, lines } = event.data
      let error = ''
      try { error = applyRewrite(editor, { key, lines }) }
      catch { error = 'selection.failed' }
      win.parent.postMessage({ type: 'dsh:polished', key, error }, origin)
      return
    }
    `
  const adapted = "selection: { ...selectionForHost(editor), ...captureRewrite(editor) },"
  const invalid = () => { throw new Fault('setup.word') }
  let next = source
  if (!source.includes("from './dsh-selection'")) {
    if (!source.includes(anchor) || !source.includes(listener)) invalid()
    next = "import { captureRewrite, applyRewrite } from './dsh-selection'\n" +
      source.replace(anchor, adapted).replace(listener, bridge + listener)
  }
  // A source that was prepared before has a sentence here in place of the key.
  next = next.replace(/(applyRewrite\(editor, \{ key, lines \}\) \}\s+catch \{ error = )'[^'\n]*'/, "$1'selection.failed'")
  const apply = "if (data.type === 'dsh:polish')"
  if (!next.includes(adapted) || !next.includes(apply) || !next.includes('event.source !== win.parent') ||
      !next.includes('event.origin !== origin') || !next.includes('dsh:polished') || !next.includes("error = 'selection.failed'")) invalid()
  // Only return the live, filtered text. No cursor tracking or document
  // contents leave the frame until the user chooses a toolbar action.
  const query = `if (data.type === 'dsh:selection-request') {
      const { requestId } = event.data
      if (typeof requestId !== 'string') return
      const scope = getSelectionScope(editor)
      const selection = scope.isRange ? {
        startBlockIndex: scope.startIndex, endBlockIndex: scope.endIndex,
        isRange: true, ...captureRewrite(editor),
      } : { isRange: false }
      win.parent.postMessage({ type: 'dsh:selection-result', requestId, selection }, origin)
      return
    }
    `
  if (!next.includes('dsh:selection-request')) next = next.replace(apply, query + apply)
  if (!next.includes('dsh:selection-result')) invalid()
  copyFileSync(new URL('./dsh-selection.ts', import.meta.url), join(dir, 'dsh-selection.ts'))
  if (next !== source) writeFileSync(file, next)
}

// Tracked deletions and moves of whole blocks in Word. Git changes all places of the patch, or none.
export function repairWordBlocks(root) {
  const patch = readFileSync(new URL('./word-blocks.patch', import.meta.url), 'utf8').replaceAll('\r\n', '\n')
  // The editor is in a folder of this repository. Git must not take that for the place of the files.
  const env = { ...process.env, GIT_CEILING_DIRECTORIES: dirname(root) }
  const apply = (...args) => spawnSync('git', ['-c', 'core.autocrlf=false', 'apply', '--whitespace=nowarn', ...args, '-'], { cwd: root, env, input: patch, encoding: 'utf8', windowsHide: true })
  if (apply('--reverse', '--check').status !== 0) {
    const { status, stderr, error } = apply()
    if (status !== 0) {
      throw new Fault('setup.blocks', { reason: error?.message || stderr.trim() })
    }
  }
  copyFileSync(new URL('./dsh-block-marks.ts', import.meta.url), join(root, 'packages/docx-engine/src/dsh-block-marks.ts'))
}
