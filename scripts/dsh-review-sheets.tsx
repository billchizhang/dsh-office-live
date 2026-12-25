// Changed in 2026 by the fork billchizhang/dsh-office-live
// The review of agent changes in Excel. Setup builds this file into the editor (desktop-engine.mjs).
// The actions and messages are in specs/004-word-excel-review/contracts/editor-review.md.
import { useState } from 'react'
import { CellValueType, CommandType, LifecycleService, LifecycleStages, RedoCommand, UndoCommand, type ICellData, type IRange, type IScale } from '@univerjs/core'
import {
  IRenderManagerService, SheetExtension, SpreadsheetExtensionRegistry,
  type IDrawInfo, type SpreadsheetSkeleton, type UniverRenderingContext,
} from '@univerjs/engine-render'
import { TriggerCalculationController } from '@univerjs/sheets-formula'
import { SheetSkeletonManagerService } from '@univerjs/sheets-ui'
import { hostAiOrigin } from '@genoffice/ui'
import { columnLabel, formatAddress, parseAddress } from '@genoffice/xlsx-gateway/domain/cell-address'
import { offsetFormulaRefs, shiftFormulaRefs, shiftIndex, shiftSpecForOp } from '@genoffice/xlsx-gateway/domain/formula-shift'
import type { StructuralOperation } from '@genoffice/xlsx-gateway/domain/workbook-dsl'
import type { ApplyOutcome, ChangePlan } from '@genoffice/xlsx-gateway/domain/workbook.types'
import { qualifierMatches } from '@genoffice/xlsx-gateway/gateway/xlsx-structure'
import {
  MOVE_RANGE_MUTATION, MOVE_ROWS_MUTATION, REORDER_RANGE_MUTATION, ROW_COLUMN_MUTATIONS,
  SET_RANGE_VALUES_MUTATION, SHEET_LIFECYCLE_MUTATIONS,
} from './app-constants'
import { isManualCalculation } from './calc-options'
import { swapPosition, toSwapSpans } from './edit-journal'
import { parseFormulaReferences } from './formula-closure'
import { hasDirtyData } from './formula-stream-hold'
import type { OpExecutorContext } from './op-executor'
import { journalSuppression, lazySheetScreenExtent, type UniverRuntime, type UniverWorksheet } from './univer-state'
import { ensureLazyRangeLoaded, loadVisibleRange, readCopySourceDirect } from './univer-sync'

type Workbook = OpExecutorContext['lazyWorkbookRef']
type Style = Record<string, unknown> | null
type Cell = Pick<ICellData, 'v' | 't' | 'f'> & { s: Style }
/** `value` is there when the text shows the value in another way */
interface Side { text: string; formula?: string; value?: string }
interface Place { sheetId: string; row: number; column: number; gone?: boolean }
interface Area { sheetId: string; startRow: number; endRow: number; startColumn: number; endColumn: number }
/** a cell that the agent changed: `old` and `data` are from before, `now` is what the agent wrote */
interface Mark extends Place { id: string; old: Side; now: Side; data: Cell | null; batch: boolean; gone: boolean; edited: boolean }
/** a cell of the call that runs now */
interface Noted extends Place { old?: Side; data?: Cell }
/** what one command did to the marks. `again`: it is an undo or a redo */
interface Effect { moved: boolean; again: boolean; unsure: Set<Mark>; touched: Set<Mark> }
/** a change of rows, columns, or places. `to` and `formula` give null when the result cannot be known */
interface Move { key: string; to(place: Place): Place | null; formula(text: string, from: Place, to: Place): string | null }

const BOX = { key: 'dsh-review-box', width: 268, height: 30, gap: 6 }
const WAIT = 10_000

let runtime: UniverRuntime | null = null
let lazy: Workbook = { current: null }
let marks: Mark[] = []
/** discarded changes: the undo list still has them, so a redo would bring them back */
let discarded: Mark[] = []
let call: { cells: Noted[]; kinds: Set<string>; touched: Set<Mark>; rough: boolean } | null = null
/** the marks before each change of rows, columns, or places, so that an undo gives them back */
let steps: { key: string; marks: Map<string, Mark> }[] = []
/** a write of the review itself */
let own = false
let texts = { was: 'Was', empty: 'empty', keep: 'Keep', discard: 'Discard' }
let box: { id: string; side: string; dispose(): void } | null = null
/** the change whose button was pressed and that has no answer yet */
let waiting = ''
/** Grows with each edit. It starts with the time, so that a page that loads again never gives a number from before. */
let edits = Date.now()
/** the edits that are no commands of the grid, as text */
let others = ''

