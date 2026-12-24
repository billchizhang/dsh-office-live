// Changed in 2026 by the fork billchizhang/dsh-office-live
// Marks a whole block of a Word file as inserted or deleted, and reads such marks. Setup copies this file into the editor.
// Word has no mark around a paragraph or a table: a mark goes to the end of each paragraph, to each run, and to each row.
// It imports nothing, so test/word-blocks.test.js can run it without the editor.

type Kind = 'ins' | 'del'
interface Child { name: string; xml: string }

/** in these, the runs are one level deeper */
const HOLDERS = new Set(['w:hyperlink', 'w:smartTag', 'w:customXml', 'w:fldSimple', 'w:dir', 'w:bdo', 'w:sdtContent'])

const TAG = /<(\/?)([\w:.-]+)(?:"[^"]*"|'[^']*'|[^"'>])*>/g

/** the elements of one level */
function split(xml: string): Child[] {
  const out: Child[] = []
  let depth = 0, start = 0
  for (const { 0: tag, 1: closes, 2: name, index } of xml.matchAll(TAG)) {
    if (closes) depth--
    else if (depth === 0) { start = index; out.push({ name: name!, xml: '' }) }
    if (!closes && !tag.endsWith('/>')) depth++
    if (depth < 0) return []
    if (depth === 0) out.at(-1)!.xml = xml.slice(start, index + tag.length)
  }
  return depth === 0 ? out : []
}

/** the first tag. A name of a person in it can contain ">". */
const openOf = (xml: string) => /^<(?:"[^"]*"|'[^']*'|[^"'>])*>/.exec(xml)![0]
const contentOf = (xml: string) => (openOf(xml).endsWith('/>') ? [] : split(xml.slice(openOf(xml).length, xml.lastIndexOf('</'))))

function inside(xml: string, change: (child: Child) => string): string {
  const open = openOf(xml)
  if (open.endsWith('/>')) return xml
  const end = xml.lastIndexOf('</')
  return open + split(xml.slice(open.length, end)).map(change).join('') + xml.slice(end)
}

/** Text in a deletion has names of its own. The text of a shape in the run is not a part of the run. */
const DELETED = [['w:t', 'w:delText'], ['w:instrText', 'w:delInstrText']] as const
const renamed = (run: string, back = false) => inside(run, ({ name, xml }) => {
  const pair = DELETED.find((names) => names[back ? 1 : 0] === name)
  if (!pair) return xml
  const next = pair[back ? 0 : 1]
  return xml.replace(`<${name}`, `<${next}`).replace(`</${name}>`, `</${next}>`)
})

const complete = (xml: string) => split(xml).map((child) => child.xml).join('') === xml
const CONTROL_OPENS = /^<w:sdt(?:\s[^>]*)?>(?:(?!<w:sdtContent[\s>])[\s\S])*<w:sdtContent(?:\s[^>]*)?>/
const CONTROL_CLOSES = /<\/w:sdtContent><\/w:sdt>$/

/** Returns the block with its marks, or null for a block that this file does not know. */
export function markBlock(xml: string, kind: Kind, attrs: string): string | null {
  const record = `<w:${kind}${attrs}/>`
  const wrap = (content: string) => `<w:${kind}${attrs}>${content}</w:${kind}>`

  function inline({ name, xml }: Child): string {
    if (name === 'w:r') return wrap(kind === 'del' ? renamed(xml) : xml)
    if (name === 'm:oMath' || name === 'm:oMathPara') return wrap(xml)
    if (name === `w:${kind}`) return xml
    // The change of another person stays, with the new one inside it or around it.
    if (name === 'w:del' || name === 'w:moveFrom') return kind === 'ins' ? wrap(xml) : xml
    if (name === 'w:ins' || name === 'w:moveTo' || name === 'w:sdt' || HOLDERS.has(name)) return inside(xml, inline)
    return xml
  }

  /** the record of the paragraph mark: first in w:rPr, which comes before w:sectPr and w:pPrChange */
  function markOf(pPr: string): string {
    if (pPr.endsWith('/>')) return `<w:pPr><w:rPr>${record}</w:rPr></w:pPr>`
    let placed = false
    const rPr = (own: string) => {
      const children = contentOf(own)
      if (children.some(({ name }) => name === `w:${kind}`)) return own
      const at = kind === 'del' && children[0]?.name === 'w:ins' ? 1 : 0
      return `<w:rPr>${[...children.slice(0, at).map((c) => c.xml), record, ...children.slice(at).map((c) => c.xml)].join('')}</w:rPr>`
    }
    const out = inside(pPr, ({ name, xml }) => {
      if (placed) return xml
      if (name === 'w:rPr') { placed = true; return rPr(xml) }
      if (name === 'w:sectPr' || name === 'w:pPrChange') { placed = true; return `<w:rPr>${record}</w:rPr>${xml}` }
      return xml
    })
    return placed ? out : out.slice(0, -'</w:pPr>'.length) + `<w:rPr>${record}</w:rPr></w:pPr>`
  }

  function paragraph(xml: string): string {
    const open = openOf(xml), empty = `<w:pPr><w:rPr>${record}</w:rPr></w:pPr>`
    if (open.endsWith('/>')) return `${open.slice(0, -2)}>${empty}</w:p>`
    const children = split(xml.slice(open.length, xml.lastIndexOf('</')))
    const pPr = children[0]?.name === 'w:pPr' ? children.shift()! : null
    return `${open}${pPr ? markOf(pPr.xml) : empty}${children.map(inline).join('')}</w:p>`
  }

  function row(xml: string): string {
    const children = contentOf(xml)
    if (!children.some(({ name }) => name === 'w:trPr')) {
      children.splice(children[0]?.name === 'w:tblPrEx' ? 1 : 0, 0, { name: 'w:trPr', xml: '<w:trPr></w:trPr>' })
    }
    return openOf(xml) + children.map((child) => {
      if (child.name !== 'w:trPr') return blocks(child)
      const own = child.xml.endsWith('/>') ? '<w:trPr></w:trPr>' : child.xml
      if (new RegExp(`<w:${kind}[\\s/]`).test(own)) return own
      return own.replace(/(?=<w:trPrChange[\s>]|<\/w:trPr>$)/, () => record)
    }).join('') + '</w:tr>'
  }

  function blocks(child: Child): string {
    const { name, xml } = child
    if (name === 'w:p') return paragraph(xml)
    if (name === 'w:tr') return row(xml)
    if (['w:tbl', 'w:tc', 'w:sdt', 'w:sdtContent', 'w:customXml'].includes(name)) return inside(xml, blocks)
    return xml
  }

  // A control around more than one block opens in the first one and closes in the last one. Its halves stay outside.
  let head = '', body = xml, tail = ''
  while (!complete(body)) {
    const opens = CONTROL_OPENS.exec(body)?.[0], closes = opens ? undefined : CONTROL_CLOSES.exec(body)?.[0]
    if (opens) { head += opens; body = body.slice(opens.length) }
    else if (closes) { tail = closes + tail; body = body.slice(0, -closes.length) }
    else return null
  }
  const parts = split(body)
  return parts.length === 1 && ['w:p', 'w:tbl', 'w:sdt'].includes(parts[0]!.name) ? head + blocks(parts[0]!) + tail : null
}

