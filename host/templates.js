// Changed in 2026 by the fork billchizhang/dsh-office-live
import { lstat, mkdir, readFile, readdir, realpath, writeFile } from 'node:fs/promises'
import { extname, join, dirname, relative, sep, isAbsolute } from 'node:path'
import { DOMParser, XMLSerializer } from '@xmldom/xmldom'
import { unzipSync, zipSync, strToU8, strFromU8 } from 'fflate'
import { inside } from './files.js'
import { digest } from './history.js'
import { Fault } from './texts.js'

export const maxTemplateBytes = 32 * 1024 * 1024
const formats = { '.docx': 'docx', '.dotx': 'docx', '.pptx': 'pptx', '.potx': 'pptx' }
const format = name => formats[extname(name).toLowerCase()]
const word = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
const drawing = 'http://schemas.openxmlformats.org/drawingml/2006/main'
const typePrefix = 'application/vnd.openxmlformats-officedocument.'
const mime = {
  docx: typePrefix + 'wordprocessingml.document.main+xml',
  dotx: typePrefix + 'wordprocessingml.template.main+xml',
  pptx: typePrefix + 'presentationml.presentation.main+xml',
  potx: typePrefix + 'presentationml.template.main+xml'
}
const token = /\{\{\s*([^{}\r\n]{1,80}?)\s*\}\}/gu
const badXml = /[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/u

function nameOf(input) {
  if (typeof input !== 'string' || !input || input.length > 180 || input !== input.trim() ||
      /[<>:"/\\|?*\x00-\x1f]|[. ]$|^[.]|^~\$|^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/iu.test(input)) {
    throw new Fault('template.name')
  }
  return input
}

function xml(bytes) {
  const text = strFromU8(bytes)
  if (/<!DOCTYPE|<!ENTITY/i.test(text) || badXml.test(text)) throw new Fault('template.xml')
  const fail = () => { throw new Fault('template.parse') }
  return new DOMParser({ errorHandler: { warning: fail, error: fail, fatalError: fail } }).parseFromString(text, 'application/xml')
}

function entries(bytes) {
  if (!bytes.length || bytes.length > maxTemplateBytes) throw new Fault('template.size')
  const seen = new Set()
  let total = 0
  try {
    return unzipSync(bytes, { filter({ name, originalSize, size, compression }) {
      total += originalSize
      if (total > 128 * 1024 * 1024 || seen.size > 4500 || originalSize > 48 * 1024 * 1024 ||
          !name || name.startsWith('/') || name.includes('\\') || name.includes(':') || name.split('/').includes('..') ||
          name === '__proto__' || name === 'constructor' || seen.has(name) || (!compression && size !== originalSize) ||
          /(^|\/)(vbaProject\.bin|activeX|_xmlsignatures)(\/|$)/i.test(name)) throw Error('invalid template')
      seen.add(name)
      return true
    } })
  } catch { throw new Fault('template.invalid') }
}

function packageParts(name, bytes) {
  const kind = format(name)
  const main = kind === 'docx' ? 'word/document.xml' : 'ppt/presentation.xml'
  const parts = entries(bytes)
  if (!kind || !parts[main] || !parts['[Content_Types].xml'] || !parts['_rels/.rels']) throw new Fault('template.format')
  const types = xml(parts['[Content_Types].xml'])
  const entry = Array.from(types.getElementsByTagNameNS('*', 'Override')).find(n => n.getAttribute('PartName') === '/' + main)
  if (entry?.getAttribute('ContentType') !== mime[extname(name).slice(1).toLowerCase()] ||
      /macroEnabled|vbaProject/i.test(strFromU8(parts['[Content_Types].xml']))) throw new Fault('template.macro')
  if (entry.getAttribute('ContentType') !== mime[kind]) {
    entry.setAttribute('ContentType', mime[kind])
    parts['[Content_Types].xml'] = strToU8(new XMLSerializer().serializeToString(types))
  }
  return { parts, kind }
}

// A placeholder may cross several runs. Keep the surrounding runs, drawings,
// paragraph properties and all unrelated package parts intact.
function setText(nodes, start, end, value) {
  let offset = 0
  for (const node of nodes) {
    const original = node.textContent
    const left = offset
    offset += original.length
    if (offset <= start || left >= end) continue
    node.textContent = original.slice(0, Math.max(0, start - left)) + (left <= start ? value : '') + original.slice(end - left)
    if (/^\s|\s$/.test(node.textContent)) node.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve')
  }
}

function bindings(input) {
  const out = new Map()
  if (input === undefined) return out
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Fault('template.fields')
  for (const [key, value] of Object.entries(input)) {
    if (!['string','number','boolean'].includes(typeof value) || String(value).length > 8000 ||
        badXml.test(String(value)) || /[\r\n]/.test(String(value))) throw new Fault('template.value')
    out.set(key, String(value))
  }
  return out
}

export function renderTemplate(name, bytes, input = {}) {
  const { parts, kind } = packageParts(name, bytes)
  const fields = new Set()
  const slots = []
  const values = bindings(input.fields)
  const replacements = bindings(input.replacements)
  const used = new Set()
  const isWord = kind === 'docx'
  const files = Object.keys(parts).filter(f => isWord
    ? /^word\/(document|header\d+|footer\d+)\.xml$/.test(f)
    : /^ppt\/slides\/slide\d+\.xml$/.test(f)).sort((a,b) => a.localeCompare(b, 'en', { numeric: true }))
  if (!files.length) throw new Fault('template.empty')
  const ns = isWord ? word : drawing
  let modified = extname(name).toLowerCase() !== '.' + kind
  for (const part of files) {
    const tree = xml(parts[part])
    let changed = false
    const base = part.split('/').at(-1).slice(0, -4)
    const paras = Array.from(tree.getElementsByTagNameNS(ns, 'p'))
    paras.forEach((p, index) => {
      const nodes = Array.from(p.getElementsByTagNameNS(ns, 't')).filter(n => {
        let parent = n.parentNode
        while (parent && parent !== p) {
          if (['p', 'del', 'moveFrom', 'fld'].includes(parent.localName)) return false
          parent = parent.parentNode
        }
        return parent === p
      })
      const text = nodes.map(n => n.textContent).join('')
      if (!text.trim()) return
      const id = base + '.' + (index + 1)
      const matches = [...text.matchAll(token)]
      if (matches.length) {
        for (const m of matches) fields.add(m[1].trim())
        for (const m of matches.reverse()) {
          const key = m[1].trim()
          if (!values.has(key)) continue
          setText(nodes, m.index, m.index + m[0].length, values.get(key))
          changed = true
        }
      } else if (!['tab','br','fldChar','instrText','fld','drawing','object','del','ins'].some(key => p.getElementsByTagNameNS('*', key).length)) {
        slots.push({ id, text: text.slice(0, 240), ...(text.length > 240 && { truncated: true }) })
        if (replacements.has(id)) {
          if (text.length > 240) throw new Fault('template.long')
          setText(nodes, 0, text.length, replacements.get(id))
          used.add(id)
          changed = true
        }
      }
    })
    if (changed) {
      parts[part] = strToU8(new XMLSerializer().serializeToString(tree))
      modified = true
    }
  }
  if ([...values.keys()].some(k => !fields.has(k)) || used.size !== replacements.size) throw new Fault('template.mismatch')
  return { kind, fields: [...fields], slots, missing: [...fields].filter(key => !values.has(key)),
    bytes: modified ? zipSync(parts, { level: 4 }) : bytes }
}

export class Templates {
  constructor(data) { this.dir = join(data, 'templates') }

  async list(language = 'en') {
    await mkdir(this.dir, { recursive: true })
    return (await readdir(this.dir, { withFileTypes: true }))
      .filter(f => f.isFile() && format(f.name) && !/^(\.|~\$)/.test(f.name))
      .map(f => ({ name: f.name, kind: format(f.name) }))
      .sort((a,b) => a.name.localeCompare(b.name, language, { numeric: true }))
  }

  async import(name, bytes) {
    nameOf(name)
    if (!format(name)) throw new Fault('template.type')
    const { fields, kind } = renderTemplate(name, bytes)
    await mkdir(this.dir, { recursive: true })
    await writeNew(join(this.dir, name), bytes)
    return { name, kind, fields }
  }

  async load(name) {
    nameOf(name)
    if (!format(name)) throw new Fault('template.kind')
    const file = join(this.dir, name)
    const info = await lstat(file).catch(() => null)
    if (!info?.isFile() || info.size > maxTemplateBytes || dirname(await realpath(file)) !== await realpath(this.dir)) throw new Fault('template.missing')
    return readFile(file)
  }

  async inspect(name, { offset = 0, includeText = false } = {}) {
    const bytes = await this.load(name)
    const { kind, fields, slots } = renderTemplate(name, bytes)
    if (!Number.isSafeInteger(offset) || offset < 0) throw new Fault('template.offset')
    return { name, kind, fields, version: digest(bytes), count: slots.length,
      ...(includeText && { slots: slots.slice(offset, offset + 40), next: slots.length > offset + 40 ? offset + 40 : null }) }
  }

  async create(cwd, options) {
    const { name, folder = '', output, version, fields, replacements } = options
    const original = await this.load(name)
    if ((version && digest(original) !== version) || (replacements && !version)) throw new Fault('template.version')
    const { kind, bytes, missing } = renderTemplate(name, original, { fields, replacements })
    const base = nameOf(output)
    const filename = nameOf(base.toLowerCase().endsWith('.' + kind) ? base : base + '.' + kind)
    if (/\.(?:docx|dotx|pptx|potx)$/i.test(base) && extname(base).toLowerCase() !== '.' + kind) throw new Fault('template.extension', { kind })
    const dest = await inside(cwd, folder, true)
    const file = join(dest.file, filename)
    const library = await realpath(this.dir)
    const rel = relative(library, file)
    if (!isAbsolute(rel) && !rel.startsWith('..' + sep)) throw new Fault('template.folder')
    await writeNew(file, bytes)
    return { path: [dest.path, filename].filter(Boolean).join('/'), missing, kind }
  }
}

async function writeNew(file, data) {
  try { await writeFile(file, data, { flag: 'wx' }) }
  catch (error) {
    if (error.code === 'EEXIST') throw new Fault('file.exists')
    throw error
  }
}