const service = () => runtime!.univer.__getInjector()
const workbook = () => runtime?.univerAPI.getActiveWorkbook() ?? null
const sheetOf = (id: string) => workbook()?.getSheetBySheetId(id) ?? null
const nameOf = (id: string) => sheetOf(id)?.getSheetName() ?? ''
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
/** The value for a comparison. The editor shows the text "00123" as 123 until the next save, so both are the same. */
const plain = ({ text, value = text }: Side) => (value.trim() && Number.isFinite(Number(value)) ? Number(value) : value)
/** The same content. A result follows from its formula, and a format is not content. */
const equal = (a: Side, b: Side) => (a.formula || b.formula ? a.formula === b.formula : plain(a) === plain(b))
const inside = (p: Place, a: Area) => p.sheetId === a.sheetId && p.row >= a.startRow && p.row <= a.endRow && p.column >= a.startColumn && p.column <= a.endColumn
const keyOf = (p: Place) => `${p.sheetId}!${p.row}:${p.column}`
const place = (p: Place) => ({ sheet: nameOf(p.sheetId), cell: formatAddress(p.row, p.column) })
const isOpen = (m: Mark) => !m.gone && !m.edited
const pause = () => new Promise((resolve) => setTimeout(resolve, 25))
const tell = (data: Record<string, unknown>) => { const to = hostAiOrigin(); if (to) window.parent.postMessage(data, to) }

/** A new page answers before it has the workbook. Until then a review would find no sheet. */
async function opened(): Promise<void> {
  for (const end = Date.now() + 3 * WAIT; !lazy.current || workbook()?.getId() !== `file-${lazy.current.file.sha256}`; await pause()) {
    if (Date.now() > end) throw new Error('the editor could not open the workbook')
  }
}

/** A new page answers before its grid is drawn. Until then it cannot scroll or carry the box. */
const drawn = () => service().get(LifecycleService).onStage(LifecycleStages.Rendered)

/**
 * Resolves when no calculation waits or runs, with false when the time is over. After each load the editor holds the
 * calculation for about a second (formula-stream-hold.ts), and a save loads the workbook again. The promise of the
 * engine gives up earlier, so its own work list is asked.
 */
async function calculated(): Promise<boolean> {
  if (!runtime || isManualCalculation(runtime)) return true
  const work = service().get(TriggerCalculationController) as unknown as {
    _waitingCommandQueue: unknown[]; _executionInProgressParams: unknown; _executingDirtyData: Record<string, unknown>
  }
  // These names are private. Without this check, a new version of Univer without them could look like an engine at rest.
  for (const name of ['_waitingCommandQueue', '_executionInProgressParams', '_executingDirtyData']) {
    if (!(name in work)) throw new Error(`the formula engine has no ${name}, so the review cannot wait for it`)
  }
  const busy = () => work._waitingCommandQueue.length > 0 || work._executionInProgressParams != null || hasDirtyData(work._executingDirtyData)
  for (const end = Date.now() + WAIT; busy(); ) {
    if (Date.now() > end) return false
    await pause()
  }
  return true
}

/** Text whose parts have a format of their own. The editor cannot write it back exactly. */
function isRich(document: any, style: Style): boolean {
  const body = document?.body, none = (x: any) => x == null || x === 0 || x.s === 0
  const differs = (run: any) => Object.entries(run.ts ?? {}).some(([key, x]) => !(none(x) && none(style?.[key])) && !same(x, style?.[key]))
  return Boolean(body && (body.customRanges?.length || body.customBlocks?.length || body.textRuns?.some(differs)))
}

function read(sheet: UniverWorksheet, { row, column }: Place): { cell: Cell; side: Side; rich: boolean } {
  const raw = sheet.getSheet().getCellMatrix().getValue(row, column) as ICellData | null | undefined
  const range = sheet.getRange(row, column), formula = range.getFormula() || undefined
  const style = raw?.s == null ? null : ((workbook()!.getWorkbook().getStyles().getStyleByCell(raw) ?? null) as Style)
  // Text with line breaks can have a document only for the display. Its text is the value.
  const lines = raw?.p?.body ? String(raw.v ?? raw.p.body.dataStream.replace(/\r\n$/, '').replace(/\r/g, '\n')) : null
  const cell = JSON.parse(JSON.stringify({ v: lines ?? raw?.v ?? null, t: lines === null ? (raw?.t ?? null) : CellValueType.STRING, f: formula ?? null, s: style })) as Cell
  const text = lines ?? String(range.getDisplayValue() ?? ''), value = String(cell.v ?? '')
  const side: Side = formula ? { text, formula } : { text, ...(value !== text && cell.t !== CellValueType.BOOLEAN && { value }) }
  return { cell, side, rich: isRich(raw?.p, style) }
}

/** what a decision puts back: a result is not a part of it */
const content = (c: Cell) => (c.f ? { f: c.f, s: c.s } : { v: c.v, t: c.t, s: c.s })

/**
 * The present content of these places. The grid has only a part of a large workbook, so each part is loaded before it is
 * read. `hidden` is a formula that only the file has: the grid shows the stored result of an array formula, of a function
 * that the editor does not know, and of all formulas of a large workbook. It is null when the file cannot be asked.
 */
