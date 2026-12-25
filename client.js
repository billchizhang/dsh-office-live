// Changed in 2026 by the fork billchizhang/dsh-office-live
window.__ModuleLoader__.load({
  id: 'dsh-office-live',
  factory(require) {
    const React = require('react')
    const { createElement: h, useState, useRef, useEffect } = React
    const id = 'dsh-office-live'
    // The texts of the panel. Each language is one block, and all blocks have the same keys. DeepSeek Harness finds the
    // text for its active language, and English for a language with no block.
    const texts = {
      // Most of these are translations of the Chinese texts of the first author.
      en: {
        'service.none': 'Cannot connect to the DSH Office service ({status})',
        'list.loading': 'Loading…',
        'list.comma': ', ',
        'list.semicolon': '; ',

        'panel.open': 'Open Office in the right sidebar',
        'panel.files': 'Word, Excel, PowerPoint',
        'close.confirm': 'The current content is not saved. Close it anyway?',
        'close.cancelled': 'The file stays open',

        'files.up': 'Up',
        'files.title': 'Workspace files',
        'files.refresh': 'Refresh',
        'files.search': 'Search the files and folders at this level',
        'files.nomatch': 'No matching files',
        'files.empty': 'This folder has no Word, Excel, or PowerPoint files.',
        'files.folder': 'Folder',

        'templates.back': 'Back',
        'templates.new': 'New from template',
        'templates.library': 'Templates on this computer',
        'templates.working': 'Working…',
        'templates.import': 'Import templates',
        'templates.large': 'Select a template of at most 32 MB.',
        'templates.failed': 'The template was not imported',
        'templates.hint': 'Select a template to create a copy in the current folder. Word and PowerPoint files of at most 32 MB are possible. The templates stay on this computer, and you can use them in all workspaces.',
        'templates.empty': 'There are no templates yet. Click "Import templates" to add one or more.',
        'templates.use': 'Use template',
        'templates.target': 'The new file goes to {folder}. The template stays as it is.',
        'templates.root': 'the main folder of the workspace',
        'templates.name': 'Name of the new file (.{kind})',
        'templates.mark': '-new',
        'templates.field': 'Leave this empty to keep the placeholder',
        'templates.plain': 'This template has no placeholders. The new file keeps all example content. You can edit it in the right sidebar or ask the AI to rewrite it.',
        'templates.creating': 'Creating…',
        'templates.create': 'Create and open',

        'editor.title': 'Office editor',
        'editor.starting': 'Starting GenOffice…',
        'editor.lost': 'The connection to the editor was lost. Connect again.',
        'editor.reconnect': 'Connect again',
        'editor.save': 'Save',
        'state.saving': 'Saving…',
        'state.changing': 'Changing…',
        'state.conflict': 'Version conflict',
        'state.dirty': 'Not saved',
        'state.saved': 'Saved',
        'state.open': 'Open',
        'state.connecting': 'Connecting…',

        'history.title': 'Versions',
        'history.limit': 'Older versions · at most 20 are kept',
        'history.close': 'Close',
        'history.empty': 'There are no older versions yet. After you change and save the file, you can get its earlier content back here.',
        'history.current': 'Current version',
        'history.restore': 'Restore',
        'history.confirm': 'Restore the version from {time}? The current content is kept under "Versions".',

        'conflict.text': 'The original file has changed outside the panel. Your current edits are still here.',
        'conflict.copy': 'Save a copy',
        'conflict.keep': 'Keep my version',
        'conflict.overwrite': 'Write your content to the original file? The outside version is kept under "Versions".',
        'conflict.load': 'Load the version on the disk',
        'conflict.replace': 'Load the version from the disk? Your current content is kept under "Versions".',

        'notice.close': 'OK',
        'notice.copied': 'Saved as {file}',
        'notice.kept': 'Your edits were kept. The version from the disk is under "Versions".',
        'notice.restored': 'The version was restored. Your previous content is under "Versions".',
        'notice.loaded': 'The latest version on the disk was loaded.',
        'notice.busy': 'A change is not finished. Try again in a moment.',
        'notice.fits': 'The text fits the request already. Nothing was changed.',
        'notice.silent': 'The editor did not confirm the change. Check the document, and then try again.',
        'notice.polished': 'The text was rewritten and saved. You can see the changes under "Review".',
        'notice.unsaved': 'The rewrite was applied. Check if the file is saved.',
        'notice.same': 'The selected text needs no change.',

        'quick.cells.one': 'Changed {count} cell and saved the file{skipped}.',
        'quick.cells.other': 'Changed {count} cells and saved the file{skipped}.',
        'quick.boxes.one': 'Changed {count} text box and saved the file{skipped}.',
        'quick.boxes.other': 'Changed {count} text boxes and saved the file{skipped}.',
        'quick.skipped.one': ', {count} item was skipped',
        'quick.skipped.other': ', {count} items were skipped',

        'selection.hidden': 'The selection has hidden text. Select a smaller part.',
        'selection.empty': 'Select body text that is not deleted.',
        'selection.large': 'Select a smaller part. At most 4,000 characters and 40 paragraphs are possible at a time.',
        'selection.changed': 'The document or the selection changed in the meantime. Your edits were kept. Select the text again.',
        'selection.invalid': 'The number or the form of the paragraphs does not fit. Nothing was changed.',
        'selection.failed': 'The change cannot be applied to this selection.',

        'busy.label': 'The AI is changing this',
        'input.busy': 'The message box is busy. Try again in a moment.',
        'input.failed': 'The selection was not added. Try again in a moment.',
        'input.added': 'The selection was added to your draft. Check it, and then send it.',

        'prompt.edit': 'Use the Office tools to change "{file}" in the right sidebar directly. {place}.',
        'prompt.word': 'Use the Office tools to change "{file}" in the right sidebar directly. {place}. Keep the tracked changes.',
        'prompt.quote': 'Text of the selection: {text}',
        'place.file': 'The whole file',
        'place.cells': 'Worksheet {sheet}, range {range}',
        'place.slide': 'Slide {slide}, element IDs: {elements}',
        'place.page': 'the whole slide',
        'place.block': 'Content block {start}',
        'place.blocks': 'Content blocks {start} to {end}'
      },
      zh: {
        'service.none': '无法连接 DSH Office 服务 ({status})',
        'list.loading': '正在读取…',
        'list.comma': '、',
        'list.semicolon': '；',

        'panel.open': '在右侧栏打开 Office',
        'panel.files': 'Word、Excel、PowerPoint',
        'close.confirm': '当前内容尚未保存，确定要关闭吗？',
        'close.cancelled': '已取消关闭',

        'files.up': '上一级',
        'files.title': '工作区文件',
        'files.refresh': '刷新',
        'files.search': '搜索本层文件和文件夹',
        'files.nomatch': '没有匹配的文件',
        'files.empty': '此目录中没有 Word、Excel 或 PowerPoint 文件。',
        'files.folder': '文件夹',

        'templates.back': '返回',
        'templates.new': '从模板新建',
        'templates.library': '本机模板库',
        'templates.working': '处理中…',
        'templates.import': '导入模板',
        'templates.large': '请选择 32 MB 以内的模板。',
        'templates.failed': '模板导入失败',
        'templates.hint': '选择模板，在当前目录创建副本。支持 Word 和 PPT，每份不超过 32 MB。模板保存在本机，可跨工作区使用。',
        'templates.empty': '还没有模板。点击「导入模板」可一次添加多份。',
        'templates.use': '使用模板',
        'templates.target': '保存到 {folder}。原模板会保留。',
        'templates.root': '工作区根目录',
        'templates.name': '新文件名（.{kind}）',
        'templates.mark': '-新建',
        'templates.field': '留空保留占位符',
        'templates.plain': '此模板没有占位符。新文件将保留全部示例内容，可在右栏编辑或请 AI 改写。',
        'templates.creating': '正在创建…',
        'templates.create': '创建并打开',

        'editor.title': 'Office 编辑器',
        'editor.starting': '正在启动 GenOffice…',
        'editor.lost': '编辑器连接已断开，请重新连接。',
        'editor.reconnect': '重新连接',
        'editor.save': '保存',
        'state.saving': '正在保存…',
        'state.changing': '正在修改…',
        'state.conflict': '版本冲突',
        'state.dirty': '未保存',
        'state.saved': '已保存',
        'state.open': '已打开',
        'state.connecting': '正在连接…',

        'history.title': '历史版本',
        'history.limit': '历史版本 · 最多保留 20 份',
        'history.close': '关闭',
        'history.empty': '暂无历史版本。修改并保存后，可在这里找回之前的内容。',
        'history.current': '当前版本',
        'history.restore': '回退',
        'history.confirm': '确认回退到 {time}？当前内容将先存入历史版本。',

        'conflict.text': '原文件已在外部更改，当前编辑内容仍保留。',
        'conflict.copy': '另存副本',
        'conflict.keep': '保留我的版本',
        'conflict.overwrite': '将当前内容写回原文件？外部版本会存入历史版本。',
        'conflict.load': '载入磁盘版本',
        'conflict.replace': '将当前内容存入历史版本，再载入磁盘版本？',

        'notice.close': '知道了',
        'notice.copied': '已另存为 {file}',
        'notice.kept': '已保留当前编辑，磁盘上的版本已归档。',
        'notice.restored': '已回退，之前的内容可从历史版本找回。',
        'notice.loaded': '已载入磁盘上的最新版本。',
        'notice.busy': '正在修改，请稍后再试。',
        'notice.fits': '原文已符合要求，无需修改。',
        'notice.silent': '编辑器未确认，请检查文档后再试。',
        'notice.polished': '已润色并保存，可在「审阅」中查看修订。',
        'notice.unsaved': '润色已应用，请检查保存状态。',
        'notice.same': '选区文字无需修改。',

        'quick.cells.one': '已修改 {count} 个单元格并保存{skipped}。',
        'quick.cells.other': '已修改 {count} 个单元格并保存{skipped}。',
        'quick.boxes.one': '已修改 {count} 个文本框并保存{skipped}。',
        'quick.boxes.other': '已修改 {count} 个文本框并保存{skipped}。',
        'quick.skipped.one': '，跳过 {count} 项',
        'quick.skipped.other': '，跳过 {count} 项',

        'selection.hidden': '选区含隐藏文字，请缩小范围。',
        'selection.empty': '请选中未删除的正文。',
        'selection.large': '请分段选择，每次最多 4000 字、40 段。',
        'selection.changed': '等待期间文档或选区有变化，已保留你的编辑，请重新选择。',
        'selection.invalid': '段落数量或格式不符，未修改。',
        'selection.failed': '当前选区无法应用修订。',

        'busy.label': 'AI 正在改',
        'input.busy': '输入框正忙，请稍后重试',
        'input.failed': '无法插入选区，请稍后重试',
        'input.added': '选区已加入现有草稿，请检查后发送。',

        'prompt.edit': '请用 Office 工具直接修改右栏中的「{file}」。{place}。',
        'prompt.word': '请用 Office 工具直接修改右栏中的「{file}」。{place}。请保留修订。',
        'prompt.quote': '选区原文 {text}',
        'place.file': '整份文件',
        'place.cells': '工作表 {sheet}，区域 {range}',
        'place.slide': '第 {slide} 页，元素 ID {elements}',
        'place.page': '整页',
        'place.block': '第 {start} 个内容块',
        'place.blocks': '第 {start} 至 {end} 个内容块'
      }
    }
    // The service of DeepSeek Harness for the language. `apply` gets it.
    let locale
    const t = (key, values) => locale.bind(id)(key, values)
    const many = (key, count, values) => t(key + (count === 1 ? '.one' : '.other'), { ...values, count })
    const language = () => locale.getSnapshot().active
    const dateOf = time => new Date(time).toLocaleString(Object.hasOwn(texts, language()) ? language() : 'en', { hour12: false })
    // A component that uses this is drawn again when the language changes.
    const onLanguage = changed => locale.subscribe(changed)
    const useLanguage = () => React.useSyncExternalStore(onLanguage, language)
    const ext = name => name.split('.').pop().toLowerCase()
    const formats = { docx: ['W', '#2d65ce'], dotx: ['W', '#2d65ce'], xlsx: ['X', '#13845c'], pptx: ['P', '#cd542f'], potx: ['P', '#cd542f'] }
    const filePath = (uri, session) => {
      const match = /^dsh-resource:\/\/file\/session\/([^/]+)\/([^?#]+)/.exec(uri)
      if (!match || (session && decodeURIComponent(match[1]) !== session)) return ''
      return decodeURIComponent(match[2])
    }
    const address = (session, path) => 'dsh-resource://file/session/' + encodeURIComponent(session) + '/' + path.split('/').map(encodeURIComponent).join('/')
    async function api(session, action, values = {}) {
      const response = await fetch('/dsh-office-live/api', {
        method: 'POST', credentials: 'same-origin', cache: 'no-store',
        headers: { 'Content-Type': 'application/json', 'X-Office-Client': 'dsh', 'X-Office-Language': language() },
        body: JSON.stringify({ session, action, ...values })
      })
      if (!(response.headers.get('content-type') || '').includes('json')) throw Error(t('service.none', { status: response.status }))
      const data = await response.json()
      if (!response.ok) throw Error(data.error)
      return data
    }

    // The words that ask for a quick edit, and the words that send a request to the conversation. Each language is one
    // block. An English word counts only as a full word.
    const any = (...list) => RegExp('\\b(?:' + list.join('|') + ')\\b', 'i')
    const rewrite = ['polish', 'rewrite', 'rephrase', 'shorten', 'simplify', 'condense',
      'make (?:it|this|these|them|the text)(?: (?:passage|paragraph|text|sentence|selection))? (?:clearer|shorter|simpler|better|more (?:clear|concise|formal|natural|polite|professional|readable|friendly))',
      '(?:improve|optimi[sz]e) (?:the |this |my )?(?:wording|phrasing|text|writing)']
    const agent = ['whole', 'entire', 'full (?:text|document)', 'all (?:the )?(?:pages|slides|sheets|paragraphs)', 'other (?:files?|documents?)', 'context',
      'formulas?', 'calculat(?:e|ion)', 'charts?', 'sort', 'merge', 'split', 'insert', 'delete (?:the |this )?(?:rows?|columns?)', 'layout', 'scripts?',
      '(?:re)?format(?:ting)?', 'colou?rs?', 'fonts?', 'background',
      'explain', 'analy[sz]e', 'analysis', 'suggest(?:ions?)?', 'list', 'why', 'compare', 'conversation', 'reference', 'search', 'look up',
      'comments?', '(?:accept|reject) (?:\\w+ ){0,3}changes?', '(?:do not|don[\'\u2019]t|without) sav(?:e|ing)', 'save as']
    const words = {
      en: {
        docs: { start: any(...rewrite), stop: any(...agent, 'translat(?:e|ion)', 'tables?', 'several', 'versions?', '(?:do not|don[\'\u2019]t|without) track(?:ed|ing)?') },
        others: { start: any(...rewrite, 'translat(?:e|ion)', 'proofread', 'grammar', 'spelling', 'typos?', 'upper ?case', 'lower ?case', 'trim', 'leading and trailing spaces'),
          stop: any(...agent, 'all', 'numbers?') }
      },
      zh: {
        docs: { start: /润色|改写|精简|简化|改得更|写得更|优化.{0,5}(?:措辞|表述|文字|表达)/,
          stop: /全文|整篇|上下文|查阅|参考|查询|搜索|翻译|批注|接受修订|拒绝修订|不要修订|对话|解释|列出|不保存|合并|拆分|表格|另存|脚本|多种|版本|建议/ },
        others: { start: /润色|精简|改写|简化|优化.{0,5}(?:文字|措辞|表达)|翻译|译成|译为|翻成|纠错|错别字|改得更|语法|首尾空格|转(?:成|为)?[大小]写/,
          stop: /公式|计算|数值|图表|排序|合并|拆分|布局|整[个张页]|全[文部表]|脚本|背景|插入|删除行|格式|配色|字号|字体|批注|不保存|分析|解释|建议|对话|参考|其他文件/ }
      }
    }
    // A request is checked against all languages. One stop word is enough, because the conversation can do small changes too.
    function quickWords(kind, request) {
      const lists = Object.values(words).map(language => language[kind])
      return request.length <= 500 && lists.some(x => x.start.test(request)) && !lists.some(x => x.stop.test(request))
    }

    function canPolish(data) {
      return data.send === true && data.selection?.isRange === true && quickWords('docs', data.instruction.trim())
    }

    function quickText(kind, data, busy) {
      return data.send === true && !!(kind === 'sheets' ? busy.cells : kind === 'slides' && busy.slide?.elements.length) &&
        quickWords('others', data.instruction.trim())
    }

    function selection(data) {
      const s = data.selection || {}
      const busy = { type: 'genoffice:ai-busy', ranges: [], label: t('busy.label') }
      let location = t('place.file')
      if (typeof s.sheet === 'string' && typeof s.range === 'string' && s.range.length < 100) {
        location = t('place.cells', { sheet: s.sheet, range: s.range })
        busy.cells = { sheet: s.sheet, range: s.range, label: busy.label }
      } else if (Number.isInteger(s.slide) && s.slide >= 0) {
        const elements = Array.isArray(s.elements) ? s.elements.map(x => x?.id).filter(x => typeof x === 'string') : []
        location = t('place.slide', { slide: s.slide + 1, elements: elements.join(t('list.comma')) || t('place.page') })
        busy.slide = { index: s.slide, elements }
      } else if (s.isRange && Number.isInteger(s.startBlockIndex) && Number.isInteger(s.endBlockIndex)) {
        location = t(s.startBlockIndex === s.endBlockIndex ? 'place.block' : 'place.blocks', { start: s.startBlockIndex + 1, end: s.endBlockIndex + 1 })
        busy.ranges.push({ start: s.startBlockIndex, end: s.endBlockIndex, label: busy.label })
      }
      const quote = typeof s.text === 'string' ? s.text.slice(0, 3000) : ''
      return { busy, location, quote }
    }

    const css = [
      '.dso .template-form{max-width:540px;margin:0 auto}.dso .template-form label{display:block;margin-top:15px;overflow-wrap:anywhere}.dso .template-form input.filter{margin:6px 0 0}.dso .hint{font-size:12px;opacity:.76;line-height:1.6;margin:6px 0 14px;overflow-wrap:anywhere}.dso .template-form .primary{margin-top:18px;padding:8px 14px}.dso .template-title{display:flex;align-items:center;gap:10px;font-weight:600}.dso .template-error{margin:8px 0;padding:10px;overflow-wrap:anywhere;background:rgba(226,148,25,.13);border-radius:6px}',
      '.dso .versions{overflow:auto;max-height:42%;flex:none;border-bottom:1px solid var(--line);padding:4px 10px 10px}.dso .version{display:flex;align-items:center;gap:10px;padding:7px 4px;border-bottom:1px solid var(--line);flex-wrap:wrap}.dso .version time{flex:1;font-variant-numeric:tabular-nums}.dso .versions button{color:#4575dc}.dso .version:last-child{border:0}',
      '.dso{container:office / inline-size;--line:color-mix(in srgb,currentColor 12%,transparent);--hover:color-mix(in srgb,currentColor 5%,transparent);height:100%;display:flex;flex-direction:column;min-height:0;overflow:hidden;font-size:13px;color:inherit}',
      '.dso button,.dso-link{cursor:pointer;font:inherit;color:inherit;background:transparent;display:inline-flex;gap:7px;align-items:center;justify-content:center;border:0;border-radius:7px;padding:6px 9px;white-space:nowrap}',
      '.dso button:hover,.dso-link:hover{background:var(--hover,rgba(128,128,128,.12))}.dso button:disabled{opacity:.45;cursor:default}',
      '.dso .primary{background:#3464d9;color:white}.dso .primary:hover{background:#2954ba}',
      '.dso-link{font-size:13px;font-weight:500;padding:5px 8px}.dso svg,.dso-link svg{width:17px;height:17px;flex:none}',
      '.dso .bar{display:flex;align-items:center;gap:6px;min-height:42px;padding:5px 10px;border-bottom:1px solid var(--line);flex-shrink:0;flex-wrap:wrap}',
      '.dso .cut{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;flex:1;text-align:left}',
      '.dso .label{font-size:12px;opacity:.72}.dso .banner{background:var(--hover);padding:9px 14px;overflow-wrap:anywhere;display:flex;align-items:center;gap:6px;flex-wrap:wrap}',
      '.dso .banner span{flex:1;min-width:120px}.dso .alert{background:rgba(226,148,25,.13)}.dso iframe{border:0;flex:1;width:100%;min-height:0;background:#fff}',
      '.dso .picker{overflow:auto;padding:16px}.dso .row{width:100%;gap:12px;padding:10px;justify-content:flex-start}.dso .mark{display:inline-grid;place-items:center;width:22px;height:25px;border-radius:4px;color:white;font:600 13px system-ui;flex:none}',
      '.dso .filter{background:transparent;color:inherit;border:1px solid var(--line);border-radius:8px;padding:9px 12px;width:100%;box-sizing:border-box;margin:0 0 10px;font:inherit}.dso .empty{padding:24px;line-height:1.8;text-align:center;overflow-wrap:anywhere}'
    ].join('')
    const button = (text, onClick, props) => h('button', { type: 'button', onClick, ...props }, text)
    function icon(folder = false) {
      return h('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinejoin: 'round', strokeLinecap: 'round', 'aria-hidden': true },
        h('path', { d: folder ? 'M3 6q0-2 2-2h5l2 3h7q2 0 2 2v9q0 2-2 2H5q-2 0-2-2zM3 10h18' : 'M5 3h10l4 4v14H5zM14 3v5h5M9 12h6M9 16h5' }))
    }
    const mark = name => {
      const [letter, background] = formats[ext(name)] || ['·', '#738299']
      return h('span', { className: 'mark', style: { background }, 'aria-hidden': true }, letter)
    }

    async function uploadTemplate(session, file) {
      if (!file.size || file.size > 32 * 1024 * 1024) throw Error(t('templates.large'))
      const response = await fetch('/dsh-office-live/api', {
        method: 'POST', credentials: 'same-origin', body: file,
        headers: { 'X-Office-Client': 'dsh', 'X-Office-Language': language(), 'X-Office-Session': encodeURIComponent(session),
          'X-Office-Template': encodeURIComponent(file.name), 'Content-Type': 'application/octet-stream' }
      })
      if (!response.ok) throw Error((await response.json().catch(() => null))?.error || t('templates.failed'))
    }

    function Templates({ sessionId, folder, back, created }) {
      const [rows, setRows] = useState(null)
      const [chosen, setChosen] = useState(null)
      const [busy, setBusy] = useState(false)
      const [message, setMessage] = useState('')
      const [output, setOutput] = useState('')
      const [fields, setFields] = useState({})
      const fileInput = useRef()
      const reload = async () => setRows((await api(sessionId, 'templates')).rows)
      useEffect(() => { reload().catch(e => setMessage(e.message)) }, [sessionId])
      async function perform(fn) {
        if (busy) return
        setBusy(true)
        setMessage('')
        try { await fn() } catch (e) { setMessage(e.message) }
        finally { setBusy(false) }
      }
      function importFiles(e) {
        const files = Array.from(e.target.files)
        e.target.value = ''
        if (!files.length) return
        perform(async () => {
          const errors = []
          for (const file of files) {
            try { await uploadTemplate(sessionId, file) }
            catch (err) { errors.push(file.name + ' · ' + err.message) }
          }
          await reload()
          setMessage(errors.join(t('list.semicolon')))
        })
      }
      function select(name) {
        perform(async () => {
          const result = await api(sessionId, 'inspectTemplate', { name })
          setFields({})
          setOutput(name.slice(0, name.lastIndexOf('.')) + t('templates.mark'))
          setChosen(result)
        })
      }
      function submit(e) {
        e.preventDefault()
        if (!output.trim()) return
        perform(async () => {
          const result = await api(sessionId, 'fromTemplate', {
            name: chosen.name, folder, version: chosen.version, output: output.trim(),
            fields: Object.fromEntries(Object.entries(fields).filter(([,value]) => value.trim()))
          })
          created(result.path)
        })
      }
      return h('div', { className: 'dso' }, h('style', null, css),
        h('div', { className: 'bar' },
          button(t('templates.back'), () => { setMessage(''); if (chosen) setChosen(null); else back() }, { disabled: busy }),
          h('strong', { className: 'cut' }, t(chosen ? 'templates.new' : 'templates.library')),
          !chosen && h('input', { type: 'file', hidden: true, ref: fileInput, multiple: true, accept: '.docx,.dotx,.pptx,.potx', onChange: importFiles }),
          !chosen && button(t(busy ? 'templates.working' : 'templates.import'), () => fileInput.current.click(), { disabled: busy, className: 'primary' })),
        h('div', { className: 'picker' },
          message && h('div', { className: 'template-error', role: 'alert' }, message),
          chosen ? h('form', { className: 'template-form', onSubmit: submit },
            h('div', { className: 'template-title' }, mark(chosen.name), h('span', { className: 'cut', title: chosen.name }, chosen.name)),
            h('p', { className: 'hint' }, t('templates.target', { folder: folder || t('templates.root') })),
            h('label', null, t('templates.name', { kind: chosen.kind }), h('input', { className: 'filter', required: true, value: output, maxLength: 170, onChange: e => setOutput(e.target.value) })),
            chosen.fields.map(key => h('label', { key }, key, h('input', { className: 'filter', placeholder: t('templates.field'), value: Object.hasOwn(fields,key) ? fields[key] : '', onChange: e => setFields({ ...fields, [key]: e.target.value }) }))),
            !chosen.fields.length && h('p', { className: 'hint' }, t('templates.plain')),
            button(t(busy ? 'templates.creating' : 'templates.create'), undefined, { type: 'submit', className: 'primary', disabled: busy || !output.trim() }))
            : h(React.Fragment, null,
              h('p', { className: 'hint' }, t('templates.hint')),
              !rows?.length && h('div', { className: 'empty' }, t(rows ? 'templates.empty' : 'list.loading')),
              rows?.map(row => button([h('span', { key: 'icon' }, mark(row.name)), h('span', { className: 'cut', key: 'title' }, row.name), h('span', { className: 'label', key: 'use' }, t('templates.use'))],
                () => select(row.name), { key: row.name, disabled: busy, className: 'row', title: row.name })))))
    }

    function Picker({ sessionId, tab }) {
      const [templates, showTemplates] = useState(false)
      const [list, setList] = useState()
      const [filter, setFilter] = useState('')
      const [error, setError] = useState('')
      const seq = useRef(0)
      function load(path) {
        const key = ++seq.current
        setError('')
        setFilter('')
        api(sessionId, 'files', { path }).then(value => {
          if (key === seq.current) setList(value)
        }).catch(e => { if (key === seq.current) setError(e.message) })
      }
      useEffect(() => { load('') }, [sessionId])
      if (templates) return h(Templates, { sessionId, folder: list.path, back: () => showTemplates(false),
        created: path => {
          showTemplates(false)
          load(list.path)
          tab.actions.openResource(address(sessionId, path), { kind: id })
        } })
      const rows = list?.rows.filter(x => x.name.toLowerCase().includes(filter.trim().toLowerCase()))
      return h('div', { className: 'dso' }, h('style', null, css),
        h('div', { className: 'bar' }, icon(true),
          list?.path && button(t('files.up'), () => load(list.path.split('/').slice(0, -1).join('/'))),
          h('strong', { className: 'cut' }, list?.path || t('files.title')),
          button(t('templates.new'), () => showTemplates(true), { disabled: !list, className: 'primary' }),
          button(t('files.refresh'), () => load(list?.path || ''))),
        h('div', { className: 'picker' },
          h('input', { className: 'filter', type: 'search', placeholder: t('files.search'), value: filter, onChange: e => setFilter(e.target.value) }),
          error ? h('div', { className: 'empty', role: 'alert' }, error)
            : !rows?.length ? h('div', { className: 'empty' }, t(!list ? 'list.loading' : filter ? 'files.nomatch' : 'files.empty'))
              : rows.map(row => h('button', { className: 'row', key: row.path, title: row.path, onClick: () => {
                if (row.folder) load(row.path)
                else tab.actions.openResource(address(sessionId, row.path), { kind: id })
              } }, row.folder ? icon(true) : mark(row.name), h('span', { className: 'cut' }, row.name),
              h('span', { className: 'label' }, row.folder ? t('files.folder') : ext(row.name).toUpperCase())))))
    }

    function Editor({ sessionId, path, conversation, visible, remember }) {
      const [doc, setDoc] = useState()
      const [status, setStatus] = useState({})
      // `text` is a function, so that a message on the screen follows a change of the language.
      const [error, setError] = useState(null)
      const [notice, setNotice] = useState(null)
      const fail = text => setError(text ? { text } : null)
      const tell = text => setNotice(text ? { text } : null)
      const active = useLanguage()
      const [pending, setPending] = useState(false)
      const [polishing, setPolishing] = useState(false)
      const [versions, setVersions] = useState(null)
      const switching = useRef(false)
      const afterSwitch = useRef(null)
      const [revision, refresh] = useState(0)
      const frame = useRef()
      const visibleNow = useRef(visible)
      visibleNow.current = visible
      useEffect(() => remember(status.dirty || status.conflict || pending || polishing), [status.dirty, status.conflict, pending, polishing, remember])
      useEffect(() => {
        let current = true
        setDoc(null)
        fail()
        setStatus({})
        tell(afterSwitch.current)
        afterSwitch.current = null
        setVersions(null)
        switching.current = false
        api(sessionId, 'open', { path }).then(value => {
          if (!current) return
          const url = new URL(value.url)
          if (window.location.hostname === 'localhost') url.hostname = 'localhost'
          url.searchParams.set('host', window.location.origin)
          setDoc({ ...value, url: url.href, origin: url.origin })
        }).catch(e => { if (current) fail(() => e.message) })
        return () => { current = false }
      }, [sessionId, path, revision])
      async function save(mode) {
        setPending(true)
        fail()
        try {
          const result = await api(sessionId, mode, { id: doc.id, expected: status.external })
          if (result.copy) tell(() => t('notice.copied', { file: result.copy }))
          else setStatus(s => ({ ...s, dirty: false, conflict: false, saved: result.saved }))
          if (mode === 'keep') tell(() => t('notice.kept'))
          return true
        } catch (e) { fail(() => e.message); return false }
        finally { setPending(false) }
      }
      useEffect(() => {
        if (!doc) return
        let closed = false
        let timer, clear, reply, polishingKey, failures = 0
        const post = data => frame.current?.contentWindow?.postMessage(data, doc.origin)
        const idle = () => { clearTimeout(clear); post({ type: 'genoffice:ai-busy', ranges: [] }) }
        function finishPolish(text) {
          clearTimeout(reply)
          polishingKey = undefined
          idle()
          if (!closed) {
            setPolishing(false)
            if (text) tell(text)
          }
        }
        async function polishSelection(data, busy) {
          const { key, lines } = data.selection.rewrite
          polishingKey = key
          tell()
          setPolishing(true)
          post(busy)
          try {
            const result = await api(sessionId, 'polish', { id: doc.id, lines, instruction: data.instruction.trim() })
            if (closed || polishingKey !== key) return
            if (result.lines.every((line, i) => line === lines[i])) return finishPolish(() => t('notice.fits'))
            reply = setTimeout(() => finishPolish(() => t('notice.silent')), 8000)
            post({ type: 'dsh:polish', key, lines: result.lines })
          } catch (e) { finishPolish(() => e.message) }
        }
        async function poll() {
          try {
            const state = await api(sessionId, 'status', { id: doc.id })
            if (closed) return
            if (state.reopen) return refresh(x => x + 1)
            if (state.conflict && !state.dirty && !polishingKey && visibleNow.current && !state.editing) {
              await changeVersion('refresh', state.external)
            } else setStatus({ ...state, connected: true })
            failures = 0
          } catch (e) {
            if (++failures >= 6 && !closed) fail(() => e.message)
          }
          if (!closed) timer = setTimeout(poll, visibleNow.current ? 2200 : 10000)
        }
        async function message(event) {
          if (event.origin !== doc.origin || event.source !== frame.current?.contentWindow) return
          const data = event.data
          switch (data?.type) {
            case 'dsh:polished': {
              if (!polishingKey || data.key !== polishingKey) return
              clearTimeout(reply)
              if (data.error) return finishPolish(() => t(String(data.error)))
              const ok = await save('save')
              return finishPolish(() => t(ok ? 'notice.polished' : 'notice.unsaved'))
            }
            case 'genoffice:disconnected': return fail(() => t('editor.lost'))
            case 'genoffice:ready': return fail()
            case 'genoffice:saved': if (!switching.current) void save('sync'); return
            case 'genoffice:agent-edited': return idle()
            case 'genoffice:ai-edit': break
            default: return
          }
          if (!visibleNow.current || typeof data.instruction !== 'string' || !data.instruction.trim()) return
          if (polishingKey) return tell(() => t('notice.busy'))
          if (data.selection?.rewriteError) return tell(() => t(String(data.selection.rewriteError)))
          const { busy, location, quote } = selection(data)
          if (doc.kind === 'docs' && data.selection?.rewrite && canPolish(data)) return polishSelection(data, busy)
          if (quickText(doc.kind, data, busy)) {
            polishingKey = 'quick'
            setPolishing(true)
            tell()
            post(busy)
            try {
              const target = busy.cells || { slide: busy.slide.index, elements: busy.slide.elements.map(id => ({ id })) }
              const result = await api(sessionId, 'quick', { id: doc.id, selection: target, instruction: data.instruction.trim() })
              finishPolish(() => {
                if (!result.changed) return t('notice.same')
                const skipped = result.skipped ? many('quick.skipped', result.skipped) : ''
                return doc.kind === 'sheets' ? many('quick.cells', result.changed, { skipped }) : many('quick.boxes', result.changed, { skipped })
              })
            } catch (e) { finishPolish(() => e.message) }
            return
          }
          const prompt = [
            data.instruction.trim().slice(0, 6000),
            t(doc.kind === 'docs' ? 'prompt.word' : 'prompt.edit', { file: doc.path, place: location }),
            quote && t('prompt.quote', { text: JSON.stringify(quote) })
          ].filter(Boolean).join('\n')
          if (closed) return
          try {
            const input = conversation()
            const state = input.state.getSnapshot()
            if (state.phase !== 'plain') throw Error(t('input.busy'))
            if (state.draft || state.attachmentIds?.length) {
              if (!input.insertQuote(prompt)) throw Error(t('input.failed'))
              tell(() => t('input.added'))
            } else {
              input.setDraft(prompt)
              if (data.send === true) {
                input.submit()
                post(busy)
                clearTimeout(clear)
                clear = setTimeout(idle, 90000)
              }
            }
            input.focus()
          } catch (e) { fail(() => e.message) }
        }
        window.addEventListener('message', message)
        timer = setTimeout(poll, 1000)
        return () => { closed = true; clearTimeout(timer); clearTimeout(clear); clearTimeout(reply); window.removeEventListener('message', message) }
      }, [doc])
      async function changeVersion(action, expected, version) {
        if (switching.current) return
        switching.current = true
        try {
          const result = await api(sessionId, action, { id: doc.id, version, expected })
          if (!result.reopen) return
          afterSwitch.current = () => t(action === 'restore' ? 'notice.restored' : 'notice.loaded')
          refresh(x => x + 1)
        } catch (e) { tell(() => e.message) }
        finally { switching.current = false }
      }
      async function loadHistory() {
        try { setVersions((await api(sessionId, 'history', { id: doc.id })).versions) }
        catch (e) { tell(() => e.message) }
      }
      const toggleHistory = () => versions ? setVersions(null) : loadHistory()
      // The labels of the versions come from the host part, in the language of the request.
      useEffect(() => { if (versions) void loadHistory() }, [active])
      return h('div', { className: 'dso' }, h('style', null, css),
        h('div', { className: 'bar' }, mark(path),
          h('strong', { className: 'cut', title: path }, path.split('/').pop()),
          button(t('history.title'), toggleHistory, { disabled: !doc || pending || polishing, 'aria-expanded': !!versions }),
          h('span', { className: 'label', role: 'status' }, t(pending ? 'state.saving' : polishing ? 'state.changing' : status.conflict ? 'state.conflict' : status.dirty ? 'state.dirty' : status.saved ? 'state.saved' : status.connected ? 'state.open' : 'state.connecting')),
          button(t('editor.save'), () => save('save'), { className: 'primary', disabled: !doc || pending || polishing || status.conflict })),
        versions && h('section', { className: 'versions', 'aria-label': t('history.title') },
          h('div', { className: 'version' }, h('strong', { className: 'cut' }, t('history.limit')), button(t('history.close'), () => setVersions(null))),
          !versions.length && h('div', { className: 'empty' }, t('history.empty')),
          versions.map(v => h('div', { key: v.id, className: 'version' },
            h('time', null, dateOf(v.time)),
            h('span', { className: 'label' }, v.label + ' · ' + Math.ceil(v.size / 1024) + ' KB'),
            button(t(v.current ? 'history.current' : 'history.restore'), () => {
              if (window.confirm(t('history.confirm', { time: dateOf(v.time) }))) {
                void changeVersion('restore', null, v.id)
              }
            }, { disabled: v.current || pending || polishing || status.conflict })))),
        status.conflict && h('div', { className: 'banner alert' }, h('span', null, t('conflict.text')),
          button(t('conflict.copy'), () => save('copy')),
          button(t('conflict.keep'), () => { if (window.confirm(t('conflict.overwrite'))) void save('keep') }),
          button(t('conflict.load'), () => { if (window.confirm(t('conflict.replace'))) void changeVersion('reload', status.external) })),
        error && h('div', { className: 'banner alert', role: 'alert' }, h('span', null, error.text()), button(t('editor.reconnect'), () => refresh(x => x + 1))),
        notice && h('div', { className: 'banner' }, h('span', null, notice.text()), button(t('notice.close'), () => tell())),
        doc ? h('iframe', { title: t('editor.title'), ref: frame, src: doc.url, referrerPolicy: 'no-referrer',
          sandbox: 'allow-scripts allow-same-origin allow-forms allow-modals allow-downloads',
          allow: 'clipboard-read; clipboard-write; fullscreen; local-fonts' })
          : !error && h('div', { className: 'empty' }, t('editor.starting')))
    }

    return {
      inject: ['slots', 'sessions', 'sidebarRightTabs', 'sidebarRight', 'locale'],
      apply(ctx) {
        locale = ctx.locale
        ctx.effect(() => locale.register(id, texts))
        const unsaved = new Set()
        if (ctx.sidebarRight.registerCloseHandler) ctx.effect(() => ctx.sidebarRight.registerCloseHandler(id, (sessionId, tab) => {
          if (unsaved.has(sessionId + '/' + tab.id) && !window.confirm(t('close.confirm'))) throw Error(t('close.cancelled'))
        }))
        ctx.effect(() => ctx.sidebarRightTabs.register({
          id, kind: id, keepMounted: true, priority: 'extension',
          patterns: ['dsh-resource://file/session/**/*.docx', 'dsh-resource://file/session/**/*.xlsx', 'dsh-resource://file/session/**/*.pptx', '*.docx', '*.xlsx', '*.pptx'],
          canOpen: uri => !uri.startsWith('dsh-resource://file/') || !!filePath(uri),
          title: uri => filePath(uri).split('/').pop() || 'Office',
          guide: [{ id: 'office', order: 25, title: () => 'Office', description: () => t('panel.files') }]
        }))
        function Body({ useTabInfo, sessionId }) {
          useLanguage()
          const { tab } = useTabInfo()
          const remember = React.useCallback(dirty => {
            const key = sessionId + '/' + tab.id
            if (dirty) unsaved.add(key)
            return () => unsaved.delete(key)
          }, [sessionId, tab.id])
          const path = filePath(tab.contentId, sessionId)
          const conversation = () => {
            const scope = ctx.sessions.scope(sessionId)
            return scope.get('conversation').input.for(scope)
          }
          return path ? h(Editor, { path, sessionId, visible: tab.visible, conversation, remember }) : h(Picker, { sessionId, tab })
        }
        function Entry() {
          useLanguage()
          return h(React.Fragment, null, h('style', null, css), button([h('span', { key: 1, style: { display: 'flex' } }, icon()), 'Office'],
            () => ctx.sidebarRight.openTab(id), { className: 'dso-link', title: t('panel.open') }))
        }
        for (const [name, component, options] of [
          ['sidebar.right.pane.tab', Body, { key: id }],
          ['conversation.session.header.actions', Entry, { id, order: 20 }]
        ]) ctx.effect(() => ctx.slots.inject(name, () => ctx.slots.register({ name, ...options }, component)))
      }
    }
  }
})
