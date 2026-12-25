// Changed in 2026 by the fork billchizhang/dsh-office-live
import { polish, validateLines } from './polish.js'
import { Fault } from './texts.js'

function cell(ref) {
  const m = /^\$?([A-Z]{1,3})\$?([1-9]\d{0,6})$/i.exec(ref)
  if (!m) throw new Fault('quick.area')
  const col = [...m[1].toUpperCase()].reduce((a, ch) => 26 * a + ch.charCodeAt(0) - 64, 0)
  if (col > 16384 || +m[2] > 1048576) throw new Fault('quick.address')
  return [col, +m[2]]
}

function letters(col) {
  return (col > 26 ? letters(Math.floor((col - 1) / 26)) : '') + String.fromCharCode(65 + (col - 1) % 26)
}

export function addresses(range) {
  const parts = String(range).split(':')
  if (parts.length > 2) throw new Fault('quick.area')
  const [x, y] = cell(parts[0])
  const [lastX, lastY] = cell(parts.at(-1))
  if (x > lastX || y > lastY || (lastX - x + 1) * (lastY - y + 1) > 100) throw new Fault('quick.limit')
  const result = []
  for (let row = y; row <= lastY; row++) for (let col = x; col <= lastX; col++) result.push(letters(col) + row)
  return result
}

const plain = value => typeof value === 'string' && value.trim() && !/\{\{.*?\}\}/.test(value)
const dangerous = value => /^\s*[=+@-]/.test(value)

async function cells(call, selection) {
  const { sheet, range } = selection
  if (typeof sheet !== 'string' || !sheet) throw new Fault('quick.sheet')
  const refs = addresses(range)
  const { cells } = await call('read_sheet', { sheet, addresses: refs })
  const items = refs.flatMap(address => {
    const c = cells[address]
    if (!c || c.formula != null || !plain(c.value) || dangerous(c.value) || /^[\d\s.,%:/+-]+$/.test(c.value)) return []
    return [{ address, text: c.value }]
  })
  return {
    items, skipped: refs.length - items.length,
    apply: ops => call('apply_sheet_ops', { ops }),
    patch({ address }, value) {
      if (dangerous(value)) throw new Fault('model.formula')
      return { op: 'set_cell', sheet, address, value }
    }
  }
}

async function slides(call, selection) {
  const { slide, elements } = selection
  if (!Number.isSafeInteger(slide) || slide < 0 || !Array.isArray(elements) || !elements.length) throw new Fault('quick.none')
  const ids = [...new Set(elements.map(el => el.id))]
  if (ids.length > 40 || ids.some(id => typeof id !== 'string' || !id)) throw new Fault('quick.boxes')
  const deck = await call('read_deck')
  const page = deck.slides.find(s => s.index === slide)
  if (!page) throw new Fault('quick.slide')
  const items = ids.flatMap(id => {
    const el = page.elements.find(e => e.id === id)
    if (!el || !['text', 'shape'].includes(el.type) || !plain(el.text)) return []
    if (el.textTruncated) throw new Fault('quick.long')
    return [{ id, page: page.id, text: el.text }]
  })
  return {
    items, skipped: ids.length - items.length,
    apply: ops => call('apply_slide_ops', { ops, isolation: 'atomic' }),
    patch({ id, page }, value) {
      return { op: 'setText', target: { slide: page || slide, el: id },
        paragraphs: value.split('\n').map(text => ({ runs: [{ text }] })) }
    }
  }
}

// Requests that need no model. Each language is one block.
const local = {
  en: {
    trim: /^(?:trim|remove (?:the )?leading and trailing spaces)\.?$/i,
    upper: /^(?:(?:convert|change|make) (?:it |this )?(?:to )?)?upper ?case\.?$/i,
    lower: /^(?:(?:convert|change|make) (?:it |this )?(?:to )?)?lower ?case\.?$/i
  },
  zh: {
    trim: /^(?:去掉|清除|去除|删除)首尾空格$/,
    upper: /^(?:全部)?转(?:为|成)?大写$/,
    lower: /^(?:全部)?转(?:为|成)?小写$/
  }
}
const transforms = { trim: s => s.trim(), upper: s => s.toUpperCase(), lower: s => s.toLowerCase() }

function localTransform(request) {
  // Without the exclamation mark or the Chinese full stop at the end.
  const text = request.trim().replace(/[!\u3002\uff01]+$/, '')
  const name = Object.keys(transforms).find(name => Object.values(local).some(language => language[name].test(text)))
  return transforms[name]
}

export async function quickEdit(ctx, store, doc, selection, instruction) {
  if (!selection || typeof instruction !== 'string' || !instruction.trim() || instruction.length > 500) throw new Fault('quick.request')
  const inspect = { sheets: cells, slides }[doc.kind]
  if (!inspect) throw new Fault('quick.word')
  return store.edit(doc, async change => {
    const tab = await store.target(doc)
    const call = (name, args = {}) => store.runtime.call(name, { ...args, document: tab.id })
    const first = await inspect(call, selection)
    if (!first.items.length) throw new Fault('quick.empty')
    const lines = first.items.flatMap(item => item.text.split(/\r?\n/).filter(s => s.trim()))
    const transform = localTransform(instruction)
    if (!transform) validateLines(lines)
    const output = transform ? lines.map(transform) : await polish(ctx, doc.session, instruction, lines)
    let i = 0
    const ops = []
    for (const item of first.items) {
      const value = item.text.replace(/[^\r\n]+/g, s => s.trim() ? output[i++] : s)
      if (item.text !== value) ops.push(first.patch(item, value))
    }
    const summary = { changed: ops.length, skipped: first.skipped }
    if (!ops.length) return { ...summary, unchanged: true }
    const result = await change(async () => {
      if ((await store.target(doc)).id !== tab.id || (await store.status(doc)).conflict ||
          JSON.stringify((await inspect(call, selection)).items) !== JSON.stringify(first.items)) {
        throw new Fault('quick.changed')
      }
      return first.apply(ops)
    })
    if (result?.ok === false || result?.applied === false) throw new Fault('quick.refused')
    return result?.review ? { ...summary, held: true } : summary
  })
}
