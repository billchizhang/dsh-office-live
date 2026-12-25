// Makes the example presentation for the checks of the review: 8 slides with a picture, a chart, a video, an animation,
// speaker notes, and a link from slide 1 to slide 6. All content is made up, and also the video comes from this code.
// Use: node scripts/review-deck.mjs <file.pptx>
import { realpathSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { crc32, deflateSync } from 'node:zlib'
import { strToU8, zipSync } from 'fflate'

const office = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const packages = 'http://schemas.openxmlformats.org/package/2006'
const drawing = 'http://schemas.openxmlformats.org/drawingml/2006'
const media2010 = 'http://schemas.microsoft.com/office/2007/relationships/media'
const p14 = 'http://schemas.microsoft.com/office/powerpoint/2010/main'
const type = 'application/vnd.openxmlformats-officedocument.'
const names = `xmlns:a="${drawing}/main" xmlns:r="${office}" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"`
const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
const date = new Date(2026, 0, 1)
const zip = parts => zipSync(Object.fromEntries(Object.entries(parts).map(([name, part]) =>
  [name, typeof part === 'string' ? strToU8(head + part) : part])), { mtime: date })

// Each entry is [type, target]. The ID is its number, from rId1.
const links = list => `<Relationships xmlns="${packages}/relationships">` + list.map(([kind, target], i) =>
  `<Relationship Id="rId${i + 1}" Type="${/^http/.test(kind) ? kind : office + '/' + kind}" Target="${target}"/>`).join('') + '</Relationships>'

const box = ([x, y, w, h], tag = 'a') => `<${tag}:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${w}" cy="${h}"/></${tag}:xfrm>`
const words = (text, style = '') => text.split('\n').map(line => `<a:p><a:r><a:rPr lang="en-US"${style}/><a:t>${line}</a:t></a:r></a:p>`).join('')
const shape = (id, name, { holder = '', place, text = '', style, link = '', fill = '', geometry = place && !holder }) =>
  `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${name}">${link}</p:cNvPr><p:cNvSpPr/><p:nvPr>${holder && `<p:ph ${holder}/>`}</p:nvPr></p:nvSpPr>` +
  `<p:spPr>${place ? box(place) : ''}${geometry ? '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>' : ''}${fill && `<a:solidFill><a:schemeClr val="${fill}"/></a:solidFill>`}</p:spPr>` +
  `<p:txBody><a:bodyPr/><a:lstStyle/>${text ? words(text, style) : '<a:p><a:endParaRPr lang="en-US"/></a:p>'}</p:txBody></p:sp>`
const title = (text, holder = 'type="title"') => shape(2, 'Title', { holder, text })
const body = text => shape(3, 'Text', { holder: 'idx="1"', text })
const tree = shapes => '<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/>' +
  `<a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>${shapes}</p:spTree>`
const colors = '<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>'
const slide = (shapes, more = '') => `<p:sld ${names}><p:cSld>${tree(shapes)}</p:cSld>${colors}${more}</p:sld>`
const picture = (id, name, place, image, extra = '', more = '') =>
  `<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="${name}" descr="${name}">${more}</p:cNvPr><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr>${extra}</p:nvPr></p:nvPicPr>` +
  `<p:blipFill><a:blip r:embed="${image}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>${box(place)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`

function png(width, height, color) {
  const chunk = (name, data) => {
    const out = Buffer.alloc(data.length + 12)
    out.writeUInt32BE(data.length)
    out.write(name, 4, 'latin1')
    out.set(data, 8)
    out.writeUInt32BE(crc32(out.subarray(4, data.length + 8)), data.length + 8)
    return out
  }
  const size = Buffer.alloc(13)
  size.writeUInt32BE(width)
  size.writeUInt32BE(height, 4)
  size.set([8, 2], 8)
  const rows = Buffer.alloc(height * (width * 3 + 1))
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) rows.set(color(x, y), y * (width * 3 + 1) + 1 + x * 3)
  return Uint8Array.from(Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), chunk('IHDR', size), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]))
}

