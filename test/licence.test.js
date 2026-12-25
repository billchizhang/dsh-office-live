import assert from 'node:assert/strict'
import test from 'node:test'
import { findings, origin } from '../scripts/licence.mjs'

const record = { fork: 'owner/fork', upstream: 'first/work', base: '0'.repeat(40), copyright: 'Copyright 2026 owner' }
const line = 'Changed in 2026 by the fork owner/fork'
const licence = 'Apache License\nVersion 2.0\n'
const notice = 'First Work\nCopyright 2026 First\n\nPart One\nApache License, Version 2.0\n\nPart Two\nApache License, Version 2.0\n'
const section = `\nModifications in the fork owner/fork\n${record.copyright}\nApache License, Version 2.0\n`

// Each case names only the files that differ from a good state.
function check({ base = {}, now = {}, moved = {}, drop = [], language }) {
  const before = new Map(Object.entries({ LICENSE: licence, NOTICE: notice, ...base }))
  const after = new Map(Object.entries({ LICENSE: licence, NOTICE: notice + section, ...now }))
  for (const file of drop) after.delete(file)
  return findings({ base: before, now: after, moved: new Map(Object.entries(moved)), record, language })
}
const brief = list => list.map(item => `${item.rule} ${item.file}`)

test('licence check: a good state has no finding', () => {
  assert.deepEqual(check({ base: { 'a.js': 'one\n' }, now: { 'a.js': `// ${line}\ntwo\n` } }), [])
})

test('licence check: a changed or missing licence is a finding', () => {
  assert.deepEqual(brief(check({ now: { LICENSE: licence.replace('2.0', '2.1') } })), ['licence LICENSE'])
  assert.deepEqual(brief(check({ drop: ['LICENSE'] })), ['licence LICENSE'])
})

test('licence check: a statement in the licence does not permit a change of it', () => {
  assert.deepEqual(brief(check({ now: { LICENSE: `${line}\n${licence}` } })), ['licence LICENSE'])
})

test('licence check: a removed line of the notice is a finding that names the line', () => {
  const list = check({ now: { NOTICE: notice.replace('Part One\n', '') + section } })
  assert.deepEqual(brief(list), ['notice NOTICE'])
  assert.match(list[0].text, /Part One/)
})

test('licence check: a removed line is found when the same text is in another place', () => {
  // The section of the fork has the same licence line, so a search for the text alone would pass.
  const list = check({ now: { NOTICE: notice.replace(/Apache License, Version 2.0\n$/, '') + section } })
  assert.deepEqual(brief(list), ['notice NOTICE'])
})

test('licence check: a different order of the notice is a finding', () => {
  const swapped = notice.replace('Part One', 'x').replace('Part Two', 'Part One').replace('x', 'Part Two')
  assert.deepEqual(brief(check({ now: { NOTICE: swapped + section } })), ['notice NOTICE'])
})

test('licence check: a missing notice file is a finding', () => {
  assert.deepEqual(brief(check({ drop: ['NOTICE'] })), ['notice NOTICE'])
})

test('licence check: the copyright line of the fork must be there, below all others', () => {
  assert.deepEqual(brief(check({ now: { NOTICE: notice } })), ['notice NOTICE'])
  assert.deepEqual(brief(check({ now: { NOTICE: `${record.copyright}\n${notice}` } })), ['notice NOTICE'])
})

test('licence check: a changed file with no statement is a finding in both languages', () => {
  for (const [language, words] of [['en', /^Add "Changed in/], ['zh', /[\u4e00-\u9fff].*Changed in/]]) {
    const list = check({ base: { 'host/a.js': 'one\n' }, now: { 'host/a.js': 'two\n' }, language })
    assert.deepEqual(brief(list), ['statement host/a.js'])
    assert.match(list[0].text, words)
  }
})

test('licence check: the statement counts only in the first 5 lines and for this fork', () => {
  const base = { 'a.js': 'one\n' }
  assert.deepEqual(check({ base, now: { 'a.js': `#!/usr/bin/env node\n// ${line}\ntwo\n` } }), [])
  assert.deepEqual(check({ base, now: { 'a.js': `1\n2\n3\n4\n// ${line}\n` } }), [])
  assert.deepEqual(brief(check({ base, now: { 'a.js': `1\n2\n3\n4\n5\n// ${line}\n` } })), ['statement a.js'])
  assert.deepEqual(brief(check({ base, now: { 'a.js': '// Changed in 2026 by the fork other/fork\n' } })), ['statement a.js'])
  assert.deepEqual(brief(check({ base, now: { 'a.js': `// ${line}-two\n` } })), ['statement a.js'])
})

test('licence check: a file with no comments must be named in the section of the fork', () => {
  const base = { 'package.json': '{}\n' }
  const now = { 'package.json': '{ "a": 1 }\n' }
  assert.deepEqual(brief(check({ base, now })), ['statement package.json'])
  assert.deepEqual(check({ base, now: { ...now, NOTICE: `${notice}${section}  package.json\n` } }), [])
  // A longer path is a different file, and a line above the section does not count.
  assert.deepEqual(brief(check({ base, now: { ...now, NOTICE: `${notice}${section}  sub/package.json\n` } })), ['statement package.json'])
  assert.deepEqual(brief(check({ base, now: { ...now, NOTICE: `package.json\n${notice}${section}` } })), ['statement package.json'])
})

test('licence check: Windows line endings are no change', () => {
  const crlf = text => text.replaceAll('\n', '\r\n')
  assert.deepEqual(check({ base: { 'a.js': 'one\n' }, now: { LICENSE: crlf(licence), NOTICE: crlf(notice + section), 'a.js': crlf('one\n') } }), [])
  assert.deepEqual(check({ base: { 'a.js': 'one\n' }, now: { 'a.js': crlf(`// ${line}\ntwo\n`) } }), [])
})

test('licence check: a new and a deleted file need no statement', () => {
  assert.deepEqual(check({ now: { 'new.js': 'one\n' } }), [])
  assert.deepEqual(check({ base: { 'old.js': 'one\n' } }), [])
})

test('licence check: a renamed file needs a statement only when its content changed', () => {
  const base = { 'old.js': 'one\n' }
  const moved = { 'new.js': 'old.js' }
  assert.deepEqual(check({ base, now: { 'new.js': 'one\n' }, moved }), [])
  assert.deepEqual(brief(check({ base, now: { 'new.js': 'two\n' }, moved })), ['statement new.js'])
})

test('licence check: a changed copy needs a statement when a new file took the old name', () => {
  const base = { 'README.md': 'text\n' }
  const moved = { 'README.zh.md': 'README.md' }
  const now = { 'README.md': `<!-- ${line} -->\nnew\n`, 'README.zh.md': 'text two\n' }
  assert.deepEqual(brief(check({ base, now, moved })), ['statement README.zh.md'])
  assert.deepEqual(check({ base, now: { ...now, 'README.zh.md': `<!-- ${line} -->\ntext two\n` }, moved }), [])
})

test('licence check: a Chinese document that moved to a name with ".zh." belongs to the old name, also when Git sees a new file', () => {
  assert.equal(origin({ state: 'A', old: 'docs/INSTALL.zh.md', file: 'docs/INSTALL.zh.md' }), 'docs/INSTALL.md')
  assert.equal(origin({ state: 'A', old: 'host/new.js', file: 'host/new.js' }), 'host/new.js')
  assert.equal(origin({ state: 'C', old: 'README.md', file: 'README.zh.md' }), 'README.md')
  assert.equal(origin({ state: 'R', old: 'a.md', file: 'b.zh.md' }), 'a.md')
})
