// The review of a presentation: each call of the agent is one batch. What it has, which batches belong together, and how they go back.
// It works on bytes and on the lines of the review. See specs/005-powerpoint-review/data-model.md.
import { compareDecks, fingerprint, putBack, slideState } from './deck.js'

export const isDeckFault = error => /^deck\./.test(error?.key)

// The content of a draft with no regard to the way it is packed, and its slides. A file that cannot be compared has no slides.
export function look(data) {
  let deck = []
  try { deck = slideState(data) } catch (error) { if (!isDeckFault(error)) throw error }
  return { print: fingerprint(data), deck }
}

// The order of the slides, and the section of each one.
const orderOf = deck => deck.map(({ id, section }) => [id, section])

// What a call changed, or nothing. `from` and `to` are the checksum of a slide before and after the call, and the order of the slides when
// it is a new one. They show later if there was an edit in between.
export function batchOf(before, after) {
  if (fingerprint(before) === fingerprint(after)) return
  try {
    const { after: deck, ...found } = compareDecks(before, after)
    if (!found.slides.length && !found.order && !found.shared.length && !found.other.length) return
    const old = slideState(before)
    const sumOf = (deck, id) => deck.find(slide => slide.id === id)?.sum ?? null
    return { ...found, slides: found.slides.map(slide => ({ ...slide, from: sumOf(old, slide.id), to: sumOf(deck, slide.id) })),
      ...(found.order && { from: orderOf(old), to: orderOf(deck) }) }
  } catch (error) {
    if (!isDeckFault(error)) throw error
    return { slides: [], order: false, shared: [], other: ['file'] }
  }
}

// A change of more than single slides goes back only with the full copy, and then all that came after it goes away too.
const isFull = line => line.shared.length > 0 || line.other.length > 0
const moves = line => line.order || line.slides.some(slide => slide.state !== 'changed')
const linked = (a, b) => isFull(a) || isFull(b) || ((a.order || b.order) && moves(a) && moves(b)) ||
  a.slides.some(({ id }) => b.slides.some(slide => slide.id === id))

// The batches of `ids`, and each later one that needs one of them. `lines` are in the order of the calls.
export function withDependents(lines, ids) {
  const list = []
  for (const line of lines) if (ids.includes(line.id) || list.some(earlier => linked(earlier, line))) list.push(line)
  return list
}

// An edit of the user came in between when a batch found, or the present draft has, something else than the batch before left behind. If all
// is already as before the first batch, nothing goes away.
const isLost = (steps, now, same) => !same(steps[0].from, now) &&
  steps.some(({ to }, i) => !same(to, i + 1 < steps.length ? steps[i + 1].from : now))
const common = (a, b) => a.filter(([id]) => b.some(([other]) => other === id)).join()
const sameOrder = (a, b) => common(a, b) === common(b, a)

// What the user edited since and would lose: the present or last places of the slides, and if it is also the order or the sections.
export function laterEdits(lines, deck) {
  const steps = new Map()
  for (const line of lines) for (const slide of line.slides) steps.set(slide.id, [...steps.get(slide.id) ?? [], { ...slide, typed: line.typed }])
  const slides = [...steps].flatMap(([id, list]) => {
    const at = deck.findIndex(slide => slide.id === id)
    const lost = list.some(step => step.typed) || isLost(list, deck[at]?.sum ?? null, (a, b) => a === b)
    return lost ? [at < 0 ? list.at(-1).place : at + 1] : []
  })
  const orders = lines.filter(line => line.order)
  return { slides: slides.sort((a, b) => a - b), order: orders.some(line => line.typed) || (orders.length > 0 && isLost(orders, orderOf(deck), sameOrder)) }
}

// The draft without these batches. `copy` reads the file from before a call. The latest batch goes back first. From the first change of more
// than single slides on, its copy is the draft.
export async function without(data, lines, copy) {
  const full = lines.find(isFull)
  let result = full ? await copy(full.call) : data
  for (const line of lines.filter(line => !full || line.call < full.call).reverse()) result = putBack(result, await copy(line.call), line)
  return result
}
export const fullCall = lines => lines.find(isFull)?.call ?? Infinity

// The slides of a line as the user sees them now. A slide that is not there has no `index`.
export const present = (slides, deck) => slides.map(({ from, to, ...slide }) => {
  const index = deck.findIndex(({ id }) => id === slide.id)
  return index < 0 || slide.state === 'deleted' ? slide : { ...slide, place: index + 1, index }
})