async function contents<T extends Place>(places: T[], ask: (place: T) => boolean = () => false) {
  const out = new Map<T, ReturnType<typeof read> & { hidden?: string | null }>(), state = lazy.current
  const list = places.filter((p) => !p.gone && sheetOf(p.sheetId)).sort((a, b) => a.sheetId.localeCompare(b.sheetId) || a.row - b.row || a.column - b.column)
  while (list.length) {
    const group = [list.shift()!], { sheetId, row, column } = group[0]!, sheet = sheetOf(sheetId)!
    // The file has nothing behind its last cell.
    const size = (state && lazySheetScreenExtent(state, sheetId)) ?? { rows: 0, columns: 0 }
    const known = (p: Place) => p.row < size.rows && p.column < size.columns
    let area = { startRow: row, endRow: row, startColumn: column, endColumn: column }
    while (list[0]?.sheetId === sheetId && known(list[0]) === known(group[0]!)) {
      const p = list[0]
      const next = { startRow: area.startRow, endRow: p.row, startColumn: Math.min(area.startColumn, p.column), endColumn: Math.max(area.endColumn, p.column) }
      if ((next.endRow - next.startRow + 1) * (next.endColumn - next.startColumn + 1) > 1000 + 50 * group.length) break
      area = next
      group.push(list.shift()!)
    }
    const inFile = known(group[0]!)
    // A load that another one overtakes gives false. An unknown content must never look like an empty cell.
    for (const end = Date.now() + 3 * WAIT; inFile && !(await ensureLazyRangeLoaded(runtime!, lazy, sheet, area, () => {})); await pause()) {
      if (Date.now() > end) throw new Error('the editor could not read the cells of the review')
    }
    for (const p of group) out.set(p, read(sheet, p))
    const missing = group.filter((p) => !out.get(p)!.side.formula && ask(p))
    if (!inFile || !missing.length) continue
    const file = await readCopySourceDirect(lazy, sheetId, area, () => {})
    for (const p of missing) out.get(p)!.hidden = file ? (file[p.row - area.startRow]?.[p.column - area.startColumn]?.fileFormula ?? '') : null
  }
  const active = workbook()?.getActiveSheet()
  if (state && !state.flags.preloadComplete && !state.flags.preloadRunning && active) void loadVisibleRange(runtime!, lazy, active, () => {})
  return out
}

/** what the marks show now */
async function present(list: Mark[]): Promise<Map<Mark, Side>> {
  const found = await contents(list, (m) => m.now.formula !== undefined)
  return new Map([...found].map(([m, { side, hidden }]) => [m, hidden ? { ...side, formula: '=' + hidden.replace(/^=/, '') } : side]))
}

async function listed() {
  const now = await present(marks)
  return marks.map((m) => {
    const side = now.get(m)
    if (!side) return { id: m.id, gone: true }
    if (m.batch) return { id: m.id, ...place(m), batch: true }
    return { id: m.id, ...place(m), old: m.old, new: side, data: m.data, ...((m.edited || !equal(side, m.now)) && { edited: true }) }
  })
}

/** The number of edits. A chart, a picture, or the page setup changes without a command, so the list of the next save is compared. */
function counted(): number {
  const { cells: _, bulkConstantFills: __, structuralOps: ___, ...rest } = lazy.current!.editJournal
  const now = JSON.stringify(rest, (_key, x) => (x instanceof Map || x instanceof Set ? [...x] : x))
  if (now !== others) { others = now; edits += 1 }
  return edits
}

/**
 * Around each crash copy of the editor (App.tsx), which has the present workbook with all edits, and which loads nothing again.
 * `tick` is the timer of the editor with all its conditions: it gives nothing when a cell is open or a save runs. While the
 * host asks for the copies, the timer makes none, so that the file stays the one that belongs to the answer.
 */
export function crashCopy(write: () => Promise<{ ok: boolean }>): Promise<{ ok: boolean }> | undefined {
  return asked || Date.now() - copied > 3 * WAIT ? write() : undefined
}
crashCopy.tick = (() => undefined) as () => Promise<{ ok: boolean }> | undefined
let asked = false
let copied = 0

/** A crash copy and the marks that belong to it. `same`: no edit came after `last`, so the host has both. */
async function drafted(last: unknown): Promise<Record<string, unknown>> {
  for (const end = Date.now() + 1000; Date.now() < end; await pause()) {
    const now = counted()
    if (now === last) return { done: true, edits: now, same: true }
    asked = true
    const copy = crashCopy.tick()
    asked = false
    if (!copy) continue
    // The copy takes the workbook before the next event of the page. The marks fit to it when no edit comes before they are read.
    copied = Date.now()
    const changes = await listed()
    await pause()
    const fits = counted() === now
    if (!(await copy.catch(() => ({ ok: false }))).ok) return { done: false, failed: true, edits: now }
    copied = Date.now()
    if (fits) return { done: true, edits: now, changes }
  }
  return { done: false }
}