// H.264 with raw samples (macroblock type I_PCM), so that it needs no encoder: a light bar moves to the right for 2 seconds.
function video() {
  const across = 8, down = 6, frames = 10, rate = 5
  const coded = (first, write) => {
    const bytes = [first]
    let bits = ''
    const flush = () => { for (; bits.length >= 8; bits = bits.slice(8)) bytes.push(parseInt(bits.slice(0, 8), 2)) }
    const put = (value, count) => { bits += value.toString(2).padStart(count, '0'); flush() }
    const number = value => put(value + 1, 2 * Math.floor(Math.log2(value + 1)) + 1)
    write({ put, number, raw: data => { if (bits) put(0, 8 - bits.length); for (const byte of data) bytes.push(byte) } })
    put(1, 1)
    if (bits) put(0, 8 - bits.length)
    // Two zero bytes and a small one look like the start of a unit, so a 3 goes between them.
    const safe = []
    for (const byte of bytes) {
      if (byte < 4 && safe.at(-1) === 0 && safe.at(-2) === 0) safe.push(3)
      safe.push(byte)
    }
    return Buffer.from(safe)
  }
  const sequence = coded(0x67, ({ put, number }) => {
    for (const byte of [66, 0xc0, 30]) put(byte, 8)
    for (const value of [0, 0, 2, 1]) number(value)
    put(0, 1)
    number(across - 1)
    number(down - 1)
    put(0b1100, 4)
  })
  const settings = coded(0x68, ({ put, number }) => {
    number(0)
    number(0)
    put(0, 2)
    for (const value of [0, 0, 0]) number(value)
    put(0, 3)
    for (const value of [0, 0, 0]) number(value)
    put(0, 3)
  })
  const box = (name, ...parts) => {
    const data = Buffer.concat(parts.map(part => typeof part === 'string' ? Buffer.from(part, 'latin1') : Buffer.from(part)))
    const size = Buffer.alloc(4)
    size.writeUInt32BE(data.length + 8)
    return Buffer.concat([size, Buffer.from(name, 'latin1'), data])
  }
  const long = (...values) => { const out = Buffer.alloc(values.length * 4); values.forEach((value, i) => out.writeUInt32BE(value, i * 4)); return out }
  const short = (...values) => { const out = Buffer.alloc(values.length * 2); values.forEach((value, i) => out.writeUInt16BE(value, i * 2)); return out }
  const samples = Array.from({ length: frames }, (_, frame) => {
    const unit = coded(0x65, ({ put, number, raw }) => {
      for (const value of [0, 7, 0]) number(value)
      put(0, 4)
      number(frame % 2)
      put(0, 2)
      number(0)
      for (let block = 0; block < across * down; block++) {
        number(25)
        raw([...Buffer.alloc(256, block % across === frame % across ? 210 : 70), ...Buffer.alloc(64, 150), ...Buffer.alloc(64, 100)])
      }
    })
    return Buffer.concat([long(unit.length), unit])
  })
  const matrix = long(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000)
  const time = frames * 1000 / rate, width = across * 16, height = down * 16
  const start = box('ftyp', 'isom', long(512), 'isomiso2avc1mp41')
  const entry = box('avc1', long(0), short(0, 1), Buffer.alloc(16), short(width, height), long(0x480000, 0x480000, 0), short(1), Buffer.alloc(32), short(24, 0xffff),
    box('avcC', [1, 66, 0xc0, 30, 0xff, 0xe1], short(sequence.length), sequence, [1], short(settings.length), settings))
  const table = box('stbl', box('stsd', long(0, 1), entry), box('stts', long(0, 1, frames, 1000 / rate)), box('stsc', long(0, 1, 1, frames, 1)),
    box('stsz', long(0, 0, frames, ...samples.map(sample => sample.length))), box('stco', long(0, 1, start.length + 8)))
  const track = box('trak', box('tkhd', long(3, 0, 0, 1, 0, time, 0, 0, 0, 0), matrix, long(width << 16, height << 16)),
    box('mdia', box('mdhd', long(0, 0, 0, 1000, time), short(0x55c4, 0)), box('hdlr', long(0, 0), 'vide', long(0, 0, 0), 'Video\0'),
      box('minf', box('vmhd', long(1, 0, 0)), box('dinf', box('dref', long(0, 1), box('url ', long(1)))), table)))
  const header = box('mvhd', long(0, 0, 0, 1000, time, 0x10000, 0x1000000, 0, 0), matrix, long(0, 0, 0, 0, 0, 0, 2))
  return Uint8Array.from(Buffer.concat([start, box('mdat', ...samples), box('moov', header, track)]))
}

