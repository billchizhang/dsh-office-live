// Changes to a made-up presentation for the tests, as the editor makes them. `reviewDeck` makes the file.
import assert from 'node:assert/strict'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { reviewDeck } from '../scripts/review-deck.mjs'

// The slides have the numbers 256 to 263. Slide 1 leads to slide 6, slide 2 and slide 8 show the same picture, slide 3 has
// notes, slide 4 a chart with its worksheet, slide 5 a film, and slide 6 an animation.
export const example = Buffer.from(reviewDeck())
export const main = 'ppt/presentation.xml', mainLinks = 'ppt/_rels/presentation.xml.rels', types = '[Content_Types].xml'
export const relations = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/'
export const linksOf = name => name.replace(/([^/]*)$/, '_rels/$1.rels')
export const slideAt = number => `ppt/slides/slide${number}.xml`

// Changes a copy of a presentation the way the editor does: it keeps the bytes of each other part.
export function change(bytes, ...steps) {
  const parts = unzipSync(bytes)
  for (const step of steps) step(parts)
  return Buffer.from(zipSync(parts))
}
export const put = (name, content) => parts => { parts[name] = typeof content === 'string' ? strToU8(content) : content }
export const edit = (name, from, to) => parts => {
  const text = strFromU8(parts[name])
  assert.notEqual(text.replace(from, to), text, name + ' has no ' + from)
  parts[name] = strToU8(text.replace(from, to))
}
export const remove = name => parts => { delete parts[name] }
export const link = (name, id, kind, target) => parts => {
  parts[linksOf(name)] ??= strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>')
  edit(linksOf(name), '</Relationships>', `<Relationship Id="${id}" Type="${relations}${kind}" Target="${target}"/></Relationships>`)(parts)
}
export const kindOf = (name, kind) => edit(types, '</Types>', `<Override PartName="/${name}" ContentType="application/vnd.openxmlformats-officedocument.presentationml.${kind}+xml"/></Types>`)
export const title = (number, text) => edit(slideAt(number), /<a:t>[^<]*<\/a:t>/, `<a:t>${text}</a:t>`)
export const order = (...ids) => parts => {
  const text = strFromU8(parts[main]), tags = Object.fromEntries([...text.matchAll(/<p:sldId id="(\d+)"[^>]*>/g)].map(([tag, id]) => [id, tag]))
  parts[main] = strToU8(text.replace(/<p:sldIdLst>.*<\/p:sldIdLst>/, `<p:sldIdLst>${ids.map(id => tags[id]).join('')}</p:sldIdLst>`))
}
export const drop = number => parts => {
  const own = strFromU8(parts[mainLinks]).match(RegExp(`<Relationship Id="(\\w+)"[^>]*slides/slide${number}\\.xml"/>`))
  edit(mainLinks, own[0], '')(parts)
  edit(main, RegExp(`<p:sldId id="\\d+" r:id="${own[1]}"/>`), '')(parts)
  edit(types, RegExp(`<Override PartName="/ppt/slides/slide${number}\\.xml"[^>]*>`), '')(parts)
  remove(slideAt(number))(parts)
  remove(linksOf(slideAt(number)))(parts)
}
// A new slide behind another one, with the content of slide 7.
export const add = (number, id, behind, text = 'New') => parts => {
  put(slideAt(number), unzipSync(example)[slideAt(7)])(parts)
  put(linksOf(slideAt(number)), unzipSync(example)[linksOf(slideAt(7))])(parts)
  title(number, text)(parts)
  kindOf(slideAt(number), 'slide')(parts)
  link(main, 'rId' + (100 + number), 'slide', `slides/slide${number}.xml`)(parts)
  edit(main, RegExp(`(<p:sldId id="${behind}"[^>]*>)`), `$1<p:sldId id="${id}" r:id="rId${100 + number}"/>`)(parts)
}
export const picture = Uint8Array.from([137, 80, 78, 71, 1, 2, 3])
export const sections = (...list) => edit(main, /(?:<p:extLst>.*<\/p:extLst>)?<\/p:presentation>/, '<p:extLst><p:ext uri="{521415D9-36F7-43E2-AB2F-B90AF26B5E84}"><p14:sectionLst xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main">' +
  list.map(([name, ...ids], i) => `<p14:section name="${name}" id="{00000000-0000-0000-0000-00000000000${i}}"><p14:sldIdLst>${ids.map(id => `<p14:sldId id="${id}"/>`).join('')}</p14:sldIdLst></p14:section>`).join('') +
  '</p14:sectionLst></p:ext></p:extLst></p:presentation>')

/** The first text of each slide, in the order of the slides. */
export function titles(bytes) {
  const parts = unzipSync(bytes), links = strFromU8(parts[mainLinks])
  return [...strFromU8(parts[main]).matchAll(/<p:sldId id="\d+" r:id="(\w+)"/g)].map(([, id]) => {
    const [tag] = RegExp(`<Relationship [^>]*Id="${id}"[^>]*>`).exec(links)
    return /<a:t>([^<]*)/.exec(strFromU8(parts['ppt/' + / Target="([^"]*)"/.exec(tag)[1]]))?.[1] ?? ''
  })
}