/** content that the editor cannot show with a mark on each run */
const NOT_TEXT = /<w:(?:drawing|pict|object|fldChar|fldSimple|sectPr)[\s/>]|<m:oMath/
const onlyText = (xml: string) => /<w:r[\s>]/.test(xml) && !NOT_TEXT.test(xml)

/**
 * The block without its marks, when all its parts have the mark of the same change. Null for each other block, and for a
 * paragraph with text only: the editor shows its marks on the text.
 */
export function unmarkBlock(xml: string) {
  if (!/<w:(?:ins|del)\s/.test(xml) || !/^<w:(?:tbl|p)[\s>]/.test(xml) || (xml.startsWith('<w:p') && onlyText(xml))) return null
  let mark: { kind: Kind; author: string; date?: string; dateUtc?: string; id?: string } | null = null
  let whole = true
  const attribute = (tag: string, name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(openOf(tag))?.[1]
    ?.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')

  function ours({ name, xml }: Child): boolean {
    if (name !== 'w:ins' && name !== 'w:del') return false
    const kind = name === 'w:ins' ? 'ins' : 'del', author = attribute(xml, 'w:author') ?? '', date = attribute(xml, 'w:date')
    const dateUtc = attribute(xml, 'w16du:dateUtc'), id = attribute(xml, 'w:id')
    mark ??= { kind, author, ...(date && { date }), ...(dateUtc && { dateUtc }), ...(id && { id }) }
    return mark.kind === kind && mark.author === author && mark.date === date
  }

  /** removes the record of a paragraph mark or of a row, and the element around it when nothing else is in it */
  function cleared(holder: string): string {
    const records = contentOf(holder).filter(({ name }) => name === 'w:ins' || name === 'w:del')
    const own = records.at(-1)
    if (!own || !ours(own)) { whole = false; return holder }
    const out = holder.replace(own.xml, '')
    return /^<([\w:]+)[^>]*><\/\1>$/.test(out) ? '' : out
  }

  function inline(child: Child): string {
    const { name, xml } = child
    if (name === 'w:r' || name === 'm:oMath' || name === 'm:oMathPara') { whole = false; return xml }
    if (ours(child)) {
      return contentOf(xml)
        .map((part) => (part.name === 'w:r' && mark!.kind === 'del' ? renamed(part.xml, true) : part.xml)).join('')
    }
    if ((name === 'w:del' || name === 'w:moveFrom') && mark?.kind === 'del') return xml
    if (name === 'w:ins' || name === 'w:moveTo' || name === 'w:sdt' || HOLDERS.has(name)) return inside(xml, inline)
    if (name === 'w:del' || name === 'w:moveFrom') whole = false
    return xml
  }

  function blocks({ name, xml }: Child): string {
    if (!whole) return xml
    if (name === 'w:p') {
      let found = false
      const out = inside(xml, (child) => {
        if (child.name !== 'w:pPr') return found ? inline(child) : ((whole = false), child.xml)
        found = true
        const pPr = inside(child.xml, (part) => (part.name === 'w:rPr' ? cleared(part.xml) : part.xml))
        if (!/<w:rPr[\s>]/.test(child.xml)) whole = false
        return pPr === '<w:pPr></w:pPr>' ? '' : pPr
      })
      if (!found) whole = false
      return out
    }
    if (name === 'w:tr') {
      if (!contentOf(xml).some((child) => child.name === 'w:trPr')) whole = false
      return inside(xml, (child) => (child.name === 'w:trPr' ? cleared(child.xml) : blocks(child)))
    }
    if (['w:tbl', 'w:tc', 'w:sdt', 'w:sdtContent', 'w:customXml'].includes(name)) return inside(xml, blocks)
    return xml
  }

  const parts = split(xml)
  if (parts.length !== 1) return null
  const out = blocks(parts[0]!)
  return whole && mark ? { xml: out, revision: mark as NonNullable<typeof mark> } : null
}