const plants = [['Herbs', 12], ['Roses', 7], ['Ferns', 18]]

const sheet = () => zip({
  '[Content_Types].xml': `<Types xmlns="${packages}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/xl/workbook.xml" ContentType="${type}spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${type}spreadsheetml.worksheet+xml"/></Types>`,
  '_rels/.rels': links([['officeDocument', 'xl/workbook.xml']]),
  'xl/workbook.xml': `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${office}"><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>`,
  'xl/_rels/workbook.xml.rels': links([['worksheet', 'worksheets/sheet1.xml']]),
  'xl/worksheets/sheet1.xml': '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' + [['Plant', 'Beds'], ...plants].map(([name, beds], i) =>
    `<row r="${i + 1}"><c r="A${i + 1}" t="inlineStr"><is><t>${name}</t></is></c>${i ? `<c r="B${i + 1}"><v>${beds}</v></c>` : `<c r="B1" t="inlineStr"><is><t>${beds}</t></is></c>`}</row>`).join('') + '</sheetData></worksheet>'
})

const points = (kind, values) => `<c:${kind}Cache>${kind === 'num' ? '<c:formatCode>General</c:formatCode>' : ''}<c:ptCount val="${values.length}"/>` +
  values.map((value, i) => `<c:pt idx="${i}"><c:v>${value}</c:v></c:pt>`).join('') + `</c:${kind}Cache>`
const axis = (kind, id, other, place, more) => `<c:${kind}Ax><c:axId val="${id}"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="${place}"/>` +
  `<c:majorTickMark val="out"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:crossAx val="${other}"/><c:crosses val="autoZero"/>${more}</c:${kind}Ax>`
const chart = () => `<c:chartSpace xmlns:c="${drawing}/chart" xmlns:a="${drawing}/main" xmlns:r="${office}"><c:chart><c:autoTitleDeleted val="1"/><c:plotArea><c:layout/>` +
  '<c:barChart><c:barDir val="col"/><c:grouping val="clustered"/><c:varyColors val="0"/><c:ser><c:idx val="0"/><c:order val="0"/>' +
  `<c:tx><c:strRef><c:f>Sheet1!$B$1</c:f>${points('str', ['Beds'])}</c:strRef></c:tx><c:invertIfNegative val="0"/>` +
  `<c:cat><c:strRef><c:f>Sheet1!$A$2:$A$4</c:f>${points('str', plants.map(([name]) => name))}</c:strRef></c:cat>` +
  `<c:val><c:numRef><c:f>Sheet1!$B$2:$B$4</c:f>${points('num', plants.map(([, beds]) => beds))}</c:numRef></c:val></c:ser>` +
  '<c:gapWidth val="150"/><c:axId val="111111111"/><c:axId val="222222222"/></c:barChart>' +
  axis('cat', 111111111, 222222222, 'b', '<c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/>') +
  axis('val', 222222222, 111111111, 'l', '<c:crossBetween val="between"/>') +
  '</c:plotArea><c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart><c:externalData r:id="rId1"><c:autoUpdate val="0"/></c:externalData></c:chartSpace>'

// The element comes in with a fade after a click.
const fade = id => {
  const set = '<p:set><p:cBhvr><p:cTn id="6" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn>' +
    `<p:tgtEl><p:spTgt spid="${id}"/></p:tgtEl><p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="visible"/></p:to></p:set>`
  const effect = `<p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="7" dur="500"/><p:tgtEl><p:spTgt spid="${id}"/></p:tgtEl></p:cBhvr></p:animEffect>`
  const step = (number, delay, content, more = '') => `<p:par><p:cTn id="${number}"${more} fill="hold"><p:stCondLst><p:cond delay="${delay}"/></p:stCondLst><p:childTnLst>${content}</p:childTnLst></p:cTn></p:par>`
  const click = step(3, 'indefinite', step(4, 0, step(5, 0, set + effect, ' presetID="10" presetClass="entr" presetSubtype="0"').replace('fill="hold"', 'fill="hold" grpId="0" nodeType="clickEffect"')))
  return '<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst><p:seq concurrent="1" nextAc="seek">' +
    `<p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>${click}</p:childTnLst></p:cTn>` +
    '<p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst><p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst>' +
    `</p:seq></p:childTnLst></p:cTn></p:par></p:tnLst><p:bldLst><p:bldP spid="${id}" grpId="0"/></p:bldLst></p:timing>`
}

