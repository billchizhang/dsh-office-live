// Changed in 2026 by the fork billchizhang/dsh-office-live
import type { Editor } from '@tiptap/core'
import type { Node as PMNode, Mark } from '@tiptap/pm/model'
import { TRACK_IGNORE, revisionDateNow } from './editor/revisions'
import { isTrackedDeleted } from './ai/doc-utils'

type Run = { from: number; to: number; own: boolean }
type Segment = { runs: Run[]; marks: readonly Mark[]; text: string }
type Pending = { doc: PMNode; key: string; parts: Segment[] }
// An error leaves this page as a key. The panel has the text for each language.
const pending = new WeakMap<Editor, Pending>()
const author = 'DSH (AI)'

// Freeze live spans at selection time. A later click or focus change must
// never redirect a pending response to the new cursor position.
export function captureRewrite(editor: Editor) {
  const { doc, selection: { from, to, empty } } = editor.state
  if (empty || !editor.isEditable) return {}
  const parts: Segment[] = []
  let unsupported = false
  let privateText = false
  doc.nodesBetween(from, to, (block, pos) => {
    if (isTrackedDeleted(block)) return false
    if (!['docParagraph', 'docHeading', 'docListItem'].includes(block.type.name)) {
      unsupported = true
      return false
    }
    const part: Segment = { runs: [], marks: [], text: '' }
    block.forEach((node, offset) => {
      const start = pos + 1 + offset
      const a = Math.max(from, start)
      const b = Math.min(to, start + node.nodeSize)
      if (b <= a || node.marks.some(m => m.type.name === 'del')) return
      if (node.marks.some(m => m.type.name === 'redaction')) { privateText = true; return }
      const ins = node.marks.find(m => m.type.name === 'ins')
      if (!node.isText || (ins && ins.attrs.author !== author)) unsupported = true
      if (!part.runs.length) part.marks = node.marks.filter(m => m.type.name !== 'ins')
      part.text += node.text?.slice(a - start, b - start) ?? ''
      part.runs.push({ from: a, to: b, own: !!ins })
    })
    if (part.text.trim()) parts.push(part)
    return false
  })
  if (privateText) return { text: '', rewriteError: 'selection.hidden' }
  if (unsupported) return {}
  if (!parts.length) return { text: '', rewriteError: 'selection.empty' }
  const lines = parts.map(p => p.text)
  const text = lines.join('\n')
  if (text.length > 4000 || parts.length > 40) return { text: text.slice(0, 4000), rewriteError: 'selection.large' }
  const key = crypto.randomUUID()
  pending.set(editor, { doc, key, parts })
  return { text, rewrite: { key, lines } }
}

export function applyRewrite(editor: Editor, data: {key?: unknown; lines?: unknown}) {
  const item = pending.get(editor)
  if (!item || data.key !== item.key) return 'selection.changed'
  pending.delete(editor)
  if (!editor.isEditable || !item.doc.eq(editor.state.doc)) return 'selection.changed'
  const lines = data.lines
  if (!Array.isArray(lines) || lines.length !== item.parts.length ||
      lines.some(v => typeof v !== 'string' || !v.trim() || /[\r\n]/.test(v))) return 'selection.invalid'

  const tr = editor.state.tr.setMeta(TRACK_IGNORE, true)
  const attr = { author, date: revisionDateNow() }
  const { ins, del } = editor.schema.marks
  for (let i = item.parts.length - 1; i >= 0; --i) {
    const part = item.parts[i]
    if (part.text === lines[i]) continue
    const end = part.runs[part.runs.length - 1].to
    const value = editor.schema.text(lines[i], ins.create(attr).addToSet(part.marks))
    tr.insert(end, value)
    for (const run of part.runs.slice().reverse()) {
      // Update our own pending insertion in place. Previously deleted runs
      // and other authors' revisions are never accepted or rejected here.
      if (run.own) tr.delete(run.from, run.to)
      else tr.addMark(run.from, run.to, del.create(attr))
    }
  }
  if (tr.docChanged) editor.view.dispatch(tr)
  return ''
}
