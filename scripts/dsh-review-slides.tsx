// Changed in 2026 by the fork billchizhang/dsh-office-live
// The frames around what the agent changed in PowerPoint. Setup builds this file into the editor (desktop-engine.mjs).
// The messages are in specs/005-powerpoint-review/contracts/slide-frames.md.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import Konva from 'konva'
import type { RenderNode, RenderSlide } from '@genoffice/pptx-render'
import { anchorId } from './ai/edit-queue'
import { CANVAS_BLEED } from './SlideCanvas'

/** the changes of one batch on one slide. `part` is the slide itself: it can move before the host counts again */
interface Entry { index: number; ids: string[]; whole: boolean; label: string; part?: string }
/** an element of the slide. `top` is on the canvas, and `inner` is the way from there to an element of a group */
interface Place { node: RenderNode; top: RenderNode; inner: DOMMatrix }
interface Frame { key: string; w: number; h: number; labels: string[]; place?: Place }

const MAX = { entries: 2000, ids: 1000, label: 60 }
const COLOR = '#b45309'
/** between the element and its frame, in pixels of the screen */
const GAP = 2, LINE = 2

let entries: Entry[] = []
let go: ((index: number) => void) | null = null
const views = new Set<() => void>()
const watch = (view: () => void) => { views.add(view); return () => { views.delete(view) } }
/** An element gets another ID with its first change. Its frame finds it by the ID of the open page. */
const known = new Map<string, string>()

const isIndex = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0

function entryOf(value: unknown): Entry[] {
  const { index, elements, whole, label } = (value ?? {}) as Record<string, unknown>
  if (!isIndex(index)) return []
  const ids = Array.isArray(elements) ? elements.slice(0, MAX.ids).filter((id) => typeof id === 'string') : []
  return ids.length || whole === true ? [{ index, ids, whole: whole === true, label: typeof label === 'string' ? label.slice(0, MAX.label) : '' }] : []
}

/** Takes the messages of the review. The bridge has checked their window and origin (host-bridge.ts). */
export function takeReview(data: unknown): boolean {
  const { type, slides, index } = (data ?? {}) as Record<string, unknown>
  if (type === 'dsh:review-goto') { if (isIndex(index)) go?.(index); return true }
  if (type !== 'dsh:review-frames') return false
  if (!Array.isArray(slides)) return true
  entries = slides.slice(0, MAX.entries).flatMap(entryOf)
  views.forEach((view) => view())
  return true
}

/** The same turn around the middle as on the canvas (konva-adapter.ts). */
const matrixOf = ({ x, y, w, h, rotationDeg, flipH, flipV }: RenderNode['box']) =>
  new DOMMatrix().translate(x + w / 2, y + h / 2).rotate(rotationDeg).scale(flipH ? -1 : 1, flipV ? -1 : 1).translate(-w / 2, -h / 2)

function framesOf(slide: RenderSlide, list: Entry[]): Frame[] {
  const places = new Map<string, Place>(), frames = new Map<string, Frame>()
  const visit = (nodes: RenderNode[], group?: Place) => {
    for (const node of nodes) {
      if (node.decoration) continue
      const place = { node, top: group?.top ?? node, inner: group ? group.inner.multiply(matrixOf(node.box)) : new DOMMatrix() }
      for (const id of [node.sourceId, anchorId(node)]) if (!places.has(id)) places.set(id, place)
      if (node.type === 'group') visit(node.children, place)
    }
  }
  visit(slide.nodes)
  for (const { ids, whole, label } of list) {
    const own: Frame[] = whole ? [frames.get('') ?? { key: '', w: slide.widthPx, h: slide.heightPx, labels: [] }] : []
    for (const id of ids) {
      const name = `${slide.partPath} ${id}`, place = places.get(id) ?? places.get(known.get(name) ?? '')
      if (!place) continue
      const key = place.node.sourceId, { w, h } = place.node.box
      known.set(name, key)
      own.push(frames.get(key) ?? { key, w, h, labels: [], place })
    }
    for (const frame of own) frames.set(frame.key, frame)
    if (label) own[0]?.labels.push(label)
  }
  return [...frames.values()]
}

const at = (style: CSSProperties): CSSProperties => ({ position: 'absolute', left: 0, top: 0, transformOrigin: '0 0', boxSizing: 'border-box', ...style })