function theme(name) {
  const fill = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>'
  const line = width => `<a:ln w="${width}">${fill}<a:prstDash val="solid"/></a:ln>`
  const plain = '<a:effectStyle><a:effectLst/></a:effectStyle>'
  const color = Object.entries({ dk1: '1F2A2E', lt1: 'FFFFFF', dk2: '24504A', lt2: 'EEF3EE', accent1: '2F7D6B', accent2: 'D98E3F', accent3: '7A9E48', accent4: '4B7FB0', accent5: 'B5563C', accent6: '8A6FA8', hlink: '1B6FA8', folHlink: '6B5B95' })
    .map(([slot, value]) => `<a:${slot}><a:srgbClr val="${value}"/></a:${slot}>`).join('')
  const font = slot => `<a:${slot}Font><a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/></a:${slot}Font>`
  return `<a:theme xmlns:a="${drawing}/main" name="${name}"><a:themeElements><a:clrScheme name="${name}">${color}</a:clrScheme><a:fontScheme name="${name}">${font('major')}${font('minor')}</a:fontScheme>` +
    `<a:fmtScheme name="${name}"><a:fillStyleLst>${fill.repeat(3)}</a:fillStyleLst><a:lnStyleLst>${line(6350)}${line(12700)}${line(19050)}</a:lnStyleLst>` +
    `<a:effectStyleLst>${plain.repeat(3)}</a:effectStyleLst><a:bgFillStyleLst>${fill.repeat(3)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`
}

const map = '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>'
const back = '<p:bg><p:bgRef idx="1001"><a:schemeClr val="bg1"/></p:bgRef></p:bg>'
const places = { title: [838200, 365125, 10515600, 1325563], body: [838200, 1825625, 10515600, 4351338], half: [838200, 1825625, 5029200, 3771900] }
const layout = (kind, name, shapes) => `<p:sldLayout ${names} type="${kind}" preserve="1"><p:cSld name="${name}">${tree(shapes)}</p:cSld>${colors}</p:sldLayout>`
const master = () => {
  const style = (tag, size) => `<p:${tag}><a:lvl1pPr algn="l"><a:defRPr sz="${size}"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="+mn-lt"/></a:defRPr></a:lvl1pPr></p:${tag}>`
  return `<p:sldMaster ${names}><p:cSld>${back}${tree(shape(2, 'Title', { holder: 'type="title"', place: places.title, geometry: true, text: 'Title' }) +
    shape(3, 'Text', { holder: 'type="body" idx="1"', place: places.body, geometry: true, text: 'Text' }))}</p:cSld>${map}` +
    `<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/><p:sldLayoutId id="2147483650" r:id="rId2"/></p:sldLayoutIdLst><p:txStyles>${style('titleStyle', 4000)}${style('bodyStyle', 2400)}${style('otherStyle', 1800)}</p:txStyles></p:sldMaster>`
}
const image = id => `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Slide Image"/><p:cNvSpPr><a:spLocks noGrp="1" noRot="1" noChangeAspect="1"/></p:cNvSpPr><p:nvPr><p:ph type="sldImg"/></p:nvPr></p:nvSpPr>`

