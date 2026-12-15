import { polish, validateLines } from './polish.js'

function cell(ref) {
  const m = /^\$?([A-Z]{1,3})\$?([1-9]\d{0,6})$/i.exec(ref)
  if (!m) throw Error('请使用连续的矩形选区。')
  const col = [...m[1].toUpperCase()].reduce((a, ch) => 26 * a + ch.charCodeAt(0) - 64, 0)
  if (col > 16384 || +m[2] > 1048576) throw Error('单元格地址越界。')
  return [col, +m[2]]
}

function letters(col) {
  return (col > 26 ? letters(Math.floor((col - 1) / 26)) : '') + String.fromCharCode(65 + (col - 1) % 26)
}

export function addresses(range) {
  const parts = String(range).split(':')
  if (parts.length > 2) throw Error('请使用连续的矩形选区。')
  const [x, y] = cell(parts[0])
  const [lastX, lastY] = cell(parts.at(-1))
  if (x > lastX || y > lastY || (lastX - x + 1) * (lastY - y + 1) > 100) throw Error('每次快改最多处理 100 个单元格，请缩小选区。')
  const result = []
  for (let row = y; row <= lastY; row++) for (let col = x; col <= lastX; col++) result.push(letters(col) + row)
  return result
}

const plain = value => typeof value === 'string' && value.trim() && !/\{\{.*?\}\}/.test(value)
const dangerous = value => /^\s*[=+@-]/.test(value)

async function cells(call, selection) {
  const { sheet, range } = selection
  if (typeof sheet !== 'string' || !sheet) throw Error('请先选中工作表中的文本。')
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
      if (dangerous(value)) throw Error('模型返回了疑似公式的文本，已停止写入。')
      return { op: 'set_cell', sheet, address, value }
    }
  }
}

async function slides(call, selection) {
  const { slide, elements } = selection
  if (!Number.isSafeInteger(slide) || slide < 0 || !Array.isArray(elements) || !elements.length) throw Error('请先选择一个或多个文本框。')
  const ids = [...new Set(elements.map(el => el.id))]
  if (ids.length > 40 || ids.some(id => typeof id !== 'string' || !id)) throw Error('请选择 1 至 40 个文本框。')
  const deck = await call('read_deck')
  const page = deck.slides.find(s => s.index === slide)
  if (!page) throw Error('所选页面已变化。')
  const items = ids.flatMap(id => {
    const el = page.elements.find(e => e.id === id)
    if (!el || !['text', 'shape'].includes(el.type) || !plain(el.text)) return []
    if (el.textTruncated) throw Error('所选文本框超过编辑器读取上限，已停止写入，避免截断。')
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

function localTransform(request) {
  const text = request.trim().replace(/[。！!]+$/, '')
  if (/^(?:去掉|清除|去除|删除)首尾空格$|^trim$/i.test(text)) return s => s.trim()
  if (/^(?:全部)?转(?:为|成)?大写$|^uppercase$/i.test(text)) return s => s.toUpperCase()
  if (/^(?:全部)?转(?:为|成)?小写$|^lowercase$/i.test(text)) return s => s.toLowerCase()
}

export async function quickEdit(ctx, store, doc, selection, instruction) {
  if (!selection || typeof instruction !== 'string' || !instruction.trim() || instruction.length > 500) throw Error('请选择文字并输入简短的修改要求。')
  const inspect = { sheets: cells, slides }[doc.kind]
  if (!inspect) throw Error('请使用原有的 Word 选区编辑。')
  return store.edit(doc, async () => {
    const tab = await store.target(doc)
    const call = (name, args = {}) => store.runtime.call(name, { ...args, document: tab.id })
    const first = await inspect(call, selection)
    if (!first.items.length) throw Error('选区没有可编辑的普通文字。数值、公式、隐藏内容与图片将被跳过。')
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
    if ((await store.target(doc)).id !== tab.id || (await store.status(doc)).conflict ||
        JSON.stringify((await inspect(call, selection)).items) !== JSON.stringify(first.items)) {
      throw Error('等待期间选区或文件已更改，未写入，请重新选择。')
    }
    const result = await first.apply(ops)
    if (result?.ok === false || result?.applied === false) throw Error('编辑器未应用本次更改。')
    return summary
  })
}