/** Around one plan of the agent: notes the old cells, then runs it. */
export async function reviewPlan(plan: ChangePlan, run: () => Promise<ApplyOutcome>): Promise<ApplyOutcome> {
  const now = call
  if (!now) return run()
  const before = { kinds: new Set(now.kinds), rough: now.rough }, start = counted()
  // The editor can refuse a plan before its first step, for example when a formula names only the deleted column. Nothing changed then.
  const refused = ({ ok, partiallyApplied }: ApplyOutcome) => !ok && !partiallyApplied && counted() === start && !!Object.assign(now, before)
  for (const { op } of plan.structuralChanges) now.kinds.add(op.op)
  if (plan.formatChanges.length) now.kinds.add('format')
  if (plan.sheetRenames.length) now.kinds.add('sheet')
  const known = new Set(now.cells.map(keyOf))
  const cells: Noted[] = plan.cellChanges.map(({ sheetId, address }) => ({ sheetId, ...parseAddress(address) })).filter((c) => !known.has(keyOf(c)) && known.add(keyOf(c)))
  if (plan.structuralChanges.length) {
    // The editor changes rows and columns first, and the addresses of the cells are the ones after it. The call is a batch,
    // so no old content is needed.
    now.rough = true
    const result = await run()
    if (!refused(result)) now.cells.push(...cells)
    return result
  }
  for (const [c, { cell, side, rich, hidden }] of await contents(cells, () => true)) {
    c.old = side
    c.data = cell
    if (rich) now.kinds.add('rich')
    if (hidden) now.kinds.add('formula')
    if (hidden === null) now.kinds.add('other')
  }
  const result = await run()
  if (!refused(result)) now.cells.push(...cells)
  return result
}

/** The changes of the call that ends. Earlier marks that it wrote over are gone: they are a part of this batch. */
async function finish(done: NonNullable<typeof call>) {
  const now = await contents(done.cells), noted = new Set(done.cells.map(keyOf))
  for (const [m, side] of await present(marks.filter((x) => !x.batch))) {
    const second = noted.has(keyOf(m))
    if ((done.rough && done.touched.has(m)) || (!second && !m.edited && !equal(side, m.now))) m.gone = true
    else if (second && !m.edited) m.now = side
  }
  if (done.rough) steps = [] // the editor gives a very large change no entry in its undo list
  return done.cells.flatMap((c) => {
    const { cell, side } = now.get(c) ?? {}
    if (!cell || !side || (c.data && same(content(cell), content(c.data)))) return []
    if (c.data && !same(cell.s, c.data.s)) done.kinds.add('format') // no operation for one cell does this today
    return [{ ...place(c), ...(c.data && { old: c.old, data: c.data }), new: side }]
  })
}

/** The marks of these changes, or null when one is gone or has another content than the user saw. A batch can only be kept:
 *  the host discards it with its copy of the file. */
async function found(changes: any[], keep: boolean): Promise<Set<Mark> | null> {
  const list = changes.map((c) => marks.filter((m) => m.id === c.id)), all = list.flat(), now = await present(all)
  const fits = (m: Mark) => { const side = now.get(m); return isOpen(m) && side !== undefined && equal(side, m.now) }
  const right = list.every((some, i) => some.length > 0 && some.every((m) => (m.batch ? keep : fits(m) && (!changes[i].new || equal(m.now, changes[i].new)))))
  return right ? new Set(all) : null
}

/** Puts the old cells back, in one step for each sheet. A call that changes a format is a batch, so a new format here is from the user, and it stays. */
function putBack(list: Iterable<Mark>): void {
  const values: Record<string, any> = {}
  for (const { sheetId, row, column, old, data } of list) {
    ;((values[sheetId] ??= {})[row] ??= {})[column] = { v: data?.v ?? null, t: data?.t ?? null, f: old.formula ?? null, si: null, p: null }
  }
  own = true
  try {
    for (const [subUnitId, cellValue] of Object.entries(values)) {
      runtime!.univerAPI.syncExecuteCommand(SET_RANGE_VALUES_MUTATION, { unitId: workbook()!.getId(), subUnitId, cellValue })
    }
  } finally { own = false }
}

export async function runReview(input: Record<string, any>): Promise<unknown> {
  waiting = ''
  const answer = async (extra: Record<string, unknown> = {}) => ({ mutated: false, calculated: await calculated(), ...extra })
  if (input.action === 'hello') return { mutated: false, review: 1 }
  await opened()
  switch (input.action) {
    case 'begin': {
      const ready = await answer({ ready: true })
      call = { cells: [], kinds: new Set(), touched: new Set(), rough: false }
      return ready
    }
    case 'cancel': call = null; return answer()
    case 'end': {
      const done = call
      if (!done) throw new Error('no review call has begun')
      const ready = await answer()
      call = null
      return { ...ready, changes: await finish(done), kinds: [...done.kinds], single: done.kinds.size === 0 }
    }
    case 'show':
      marks = (input.changes as any[]).map((c) => {
        const sheet = workbook()?.getSheetByName(c.sheet)
        return {
          id: c.id, sheetId: sheet?.getSheetId() ?? '', ...parseAddress(c.cell), old: c.old ?? { text: '' }, now: c.new ?? { text: '' },
          data: c.data ?? null, batch: c.batch === true, gone: !sheet, edited: false,
        }
      })
      paint()
      void drawn().then(() => sync(true))
      return { mutated: false, shown: marks.length }
    case 'draft': return { mutated: false, ...(await drafted(input.edits)) }
    case 'list': { const ready = await answer(); return { ...ready, changes: await listed() } }
    case 'reveal': {
      const m = marks.find((x) => x.id === input.id && !x.gone), sheet = m && sheetOf(m.sheetId)
      if (!m || !sheet) return { mutated: false, gone: true }
      await drawn()
      if (workbook()!.getActiveSheet()?.getSheetId() !== m.sheetId) workbook()!.setActiveSheet(sheet)
      sheet.getRange(m.row, m.column).activate()
      sheet.scrollToCell(...corner(m))
      sync(true) // a selection by code has no event
      return { mutated: false, ...place(m) }
    }
    case 'keep': case 'discard': {
      const ready = await answer(), list = await found(input.changes, input.action === 'keep')
      if (!list) return { ...ready, done: false, changes: await listed() }
      if (input.action === 'discard') { putBack(list); discarded.push(...list) }
      marks = marks.filter((m) => !list.has(m))
      paint()
      sync(true)
      return answer({ done: true })
    }
  }
  throw new Error(`dsh_review has no action "${String(input.action)}"`)
}