// Each slide: its content, the parts it links to after its layout, and which of the two layouts it has.
function slides() {
  const jump = `<a:hlinkClick r:id="rId2" action="ppaction://hlinksldjump"/>`
  const guid = `<a:extLst><a:ext uri="{FF2B5EF4-FFF2-40B4-BE49-F238E27FC236}"><a16:creationId xmlns:a16="http://schemas.microsoft.com/office/drawing/2014/main" id="{5A3C1E70-1111-4222-8333-444455556666}"/></a:ext></a:extLst>`
  const film = `<a:videoFile r:link="rId3"/><p:extLst><p:ext uri="{DAA4B4D4-6D71-4841-9C94-3DE7FCFB9230}"><p14:media xmlns:p14="${p14}" r:embed="rId4"/></p:ext></p:extLst>`
  const frame = `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="4" name="Chart of the beds"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr>${box(places.body, 'p')}` +
    `<a:graphic><a:graphicData uri="${drawing}/chart"><c:chart xmlns:c="${drawing}/chart" r:id="rId2"/></a:graphicData></a:graphic></p:graphicFrame>`
  return [
    [1, title('Harbor Garden', 'type="ctrTitle"') + shape(3, 'Subtitle', { holder: 'type="subTitle" idx="1"', text: 'A made-up plan for a small park' }) +
      shape(4, 'Link to the opening', { place: [838200, 5638800, 3200400, 609600], text: 'Go to the opening day', link: jump, fill: 'accent1', style: ' sz="1600"' }), '', [['slide', 'slide6.xml']]],
    [2, title('The place') + picture(4, 'Picture of the garden', places.half, 'rId2', '', guid), '', [['image', '../media/image1.png']]],
    [2, title('Who helps') + body('Neighbors plant the beds.\nA school waters them.'), '', [['notesSlide', '../notesSlides/notesSlide1.xml']]],
    [2, title('Beds for each plant') + frame, '', [['chart', '../charts/chart1.xml']]],
    [2, title('A short film') + picture(4, 'Film of the garden', [838200, 1825625, 4876800, 3657600], 'rId2', film), '',
      [['image', '../media/image2.png'], ['video', '../media/media1.mp4'], [media2010, '../media/media1.mp4']]],
    [2, title('Opening day') + shape(4, 'Invitation', { place: [838200, 2286000, 6400800, 1371600], text: 'Everybody is invited on the first Sunday in May.', fill: 'accent2', style: ' sz="2400"' }), fade(4), []],
    [2, title('Costs') + body('Soil and seeds: 1,200\nTools: 800'), '', []],
    [2, title('Thank you') + picture(4, 'The same picture', [6400800, 1825625, 4114800, 3086100], 'rId2'), '<p:transition><p:fade/></p:transition>', [['image', '../media/image1.png']]]
  ]
}

