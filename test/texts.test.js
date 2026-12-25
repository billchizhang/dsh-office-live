import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { count, explain, Fault, languageOf, say } from '../host/texts.js'
import { panel } from './panel.js'

const root = new URL('../', import.meta.url)
const read = file => readFileSync(new URL(file, root), 'utf8')
const list = (folder, pattern) => readdirSync(new URL(folder, root), { recursive: true }).filter(file => pattern.test(file)).map(file => folder + file.replaceAll('\\', '/'))
const chinese = /[\u3000-\u303f\u3400-\u9fff\uf900-\ufaff\uff00-\uffef]/

const flat = (value, path = '') => typeof value === 'string' ? { [path]: value }
  : Object.assign({}, ...Object.entries(value).map(([key, part]) => flat(part, path ? path + '.' + key : key)))
const load = async (folder, extension, get) => Object.fromEntries(await Promise.all(list(folder, extension)
  .map(async file => [file.slice(folder.length).replace(extension, ''), await get(file)])))

const it = await panel()
const parts = {
  panel: it.locale.names.get('dsh-office-live') || {},
  host: await load('host/texts/', /\.js$/, async file => (await import(new URL(file, root))).default),
  'plugin list': await load('locale/', /\.json$/, file => flat(JSON.parse(read(file))))
}
it.stop()
const languages = Object.keys(parts.host).sort()
const others = languages.filter(language => language !== 'en')

// Takes out what may be in another language: `zh: {` up to the brace that closes it.
const code = file => others.reduce((text, language) =>
  text.replace(RegExp('^( *)' + language + ': \\{\\n[^]*?^\\1\\},?$', 'gm'), block => block.replace(/[^\n]/g, '')), read(file))

function compare(name, texts) {
  const found = []
  const values = text => [...new Set(text.match(/\{\w+\}/g))].sort().join()
  for (const language of languages) {
    if (!texts[language]) { found.push(name + ' has no ' + language); continue }
    for (const [key, text] of Object.entries(texts[language])) {
      const where = name + ' ' + language + ' ' + key
      if (!text.trim()) found.push(where + ' is empty')
      if (/\.one$/.test(key) && !(key.replace(/one$/, 'other') in texts[language])) found.push(where + ' has no .other')
      if (/\.other$/.test(key) && key.replace(/other$/, 'one') in texts.en === false && key !== 'error.other') found.push(where + ' has no .one')
      for (const other of languages) {
        if (texts[other] && !(key in texts[other])) found.push(name + ' ' + other + ' has no ' + key)
        else if (texts[other] && values(texts[other][key]) !== values(text)) found.push(where + ' has other values than ' + other)
      }
    }
  }
  return found
}

test('Each text is in each language with the same values, and none is empty', () => {
  assert.ok(others.length)
  for (const [name, texts] of Object.entries(parts)) assert.deepEqual(compare(name, texts), [])
})

test('Each key in the code has a text, and each text has a use', () => {
  const engine = ['scripts/dsh-selection.ts', 'scripts/desktop-engine.mjs']
  const places = {
    panel: ['client.js', ...engine],
    host: [...list('host/', /^[^/\\]+\.js$/), ...list('scripts/', /\.mjs$/)]
  }
  for (const [name, files] of Object.entries(places)) {
    const known = Object.keys(parts[name].en)
    const areas = [...new Set(known.map(key => key.split('.')[0]))].join('|')
    // A key comes after one of the functions, or it starts like another key.
    const call = /\b(?:Fault\(|say\([^,()]+, |t\()'([^']+)'/g
    const many = /\b(?:count|many)\((?:language, )?'([^']+)'/g
    const alike = RegExp("'((?:" + (areas || '-') + ")\\.(?!(?:json|docx|xlsx)')[a-z.]+)'", 'g')
    const used = new Set()
    for (const file of files) {
      const text = code(file).replace(/^( *)en: \{\n[^]*?^\1\},?$/gm, '')
      for (const [, key] of text.matchAll(many)) used.add(key + '.one').add(key + '.other')
      for (const pattern of [alike, ...(engine.includes(file) ? [] : [call])]) {
        for (const [, key] of text.matchAll(pattern)) if (!used.has(key + '.one')) used.add(key)
      }
    }
    assert.deepEqual([...used].filter(key => !known.includes(key)), [], name + ': these keys have no text')
    assert.deepEqual(known.filter(key => !used.has(key)), [], name + ': these texts have no use')
  }
})

