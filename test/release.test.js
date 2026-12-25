// Keeps the version, the names, and the links of a release from source correct:
// specs/006-source-release/contracts/release.md
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { panel } from './panel.js'

const root = new URL('../', import.meta.url)
const read = file => readFileSync(new URL(file, root), 'utf8')
const json = file => JSON.parse(read(file))
const data = json('package.json')
const { fork, upstream } = json('scripts/fork.json')
const name = 'DSH MS Office Editor'
const inside = 'dsh-office-live'
const readmes = ['README.md', 'README.zh.md']
const guides = ['docs/INSTALL.md', 'docs/INSTALL.zh.md']
const logs = ['CHANGELOG.md', 'CHANGELOG.zh.md']
// Both languages say the same, so each rule has one form for each.
const based = { en: /based on DSH Office Live/i, zh: /基于 DSH Office Live/ }
const languageOf = file => file.includes('zh') ? 'zh' : 'en'
const count = (text, part) => text.split(part).length - 1

test('The version is the same in each place', () => {
  const { version } = data
  assert.match(version, /^\d+\.\d+\.\d+$/)
  const lock = json('package-lock.json')
  assert.deepEqual([lock.version, lock.packages[''].version], [version, version], 'package-lock.json')
  assert.deepEqual([...read('host/runtime.js').matchAll(/clientInfo: \{ name: '([^']+)', version: '([^']+)' \}/g)].map(([, ...found]) => found),
    [[inside, version]], 'host/runtime.js')
  for (const file of readmes) assert.match(read(file), RegExp(`\\*\\*(?:Version|版本) ${version.replaceAll('.', '\\.')}\\*\\*`), file)
  for (const file of guides) {
    // The commands for an installation, an update, and the way back name one folder and one tag for each version.
    const used = [...read(file).matchAll(/--branch v(\S+) \S+ dsh-office-live-(\S+)/g)]
    assert.ok(used.length >= 2, file + ' has the command for each system')
    for (const [line, tag, folder] of used) assert.deepEqual([tag, folder], [version, version], file + ': ' + line)
  }
  for (const file of logs) assert.match(read(file), RegExp(`^[^]*?\\n## v${version.replaceAll('.', '\\.')} · (?:\\d{4}-\\d\\d-\\d\\d|not marked yet|尚未标记)\\n`), file)
  for (const file of logs) assert.equal(/\n## v(\S+)/.exec(read(file))[1], version, file + ': the first entry')
})

test('The entry of the change log names the editor and the tested versions', () => {
  const { genOffice } = json('scripts/upstream.json')
  for (const file of logs) {
    const entry = read(file).split('\n## v')[1]
    for (const words of [genOffice, /DeepSeek Harness \| \S*0\.3\.0-rc\.4/, /macOS \| 27\.2\.1/, /Windows x64 \| \S/]) {
      assert.ok(words.test ? words.test(entry) : entry.includes(words), file + ': ' + words)
    }
  }
})

test('The package of the first author keeps its version', () => {
  for (const file of ['docs/OFFLINE.txt', 'docs/OFFLINE.zh.txt']) assert.match(read(file), /^DSH Office Live v0\.4\.0/, file)
})

test('The public name and the origin are in each place that a user sees', async t => {
  for (const file of readmes) {
    assert.match(read(file), RegExp('^# ' + name + '$', 'm'), file)
    assert.match(read(file), based[languageOf(file)], file)
    assert.ok(read(file).includes(`](https://github.com/${upstream})`), file + ' has no link to the first author')
  }
  for (const file of readdirSync(new URL('locale/', root))) {
    const { title, description } = json('locale/' + file).meta
    assert.equal(title, name, file)
    assert.match(description, based[languageOf(file)], file)
  }
  const [english, chinese] = data.description.split(' / ')
  assert.ok(english.startsWith(name) && based.en.test(english), 'package.json: ' + english)
  assert.ok(chinese.startsWith(name) && based.zh.test(chinese), 'package.json: ' + chinese)
  const it = await panel()
  t.after(() => it.stop())
  for (const [language, texts] of Object.entries(it.locale.names.get(inside))) {
    assert.ok(texts['panel.name'].startsWith(name) && based[language].test(texts['panel.name']), 'panel: ' + language)
  }
})

// Settings, older versions, and templates find their place through this name.
test('The internal name stays', () => {
  assert.equal(data.name, inside)
  assert.match(read('client.js'), /load\(\{\n {2}id: 'dsh-office-live',/)
  assert.match(read('client.js'), /fetch\('\/dsh-office-live\/api'/)
  assert.match(read('host/index.js'), /export const name = 'dsh-office-live'/)
  assert.match(read('scripts/desktop.mjs'), /const name = 'dsh-office-live'/)
  assert.ok(read('cordis.patch.yml').includes(inside))
})

test('A link leads to the fork, except for the credit and the releases of the first author', () => {
  const there = 'https://github.com/' + upstream
  assert.deepEqual([data.repository.url, data.homepage, data.bugs], [`git+https://github.com/${fork}.git`, `https://github.com/${fork}#readme`, undefined])
  for (const file of [...readmes, ...guides, ...logs, 'CONTRIBUTING.md', 'CONTRIBUTING.zh.md']) {
    const text = read(file)
    // From 0.5.0 on, an entry of the change log is about the fork.
    const own = logs.includes(file) ? text.slice(0, text.indexOf('\n## v0.4.0')) : text
    const wrong = [...own.matchAll(RegExp(there.replaceAll('.', '\\.') + '[^)\\s]*', 'g'))].map(([link]) => link.slice(there.length))
      .filter(link => link !== '' && !/^\/releases(?:$|\/tag\/v0\.[34]\.\d+$|\/download\/v0\.[34]\.\d+\/)/.test(link))
    assert.deepEqual(wrong, [], file)
    for (const [, address] of text.matchAll(/git clone (?:--\S+ \S+ )?(\S+)/g)) assert.equal(address, `https://github.com/${fork}.git`, file)
    assert.equal(count(text, there + '/issues'), 0, file + ' sends problems to the first author')
  }
})

test('Both README files say what the repository is and what it is not', () => {
  const said = {
    en: { 'source code only': /source code only/i, 'own use': /maintains? it for their own use/i, 'no promise of support': /no promise of support/i,
      'problems of the fork': /do not report a problem of this fork to the first author/i, 'tool port': /tool port[^\n]*no password/i,
      'package without the functions of the fork': /package[^\n]*does not have the functions of this fork/i },
    zh: { 'source code only': /只提供源代码/, 'own use': /维护者自用/, 'no promise of support': /不承诺提供支持/,
      'problems of the fork': /请不要向原作者报告本分支的问题/, 'tool port': /工具端口[^\n]*没有设置密码/,
      'package without the functions of the fork': /离线包[^\n]*不包含本分支的功能/ }
  }
  for (const file of readmes) for (const [what, words] of Object.entries(said[languageOf(file)])) assert.match(read(file), words, file + ': ' + what)
})

test('NOTICE names each patch from KnowWork and each change of the fork in the editor', () => {
  const section = read('NOTICE').split('Modifications in the fork')[1]
  const parts = [...json('scripts/upstream.json').patches.map(({ name }) => name), 'scripts/word-blocks.patch',
    ...readdirSync(new URL('scripts/', root)).filter(file => /^dsh-.*\.tsx?$/.test(file)).map(file => 'scripts/' + file)]
  assert.equal(parts.length, 11)
  for (const part of parts) assert.ok(section.includes(part), part)
  assert.match(read('NOTICE'), /Anyone distributing a compiled runtime must also review and include the\napplicable notices/)
})

test('Each picture and each file that a document links to is there, and the English README has English pictures', () => {
  for (const file of [...readmes, ...guides, ...logs, 'CONTRIBUTING.md', 'CONTRIBUTING.zh.md']) {
    for (const [, target] of read(file).matchAll(/\]\((?!https?:)([^)#\s]+)/g)) assert.ok(existsSync(new URL(target, new URL(file, root))), file + ' → ' + target)
  }
  const pictures = [...read('README.md').matchAll(/!\[[^\]]+\]\(([^)]+)\)/g)].map(([, target]) => target)
  assert.ok(pictures.length >= 3 && pictures.every(target => target.startsWith('docs/images/en/')), pictures.join())
})