export function reviewDeck() {
  const list = slides()
  const parts = {
    '_rels/.rels': links([['officeDocument', 'ppt/presentation.xml'], [packages + '/relationships/metadata/core-properties', 'docProps/core.xml'], ['extended-properties', 'docProps/app.xml']]),
    'docProps/core.xml': `<cp:coreProperties xmlns:cp="${packages}/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Harbor Garden</dc:title><dc:creator>Example</dc:creator></cp:coreProperties>`,
    'docProps/app.xml': `<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Example</Application><Slides>${list.length}</Slides></Properties>`,
    'ppt/presentation.xml': `<p:presentation ${names}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:notesMasterIdLst><p:notesMasterId r:id="rId2"/></p:notesMasterIdLst>` +
      `<p:sldIdLst>${list.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${6 + i}"/>`).join('')}</p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`,
    'ppt/_rels/presentation.xml.rels': links([['slideMaster', 'slideMasters/slideMaster1.xml'], ['notesMaster', 'notesMasters/notesMaster1.xml'], ['theme', 'theme/theme1.xml'],
      ['presProps', 'presProps.xml'], ['tableStyles', 'tableStyles.xml'], ...list.map((_, i) => ['slide', `slides/slide${i + 1}.xml`])]),
    'ppt/presProps.xml': `<p:presentationPr ${names}/>`,
    'ppt/tableStyles.xml': `<a:tblStyleLst xmlns:a="${drawing}/main" def="{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}"/>`,
    'ppt/theme/theme1.xml': theme('Harbor'),
    'ppt/theme/theme2.xml': theme('Harbor notes'),
    'ppt/slideMasters/slideMaster1.xml': master(),
    'ppt/slideMasters/_rels/slideMaster1.xml.rels': links([['slideLayout', '../slideLayouts/slideLayout1.xml'], ['slideLayout', '../slideLayouts/slideLayout2.xml'], ['theme', '../theme/theme1.xml']]),
    'ppt/slideLayouts/slideLayout1.xml': layout('title', 'First slide', shape(2, 'Title', { holder: 'type="ctrTitle"', place: [838200, 1122363, 10515600, 2387600], geometry: true, text: 'Title' }) +
      shape(3, 'Subtitle', { holder: 'type="subTitle" idx="1"', place: [838200, 3602038, 10515600, 1655762], geometry: true, text: 'Subtitle' })),
    'ppt/slideLayouts/slideLayout2.xml': layout('obj', 'Title and content', shape(2, 'Title', { holder: 'type="title"', text: 'Title' }) + shape(3, 'Content', { holder: 'idx="1"', text: 'Content' })),
    'ppt/notesMasters/notesMaster1.xml': `<p:notesMaster ${names}><p:cSld>${back}${tree(image(2) + `<p:spPr>${box([685800, 1143000, 5486400, 3086100])}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:sp>` +
      shape(3, 'Notes', { holder: 'type="body" idx="1"', place: [685800, 4400550, 5486400, 3600450], geometry: true, text: 'Notes' }))}</p:cSld>${map}</p:notesMaster>`,
    'ppt/notesMasters/_rels/notesMaster1.xml.rels': links([['theme', '../theme/theme2.xml']]),
    'ppt/notesSlides/notesSlide1.xml': `<p:notes ${names}><p:cSld>${tree(image(2) + '<p:spPr/></p:sp>' + shape(3, 'Notes', { holder: 'type="body" idx="1"', text: 'Say thank you to the school first.' }))}</p:cSld>${colors}</p:notes>`,
    'ppt/notesSlides/_rels/notesSlide1.xml.rels': links([['notesMaster', '../notesMasters/notesMaster1.xml'], ['slide', '../slides/slide3.xml']]),
    'ppt/charts/chart1.xml': chart(),
    'ppt/charts/_rels/chart1.xml.rels': links([['package', '../embeddings/Microsoft_Excel_Sheet1.xlsx']]),
    'ppt/embeddings/Microsoft_Excel_Sheet1.xlsx': sheet(),
    'ppt/media/image1.png': png(320, 240, (x, y) => y < 140 ? [150, 200, 225] : (x >> 4) % 2 ? [70, 140, 80] : [90, 165, 95]),
    'ppt/media/image2.png': png(128, 96, () => [60, 90, 85]),
    'ppt/media/media1.mp4': video()
  }
  for (const number of [1, 2]) parts[`ppt/slideLayouts/_rels/slideLayout${number}.xml.rels`] = links([['slideMaster', '../slideMasters/slideMaster1.xml']])
  list.forEach(([kind, shapes, more, targets], i) => {
    parts[`ppt/slides/slide${i + 1}.xml`] = slide(shapes, more)
    parts[`ppt/slides/_rels/slide${i + 1}.xml.rels`] = links([['slideLayout', `../slideLayouts/slideLayout${kind}.xml`], ...targets])
  })
  const kinds = { presentation: 'presentation.main', presProps: 'presProps', tableStyles: 'tableStyles', slideMaster: 'slideMaster', slideLayout: 'slideLayout', slide: 'slide', notesMaster: 'notesMaster', notesSlide: 'notesSlide' }
  const typeOf = name => {
    const kind = /([a-zA-Z]+)\d*\.xml$/.exec(name)[1]
    if (kinds[kind]) return type + 'presentationml.' + kinds[kind] + '+xml'
    if (kind === 'core') return 'application/vnd.openxmlformats-package.core-properties+xml'
    return type + { app: 'extended-properties', theme: 'theme', chart: 'drawingml.chart' }[kind] + '+xml'
  }
  const defaults = { rels: 'application/vnd.openxmlformats-package.relationships+xml', xml: 'application/xml', png: 'image/png', mp4: 'video/mp4', xlsx: type + 'spreadsheetml.sheet' }
  const types = `<Types xmlns="${packages}/content-types">` + Object.entries(defaults).map(([extension, value]) => `<Default Extension="${extension}" ContentType="${value}"/>`).join('') +
    Object.keys(parts).filter(name => name.endsWith('.xml')).map(name => `<Override PartName="/${name}" ContentType="${typeOf(name)}"/>`).join('') + '</Types>'
  return zip({ '[Content_Types].xml': types, ...parts })
}

if (process.argv[1] && process.argv[2] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) writeFileSync(process.argv[2], reviewDeck())