test('Chinese text is only in its places', () => {
  const allowed = file => file.includes('.zh.') || others.some(language => file === 'host/texts/' + language + '.js' || file === 'locale/' + language + '.json')
  const files = ['client.js', 'package.json', 'cordis.patch.yml', ...list('host/', /\.js$/), ...list('scripts/', /\.\w+$/),
    ...list('locale/', /\.json$/), ...list('test/', /\.js$/), ...readdirSync(root).filter(file => file.endsWith('.cmd'))]
  const found = []
  for (const file of files.filter(file => !allowed(file))) {
    let lines = code(file).split('\n')
    if (file === 'package.json') {
      const { description } = JSON.parse(read(file))
      assert.match(description, /^[^\u3000-\uffef]+ \/ .*[\u3400-\u9fff]/, 'the description has an English and a Chinese half')
      lines = lines.map(line => line.replace(description.split(' / ')[1], ''))
    }
    // Example content in a test can be Chinese, but not a name or a comment.
    if (file.startsWith('test/')) lines = lines.map(line => /^ *(?:test\((['"`]).*?\1|\/\/.*)/.exec(line)?.[0] || '')
    const places = lines.flatMap((line, i) => chinese.test(line) ? [file + ':' + (i + 1)] : [])
    if (chinese.test(file)) places.unshift(file)
    found.push(...places)
  }
  assert.deepEqual(found, [])
})

test('A text gets its values, one or many, and English when a language is missing', () => {
  assert.equal(languageOf('zh-CN'), 'zh')
  assert.equal(languageOf('zh_TW.UTF-8'), 'zh')
  for (const value of ['en', 'fr', 'constructor', '', undefined, null]) assert.equal(languageOf(value), 'en')
  assert.equal(say('fr', 'path.outside'), parts.host.en['path.outside'])
  assert.equal(say('zh', 'no.key'), 'no.key')
  assert.equal(count('en', 'no.key', 1), 'no.key.one')
  assert.equal(count('zh', 'no.key', 0), 'no.key.other')
  // A value is content. It is never read as a text with values of its own.
  assert.equal(say('en', '{a} {b}', { a: '{b} $&', b: 2 }), '{b} $& 2')
})

test('An error is in English for the agent and in the language of the panel for the user', () => {
  const error = new Fault('path.outside')
  assert.equal(error.message, parts.host.en['path.outside'])
  for (const language of languages) assert.equal(explain(error, language), parts.host[language]['path.outside'])
  const disk = Error('ENOSPC: no space')
  for (const language of languages) {
    assert.equal(explain(disk, language), say(language, 'error.other', { reason: 'ENOSPC: no space' }))
    assert.match(explain(disk, language), /ENOSPC: no space$/)
    // An error inside another one is in the same language.
    assert.ok(explain(new Fault('edit.unsaved', { reason: error }), language).endsWith(parts.host[language]['path.outside']))
  }
})

test('A command stops with one sentence in the language of the system, and an unknown error shows its place', t => {
  const home = mkdtempSync(join(tmpdir(), 'office-language-'))
  t.after(() => rmSync(home, { recursive: true, force: true }))
  const profile = join(home, 'profiles/desktop')
  mkdirSync(profile, { recursive: true })
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^(?:DSH_OFFICE_LANG|LC_ALL|LC_MESSAGES|LANG)$/i.test(name)))
  const run = (variables, manifest) => {
    writeFileSync(join(profile, 'package.json'), manifest)
    const { status, stderr } = spawnSync(process.execPath, [fileURLToPath(new URL('scripts/desktop.mjs', root)), '--remove'],
      { encoding: 'utf8', windowsHide: true, env: { ...env, ...variables, DSH_HOME: home } })
    assert.equal(status, 1)
    return stderr.trim()
  }
  const sentence = language => say(language, 'error.other', { reason: new Fault('desktop.none') })
  for (const [language, variables] of [
    ['zh', { LANG: 'zh_CN.UTF-8' }], ['en', { LANG: 'en_US.UTF-8' }], ['en', { LANG: 'fr_FR.UTF-8' }],
    ['en', { LC_ALL: 'C', LANG: 'zh_CN.UTF-8' }], ['zh', { LC_MESSAGES: 'zh_TW.UTF-8', LANG: 'en_US.UTF-8' }],
    ['zh', { DSH_OFFICE_LANG: 'zh', LC_ALL: 'en_US.UTF-8' }]
  ]) assert.equal(run(variables, '{}'), sentence(language), JSON.stringify(variables))
  assert.match(run({ LANG: 'en_US.UTF-8' }, 'no JSON'), /SyntaxError[^]*\n\s+at /)
})