/**
 * Lies over the slide in its stage, so it moves and grows with it, and the slide show covers it. It is no part of the
 * canvas, so it is not in the file, the print, or an export.
 */
export function ReviewFrames({ slides, current, zoom, stage, show }: {
  slides: RenderSlide[]; current: number; zoom: number; stage: RefObject<HTMLElement | null>; show(index: number): void
}) {
  const list = useSyncExternalStore(watch, () => entries)
  const [page, setPage] = useState<HTMLElement | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const slide = slides[current]
  const wide = slide?.widthPx ?? 0
  const frames = useMemo(() => (slide ? framesOf(slide, list.filter((e) => (e.part ? e.part === slide.partPath : e.index === current))) : []), [slide, list, current])

  // After each picture: another view has another stage, and a new list belongs to the slides of this moment.
  useLayoutEffect(() => {
    setPage(stage.current)
    for (const entry of list) entry.part ??= slides[entry.index]?.partPath
  })
  useEffect(() => {
    go = (index) => {
      if (index >= slides.length || index === current) return
      ;(document.activeElement as HTMLElement | null)?.blur() // the editor saves a text when it loses the focus
      show(index)
    }
    return () => { go = null }
  })
  useLayoutEffect(() => {
    const layer = Konva.stages.find((canvas) => page?.contains(canvas.container()))?.getLayers()[0]
    const place = () => {
      const shapes = new Map(layer?.find((shape: Konva.Node) => shape.id().startsWith('node_')).map((shape) => [shape.id(), shape]))
      frames.forEach(({ w, h, place }, i) => {
        const [frame, label] = [...(box.current?.children[i]?.children ?? [])] as HTMLElement[]
        if (!frame) return
        // While the user moves an element, only the canvas knows where it is.
        const shape = place && shapes.get('node_' + place.top.sourceId)
        const top = shape ? new DOMMatrix(shape.getAbsoluteTransform(layer).getMatrix()) : place ? matrixOf(place.top.box) : new DOMMatrix()
        const matrix = place ? top.multiply(place.inner) : top, out = (GAP + LINE) / zoom
        frame.style.transform = `${matrix} translate(${-out}px, ${-out}px)`
        if (!label) return
        const corners = [[0, 0], [w, 0], [0, h], [w, h]].map(([x, y]) => matrix.transformPoint({ x, y }))
        // Below on the right: the frame of the present work has its label above on the left, and a text seldom ends there.
        // At a small zoom, the label is wider than many elements, and it must stay on the slide.
        const right = Math.max(Math.min(Math.max(...corners.map((p) => p.x)), wide) + out, label.offsetWidth / zoom - out)
        label.style.transform = `translate(${right}px, ${Math.max(...corners.map((p) => p.y)) + out}px) scale(${1 / zoom}) translateX(-100%)`
      })
    }
    place()
    layer?.on('draw.dsh-review', place)
    return () => { layer?.off('draw.dsh-review') }
  }, [frames, page, zoom, wide])

  if (!page || !frames.length) return null
  const line = LINE / zoom, out = 2 * (GAP + LINE) / zoom
  return createPortal(
    // The size of the canvas, so that a frame cannot make the stage larger.
    <div id="dsh-review-frames" aria-hidden style={{ position: 'absolute', inset: -CANVAS_BLEED, zIndex: 4, overflow: 'hidden', pointerEvents: 'none' }}>
      <style>{'@media print { #dsh-review-frames { display: none } }'}</style>
      <div ref={box} style={{ position: 'absolute', left: CANVAS_BLEED, top: CANVAS_BLEED }}>
        {frames.map(({ key, w, h, labels }) => (
          <div key={key} data-frame={key}>
            <div style={at({ width: w + out, height: h + out, border: `${line}px solid ${COLOR}`, borderRadius: line, boxShadow: `0 0 0 ${line / 2}px #fff, inset 0 0 0 ${line / 2}px #fff` })} />
            {labels.length > 0 && (
              <div style={at({
                zIndex: 1, maxWidth: Math.min(240, wide * zoom), padding: '1px 6px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                background: COLOR, color: '#fff', border: '1px solid #fff', borderRadius: '0 0 4px 4px', font: '12px/16px system-ui',
              })}>{labels.join(' · ')}</div>
            )}
          </div>
        ))}
      </div>
    </div>,
    page,
  )
}