/** What a command does to places and formulas, or null when it moves nothing. */
function moveOf(id: string, p: any): Move | null {
  const line = ROW_COLUMN_MUTATIONS[id]
  if (line) {
    const rows = line.axis === 'row', axis = rows ? 'row' : 'column', start = rows ? p.range.startRow : p.range.startColumn
    const count = (rows ? p.range.endRow : p.range.endColumn) - start + 1, verb = line.kind.startsWith('insert') ? 'insert' : 'delete'
    const op = { op: `${verb}_${rows ? 'rows' : 'cols'}`, sheetId: p.subUnitId, count, ...(rows ? { row: start + 1 } : { column: columnLabel(start) }) } as StructuralOperation
    const spec = shiftSpecForOp(op)!, name = nameOf(p.subUnitId)
    return {
      key: `${axis} ${p.subUnitId} ${start} ${count}`,
      to: (m) => { const index = m.sheetId === p.subUnitId ? shiftIndex(m[axis], spec) : m[axis]; return index === null ? null : { ...m, [axis]: index } },
      formula: (text, from) => shiftFormulaRefs(text, op, from.sheetId === p.subUnitId, name).formula,
    }
  }
  const at = (sheetId: string, r: IRange): Area => ({ sheetId, startRow: r.startRow, endRow: r.endRow, startColumn: r.startColumn, endColumn: r.endColumn })
  const keyFor = (...areas: Area[]) => `${id} ${areas.map((a) => Object.values(a).join()).sort().join(' ')}`
  /** a formula that points to moved cells: only the editor knows what it is after the move */
  const unless = (...areas: Area[]) => (text: string, from: Place) => (parseFormulaReferences(text).some(({ qualifier, token: t }) => areas.some((a) =>
    (qualifier ? qualifierMatches(qualifier, nameOf(a.sheetId)) : from.sheetId === a.sheetId) &&
    (t.startRow ?? 0) <= a.endRow && (t.endRow ?? Infinity) >= a.startRow && (t.startColumn ?? 0) <= a.endColumn && (t.endColumn ?? Infinity) >= a.startColumn)) ? null : text)
  if (id === REORDER_RANGE_MUTATION) {
    const area = at(p.subUnitId, p.range), rows = new Map(Object.entries(p.order).map(([to, from]) => [from as number, Number(to)]))
    return {
      key: keyFor(area),
      to: (m) => (inside(m, area) ? { ...m, row: rows.get(m.row) ?? m.row } : m),
      formula: (text, from, to) => offsetFormulaRefs(text, to.row - from.row, 0),
    }
  }
  if (id === MOVE_ROWS_MUTATION) {
    const { startRow: index, endRow } = p.sourceRange as IRange, count = endRow - index + 1, before = p.targetRange.startRow as number
    const area = { sheetId: p.subUnitId, startRow: Math.min(index, before), endRow: Math.max(endRow, before - 1), startColumn: 0, endColumn: Infinity }
    const spans = toSwapSpans({ index, count, before })
    return { key: keyFor(area), to: (m) => (inside(m, area) ? { ...m, row: swapPosition(m.row, spans) } : m), formula: unless(area) }
  }
  if (id === MOVE_RANGE_MUTATION) {
    const from = at(p.from.subUnitId, p.fromRange), to = at(p.to.subUnitId, p.toRange)
    return {
      key: keyFor(from, to),
      to: (m) => {
        if (inside(m, from)) return { ...m, sheetId: to.sheetId, row: m.row + to.startRow - from.startRow, column: m.column + to.startColumn - from.startColumn }
        return inside(m, to) ? null : m
      },
      formula: unless(from, to),
    }
  }
  return null
}

/** The editor changes formulas in the same command, so the marks are looked at when the command is over. */
let batch: Effect | null = null
function later(p: { trigger?: string }) {
  if (batch) return batch
  const now: Effect = { moved: false, again: p.trigger === UndoCommand.id || p.trigger === RedoCommand.id, unsure: new Set(), touched: new Set() }
  batch = now
  queueMicrotask(() => {
    batch = null
    let changed = now.moved
    const back: Mark[] = []
    for (const m of new Set([...now.unsure, ...now.touched])) {
      const sheet = sheetOf(m.sheetId)
      if (m.gone || m.batch || !sheet) continue
      const { side } = read(sheet, m)
      // With the rows, the editor can write a formula in another way, for example without the name of its own sheet.
      const follows = (was: Side) => now.moved && (now.unsure.has(m) || Boolean(side.formula && was.formula) || equal(side, was))
      if (discarded.includes(m)) {
        // What was discarded stays discarded, until the user or the agent writes in the cell.
        if (now.again) { if (equal(side, m.now)) back.push(m) }
        else if (!follows(m.old)) m.gone = true
        continue
      }
      if (!call && !m.edited && follows(m.now)) m.now = side
      const edited = !equal(side, m.now)
      if (call) { if (edited || !now.moved) call.touched.add(m) }
      else if (m.edited !== edited) { m.edited = edited; changed = true }
    }
    discarded = discarded.filter((m) => !m.gone)
    if (back.length) putBack(back)
    if (!changed || !marks.length) return
    paint()
    sync(true)
    if (!call) tell({ type: 'dsh:review-changed' })
  })
  return now
}

function moveAll(move: Move, p: { trigger?: string }): void {
  const now = later(p), undo = p.trigger === UndoCommand.id, last = undo && steps.at(-1)?.key === move.key ? steps.pop() : undefined
  now.moved = true
  const known = [...marks, ...discarded].filter((m) => !m.batch)
  if (!undo) steps.push({ key: move.key, marks: new Map(known.map((m) => [m.id, { ...m }])) })
  for (const m of [...marks, ...discarded, ...(call?.cells ?? [])] as (Mark & Noted)[]) {
    const before = last?.marks.get(m.id)
    if (before) { Object.assign(m, before); continue }
    if (m.gone) continue
    const { sheetId, row, column } = m, from = { sheetId, row, column }, to = move.to(from)
    const old = m.old?.formula && to ? move.formula(m.old.formula, from, to) : undefined
    if (!to || old === null) { m.gone = true; continue }
    Object.assign(m, to)
    if (old) m.old = { ...m.old, formula: old }
    if (!m.now?.formula) continue
    const formula = move.formula(m.now.formula, from, to)
    if (formula === null && discarded.includes(m)) m.gone = true
    else if (formula === null) now.unsure.add(m)
    else m.now = { ...m.now, formula }
  }
}

function touch(p: any): void {
  const list = [...marks, ...discarded].filter((m) => m.sheetId === p.subUnitId && p.cellValue?.[m.row]?.[m.column] !== undefined)
  if (list.length) list.forEach((m) => later(p).touched.add(m))
}

class ReviewMarks extends SheetExtension {
  readonly uKey = 'DshReviewMarks'
  protected Z_INDEX = 54
  override draw(ctx: UniverRenderingContext, _scale: IScale, skeleton: SpreadsheetSkeleton, _diff?: IRange[], info?: IDrawInfo): void {
    const id = skeleton.worksheet?.getSheetId()
    if (!marks.length || ctx.__mode === 'printing' || skeleton.worksheet?.unitId !== workbook()?.getId()) return
    const views = info?.viewRanges?.length ? info.viewRanges : [skeleton.rowColumnSegment]
    const { scaleX, scaleY } = ctx.getScale(), unit = 1 / Math.max(scaleX, scaleY, 1)
    ctx.save()
    ctx.lineWidth = 1.5 * unit
    ctx.strokeStyle = '#b45309'
    for (const m of marks) {
      if (!isOpen(m) || m.sheetId !== id || !views.some((view) => inside(m, { sheetId: id, ...view }))) continue
      const cell = skeleton.getCellWithCoordByIndex(m.row, m.column, false)
      if (!cell) continue
      const { startX: x, startY: y } = cell, w = cell.endX - x, h = cell.endY - y, corner = Math.min(7, w / 2, h / 2)
      ctx.fillStyle = 'rgba(245, 158, 11, 0.18)'
      ctx.fillRect(x, y, w, h)
      ctx.strokeRect(x + unit, y + unit, w - 2 * unit, h - 2 * unit)
      ctx.fillStyle = '#b45309'
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + corner, y)
      ctx.lineTo(x, y + corner)
      ctx.closePath()
      ctx.fill()
    }
    ctx.restore()
  }
}
SpreadsheetExtensionRegistry.add(ReviewMarks)

const render = () => service().get(IRenderManagerService).getRenderById(workbook()?.getId() ?? '')

function paint(): void {
  try {
    const now = render()
    now?.mainComponent?.makeDirty(true)
    now?.scene?.makeDirty(true)
  } catch { /* the workbook is being replaced, and the new one draws itself */ }
}

function Box({ data }: { data?: { id: string; was: string } }) {
  const [pressed, press] = useState(false)
  if (!data) return null
  const all = data.was || texts.empty, was = all.length > 40 ? all.slice(0, 40) + '…' : all
  const button = (decision: 'keep' | 'discard') => (
    <button type="button" data-review={decision} disabled={pressed} style={{ height: 22, padding: '0 8px' }} onClick={() => {
      if (waiting) return
      waiting = data.id
      press(true)
      tell({ type: 'dsh:review-decide', id: data.id, decision })
    }}>{texts[decision]}</button>
  )
  return (
    <div id="dsh-review-box" onPointerDown={(event) => event.preventDefault()} style={{
      boxSizing: 'border-box', width: '100%', height: '100%', display: 'flex', alignItems: 'center', gap: 6, padding: '0 6px',
      background: '#fff', color: '#111', border: '1px solid #b45309', borderRadius: 6, font: '12px system-ui', pointerEvents: 'auto',
    }}>
      <span title={all} style={{ flex: 1, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>{texts.was} {was}</span>
      {button('keep')}{button('discard')}
    </div>
  )
}

/** where a cell is on the screen, in pixels from the corner of the grid */
function onScreen({ row, column }: Place) {
  const now = render(), main = now?.scene.getViewport('viewMain'), skeleton = main && now!.with(SheetSkeletonManagerService).getCurrentSkeleton()
  if (!now || !main || !skeleton) return null
  const { scaleX: scale } = now.scene.getAncestorScale(), frozen = skeleton.worksheet.getFreeze(), cell = skeleton.getCellWithCoordByIndex(row, column)
  // A frozen cell does not scroll. It moves only by the part above or left of the frozen area.
  const x = frozen.xSplit > 0 && column < frozen.startColumn ? skeleton.colStartX(frozen.startColumn - frozen.xSplit) : main.viewportScrollX
  const y = frozen.ySplit > 0 && row < frozen.startRow ? skeleton.rowStartY(frozen.startRow - frozen.ySplit) : main.viewportScrollY
  return { left: (cell.startX - x) * scale, top: (cell.startY - y) * scale, right: (cell.endX - x) * scale, bottom: (cell.endY - y) * scale, scale }
}

/**
 * The visible part of the grid, without its headers and scroll bars, in pixels from its corner. The editor is at least 720
 * pixels wide, so a narrow panel shows only a part of the grid.
 */
function view() {
  const now = render(), size = now?.engine.getCanvasElement().getBoundingClientRect(), skeleton = now?.with(SheetSkeletonManagerService).getCurrentSkeleton()
  if (!now || !size || !skeleton) return null
  const { scaleX: scale } = now.scene.getAncestorScale()
  return {
    skeleton, scale, left: Math.max(skeleton.rowHeaderWidthAndMarginLeft * scale, -size.left), top: Math.max(skeleton.columnHeaderHeightAndMarginTop * scale, -size.top),
    right: Math.min(size.width - 12, window.innerWidth - size.left), bottom: Math.min(size.height - 12, window.innerHeight - size.top),
  }
}

/** The cell for the corner of the grid, so that a change is visible with some rows and columns before it, and with room for its box. */
function corner({ row, column }: Place): [number, number] {
  const grid = view(), at = { row: Math.max(0, row - 3), column: Math.max(0, column - 2) }
  if (!grid) return [at.row, at.column]
  const { skeleton, scale } = grid, { xSplit, ySplit, startRow, startColumn } = skeleton.worksheet.getFreeze()
  const wide = (from: number, to: number) => (skeleton.colStartX(to) - skeleton.colStartX(from)) * scale, high = (from: number, to: number) => (skeleton.rowStartY(to) - skeleton.rowStartY(from)) * scale
  const width = grid.right - grid.left - (xSplit > 0 ? wide(startColumn - xSplit, startColumn) : 0)
  const height = grid.bottom - grid.top - (ySplit > 0 ? high(startRow - ySplit, startRow) : 0) - BOX.height - BOX.gap
  while (at.column < column && wide(at.column, column + 1) > width) at.column++
  while (at.row < row && high(at.row, row + 1) > height) at.row++
  return [at.row, at.column]
}

/**
 * The place of the box: the first side with room that covers no marked cell, or null when the cell is out of view. The box
 * is always completely in the visible grid, so it can become narrower, and in a large cell it can cover a part of the cell.
 * x and y are pixels from the corner of the cell.
 */
function sideFor(m: Mark): { x: number; y: number; width: number; scale: number } | null {
  const cell = onScreen(m), grid = view()
  if (!cell || !grid || cell.right <= grid.left || cell.bottom <= grid.top || cell.left >= grid.right || cell.top >= grid.bottom) return null
  const { height, gap } = BOX, width = Math.min(BOX.width, grid.right - grid.left), near = marks.filter((o) => isOpen(o) && o.sheetId === m.sheetId && Math.abs(o.row - m.row) < 30 && Math.abs(o.column - m.column) < 30).flatMap((o) => onScreen(o) ?? [])
  const x = Math.max(grid.left, Math.min(cell.left, grid.right - width)), y = Math.max(grid.top, Math.min(cell.top, grid.bottom - height))
  const fits = [
    { left: cell.right + gap, top: y }, { left: cell.left - width - gap, top: y }, { left: x, top: cell.bottom + gap }, { left: x, top: cell.top - height - gap },
  ].filter((s) => s.left >= grid.left && s.left + width <= grid.right && s.top >= grid.top && s.top + height <= grid.bottom)
  const free = fits.find((s) => !near.some((o) => o.left < s.left + width && o.right > s.left && o.top < s.top + height && o.bottom > s.top))
  const { left, top } = free ?? fits[0] ?? { left: x, top: Math.max(grid.top, Math.min(cell.bottom + gap, grid.bottom - height)) }
  return { x: left - cell.left, y: top - cell.top, width, scale: cell.scale }
}

/** The panel can become narrower or lower while the box is there. Each new page of the workbook has a canvas of its own. */
const sized = new ResizeObserver(() => sync())
let watched: Element | undefined

function hide(): void { box?.dispose(); box = null }

/** Shows, moves, or removes the box, by the selection and the view. */
function sync(force = false): void {
  const sheet = workbook()?.getActiveSheet(), range = sheet?.getSelection()?.getActiveRange()
  const single = sheet && range && range.getWidth() === 1 && range.getHeight() === 1
  const m = single ? marks.find((x) => isOpen(x) && x.sheetId === sheet.getSheetId() && x.row === range.getRow() && x.column === range.getColumn()) : undefined
  const canvas = m && render()?.engine.getCanvasElement()
  if (canvas && canvas !== watched) {
    sized.disconnect()
    sized.observe(watched = canvas)
  }
  const side = m && sideFor(m)
  if (!sheet || !m || !side) return hide()
  const at = Object.values(side).map((x) => x.toFixed(2)).join(), first = box?.id !== m.id
  if (!force && !first && box!.side === at) return
  hide()
  if (!m.batch) {
    // The editor scales the box with the grid, so its size is divided by the scale.
    const made = sheet.addFloatDomToRange(sheet.getRange(m.row, m.column),
      { componentKey: BOX.key, allowTransform: false, eventPassThrough: false, data: { id: m.id, was: m.old.formula ?? m.old.text } } as never,
      { width: side.width / side.scale, height: BOX.height / side.scale, marginX: side.x / side.scale, marginY: side.y / side.scale }, BOX.key)
    if (made) box = { id: m.id, side: at, dispose: () => made.dispose() }
  }
  if (first) tell({ type: 'dsh:review-focus', id: m.id })
}

// The events of the grid for these come only some seconds after it opens. The operations always come.
const VIEW = new Set(['sheet.operation.set-selections', 'sheet.operation.set-worksheet-active', 'sheet.operation.set-scroll', 'sheet.operation.set-zoom-ratio'])

/**
 * A write, a save, or a selection by code gives the focus to the input of the grid, also while the user writes a message or is in
 * the list of the panel. There the next key is a text or a decision, and in the grid it would write over the cell. So this page
 * takes the focus only when it has it already, or when the user clicks or types in it.
 */
function keepFocus(): () => void {
  const { focus } = HTMLElement.prototype
  HTMLElement.prototype.focus = function (options) {
    if (document.hasFocus() || window.event instanceof UIEvent) focus.call(this, options)
  }
  return () => { HTMLElement.prototype.focus = focus }
}

/** Starts with the grid (App.tsx). The answer ends it. */
export function installReview(rt: UniverRuntime, workbookRef: Workbook): () => void {
  runtime = rt
  lazy = workbookRef
  const api = rt.univerAPI, component = api.registerComponent(BOX.key, Box as never)
  const offs = [
    api.addEvent(api.Event.SheetEditStarted, hide),
    api.addEvent(api.Event.CommandExecuted, (event) => {
      if (VIEW.has(event.id)) { requestAnimationFrame(() => sync()); return }
      const p = event.params as any, options = event.options as { fromFormula?: boolean } | undefined
      if (event.type === CommandType.MUTATION && !journalSuppression.active && !options?.fromFormula && p?.unitId === workbook()?.getId()) edits += 1
      if (own || journalSuppression.active || options?.fromFormula || p?.unitId !== workbook()?.getId()) return
      const move = moveOf(event.id, p)
      if (move) moveAll(move, p)
      else if (event.id === SET_RANGE_VALUES_MUTATION) touch(p)
      else if (SHEET_LIFECYCLE_MUTATIONS.has(event.id) && marks.length) later(p).moved = true
    }),
  ]
  const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') hide() }
  const onMessage = ({ source, origin, data }: MessageEvent) => {
    if (source !== window.parent || !hostAiOrigin() || origin !== hostAiOrigin() || data?.type !== 'dsh:review-texts') return
    for (const key of ['was', 'empty', 'keep', 'discard'] as const) if (typeof data[key] === 'string') texts = { ...texts, [key]: data[key].slice(0, 40) }
    if (box) sync(true)
  }
  const onSize = () => sync()
  const anyFocus = keepFocus()
  window.addEventListener('resize', onSize)
  window.addEventListener('keydown', onKey, true)
  window.addEventListener('message', onMessage)
  return () => {
    hide()
    anyFocus()
    offs.forEach((off) => off.dispose())
    component.dispose()
    sized.disconnect()
    watched = undefined
    window.removeEventListener('resize', onSize)
    window.removeEventListener('keydown', onKey, true)
    window.removeEventListener('message', onMessage)
    if (runtime === rt) runtime = null
  }
}
