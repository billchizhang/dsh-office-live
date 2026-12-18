window.__ModuleLoader__.load({
  id: 'dsh-office-live',
  factory(require) {
    const React = require('react')
    const { createElement: h, useState, useRef, useEffect } = React
    const id = 'dsh-office-live'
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
        headers: { 'Content-Type': 'application/json', 'X-Office-Client': 'dsh' },
        body: JSON.stringify({ session, action, ...values })
      })
      if (!(response.headers.get('content-type') || '').includes('json')) throw Error('无法连接 DSH Office 服务 (' + response.status + ')')
      const data = await response.json()
      if (!response.ok) throw Error(data.error)
      return data
    }

    function canPolish(data) {
      const request = data.instruction.trim()
      return data.send === true && data.selection?.isRange === true &&
        request.length <= 500 && /润色|改写|精简|简化|改得更|写得更|优化.{0,5}(?:措辞|表述|文字|表达)|polish|rephrase/i.test(request) &&
        !/全文|整篇|上下文|查阅|参考|查询|搜索|翻译|批注|接受修订|拒绝修订|不要修订|对话|解释|列出|不保存|合并|拆分|表格|另存|脚本|多种|版本|建议/.test(request)
    }

    function quickText(kind, data, busy) {
      const request = data.instruction.trim()
      if (data.send !== true || request.length > 500 || !(kind === 'sheets' ? busy.cells : kind === 'slides' && busy.slide?.elements.length)) return false
      if (/公式|计算|数值|图表|排序|合并|拆分|布局|整[个张页]|全[文部表]|脚本|背景|插入|删除行|格式|配色|字号|字体|批注|不保存|分析|解释|建议|对话|参考|其他文件/.test(request)) return false
      return /润色|精简|改写|简化|优化.{0,5}(?:文字|措辞|表达)|翻译|译成|译为|翻成|纠错|错别字|改得更|语法|首尾空格|转(?:成|为)?[大小]写|translate|rephrase|proofread|polish|uppercase|lowercase|trim/i.test(request)
    }

    function selection(data) {
      const s = data.selection || {}
      const busy = { type: 'genoffice:ai-busy', ranges: [], label: 'AI 正在改' }
      let location = '整份文件'
      if (typeof s.sheet === 'string' && typeof s.range === 'string' && s.range.length < 100) {
        location = '工作表 ' + s.sheet + '，区域 ' + s.range
        busy.cells = { sheet: s.sheet, range: s.range, label: busy.label }
      } else if (Number.isInteger(s.slide) && s.slide >= 0) {
        const elements = Array.isArray(s.elements) ? s.elements.map(x => x?.id).filter(x => typeof x === 'string') : []
        location = '第 ' + (s.slide + 1) + ' 页，元素 ID ' + (elements.join('、') || '整页')
        busy.slide = { index: s.slide, elements }
      } else if (s.isRange && Number.isInteger(s.startBlockIndex) && Number.isInteger(s.endBlockIndex)) {
        location = '第 ' + (s.startBlockIndex + 1) + (s.startBlockIndex === s.endBlockIndex ? '' : ' 至 ' + (s.endBlockIndex + 1)) + ' 个内容块'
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
      if (!file.size || file.size > 32 * 1024 * 1024) throw Error('请选择 32 MB 以内的模板。')
      const response = await fetch('/dsh-office-live/api', {
        method: 'POST', credentials: 'same-origin', body: file,
        headers: { 'X-Office-Client': 'dsh', 'X-Office-Session': encodeURIComponent(session),
          'X-Office-Template': encodeURIComponent(file.name), 'Content-Type': 'application/octet-stream' }
      })
      if (!response.ok) throw Error((await response.json().catch(() => null))?.error || '模板导入失败')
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
          setMessage(errors.join('；'))
        })
      }
      function select(name) {
        perform(async () => {
          const result = await api(sessionId, 'inspectTemplate', { name })
          setFields({})
          setOutput(name.slice(0, name.lastIndexOf('.')) + '-新建')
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
          button('返回', () => { setMessage(''); if (chosen) setChosen(null); else back() }, { disabled: busy }),
          h('strong', { className: 'cut' }, chosen ? '从模板新建' : '本机模板库'),
          !chosen && h('input', { type: 'file', hidden: true, ref: fileInput, multiple: true, accept: '.docx,.dotx,.pptx,.potx', onChange: importFiles }),
          !chosen && button(busy ? '处理中…' : '导入模板', () => fileInput.current.click(), { disabled: busy, className: 'primary' })),
        h('div', { className: 'picker' },
          message && h('div', { className: 'template-error', role: 'alert' }, message),
          chosen ? h('form', { className: 'template-form', onSubmit: submit },
            h('div', { className: 'template-title' }, mark(chosen.name), h('span', { className: 'cut', title: chosen.name }, chosen.name)),
            h('p', { className: 'hint' }, '保存到 ' + (folder || '工作区根目录') + '。原模板会保留。'),
            h('label', null, '新文件名（.' + chosen.kind + '）', h('input', { className: 'filter', required: true, value: output, maxLength: 170, onChange: e => setOutput(e.target.value) })),
            chosen.fields.map(key => h('label', { key }, key, h('input', { className: 'filter', placeholder: '留空保留占位符', value: Object.hasOwn(fields,key) ? fields[key] : '', onChange: e => setFields({ ...fields, [key]: e.target.value }) }))),
            !chosen.fields.length && h('p', { className: 'hint' }, '此模板没有占位符。新文件将保留全部示例内容，可在右栏编辑或请 AI 改写。'),
            button(busy ? '正在创建…' : '创建并打开', undefined, { type: 'submit', className: 'primary', disabled: busy || !output.trim() }))
            : h(React.Fragment, null,
              h('p', { className: 'hint' }, '选择模板，在当前目录创建副本。支持 Word 和 PPT，每份不超过 32 MB。模板保存在本机，可跨工作区使用。'),
              !rows?.length && h('div', { className: 'empty' }, rows ? '还没有模板。点击「导入模板」可一次添加多份。' : '正在读取…'),
              rows?.map(row => button([h('span', { key: 'icon' }, mark(row.name)), h('span', { className: 'cut', key: 'title' }, row.name), h('span', { className: 'label', key: 'use' }, '使用模板')],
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
          list?.path && button('上一级', () => load(list.path.split('/').slice(0, -1).join('/'))),
          h('strong', { className: 'cut' }, list?.path || '工作区文件'),
          button('从模板新建', () => showTemplates(true), { disabled: !list, className: 'primary' }),
          button('刷新', () => load(list?.path || ''))),
        h('div', { className: 'picker' },
          h('input', { className: 'filter', type: 'search', placeholder: '搜索本层文件和文件夹', value: filter, onChange: e => setFilter(e.target.value) }),
          error ? h('div', { className: 'empty', role: 'alert' }, error)
            : !rows?.length ? h('div', { className: 'empty' }, !list ? '正在读取…' : filter ? '没有匹配的文件' : '此目录中没有 Word、Excel 或 PowerPoint 文件。')
              : rows.map(row => h('button', { className: 'row', key: row.path, title: row.path, onClick: () => {
                if (row.folder) load(row.path)
                else tab.actions.openResource(address(sessionId, row.path), { kind: id })
              } }, row.folder ? icon(true) : mark(row.name), h('span', { className: 'cut' }, row.name),
              h('span', { className: 'label' }, row.folder ? '文件夹' : ext(row.name).toUpperCase())))))
    }

    function Editor({ sessionId, path, conversation, visible, remember }) {
      const [doc, setDoc] = useState()
      const [status, setStatus] = useState({})
      const [error, setError] = useState('')
      const [notice, setNotice] = useState('')
      const [pending, setPending] = useState(false)
      const [polishing, setPolishing] = useState(false)
      const [versions, setVersions] = useState(null)
      const switching = useRef(false)
      const afterSwitch = useRef('')
      const [revision, refresh] = useState(0)
      const frame = useRef()
      const visibleNow = useRef(visible)
      visibleNow.current = visible
      useEffect(() => remember(status.dirty || status.conflict || pending || polishing), [status.dirty, status.conflict, pending, polishing, remember])
      useEffect(() => {
        let active = true
        setDoc(null)
        setError('')
        setStatus({})
        setNotice(afterSwitch.current)
        afterSwitch.current = ''
        setVersions(null)
        switching.current = false
        api(sessionId, 'open', { path }).then(value => {
          if (!active) return
          const url = new URL(value.url)
          if (window.location.hostname === 'localhost') url.hostname = 'localhost'
          url.searchParams.set('host', window.location.origin)
          setDoc({ ...value, url: url.href, origin: url.origin })
        }).catch(e => { if (active) setError(e.message) })
        return () => { active = false }
      }, [sessionId, path, revision])
      async function save(mode) {
        setPending(true)
        setError('')
        try {
          const result = await api(sessionId, mode, { id: doc.id, expected: status.external })
          if (result.copy) setNotice('已另存为 ' + result.copy)
          else setStatus(s => ({ ...s, dirty: false, conflict: false, saved: result.saved }))
          if (mode === 'keep') setNotice('已保留当前编辑，磁盘上的版本已归档。')
          return true
        } catch (e) { setError(e.message); return false }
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
            if (text) setNotice(text)
          }
        }
        async function polishSelection(data, busy) {
          const { key, lines } = data.selection.rewrite
          polishingKey = key
          setNotice('')
          setPolishing(true)
          post(busy)
          try {
            const result = await api(sessionId, 'polish', { id: doc.id, lines, instruction: data.instruction.trim() })
            if (closed || polishingKey !== key) return
            if (result.lines.every((line, i) => line === lines[i])) return finishPolish('原文已符合要求，无需修改。')
            reply = setTimeout(() => finishPolish('编辑器未确认，请检查文档后再试。'), 8000)
            post({ type: 'dsh:polish', key, lines: result.lines })
          } catch (e) { finishPolish(e.message) }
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
            if (++failures >= 6 && !closed) setError(e.message)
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
              if (data.error) return finishPolish(data.error)
              const ok = await save('save')
              return finishPolish(ok ? '已润色并保存，可在「审阅」中查看修订。' : '润色已应用，请检查保存状态。')
            }
            case 'genoffice:disconnected': return setError('编辑器连接已断开，请重新连接。')
            case 'genoffice:ready': return setError('')
            case 'genoffice:saved': if (!switching.current) void save('sync'); return
            case 'genoffice:agent-edited': return idle()
            case 'genoffice:ai-edit': break
            default: return
          }
          if (!visibleNow.current || typeof data.instruction !== 'string' || !data.instruction.trim()) return
          if (polishingKey) return setNotice('正在修改，请稍后再试。')
          if (data.selection?.rewriteError) return setNotice(data.selection.rewriteError)
          const { busy, location, quote } = selection(data)
          if (doc.kind === 'docs' && data.selection?.rewrite && canPolish(data)) return polishSelection(data, busy)
          if (quickText(doc.kind, data, busy)) {
            polishingKey = 'quick'
            setPolishing(true)
            setNotice('')
            post(busy)
            try {
              const target = busy.cells || { slide: busy.slide.index, elements: busy.slide.elements.map(id => ({ id })) }
              const result = await api(sessionId, 'quick', { id: doc.id, selection: target, instruction: data.instruction.trim() })
              const unit = doc.kind === 'sheets' ? '个单元格' : '个文本框'
              const skipped = result.skipped ? '，跳过 ' + result.skipped + ' 项' : ''
              finishPolish(result.changed ? '已修改 ' + result.changed + ' ' + unit + '并保存' + skipped + '。' : '选区文字无需修改。')
            } catch (e) { finishPolish(e.message) }
            return
          }
          const prompt = [
            data.instruction.trim().slice(0, 6000),
            '请用 Office 工具直接修改右栏中的「' + doc.path + '」。' + location + '。' + (doc.kind === 'docs' ? '请保留修订。' : ''),
            quote && '选区原文 ' + JSON.stringify(quote)
          ].filter(Boolean).join('\n')
          if (closed) return
          try {
            const input = conversation()
            const state = input.state.getSnapshot()
            if (state.phase !== 'plain') throw Error('输入框正忙，请稍后重试')
            if (state.draft || state.attachmentIds?.length) {
              if (!input.insertQuote(prompt)) throw Error('无法插入选区，请稍后重试')
              setNotice('选区已加入现有草稿，请检查后发送。')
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
          } catch (e) { setError(e.message) }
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
          afterSwitch.current = action === 'restore' ? '已回退，之前的内容可从历史版本找回。' : '已载入磁盘上的最新版本。'
          refresh(x => x + 1)
        } catch (e) { setNotice(e.message) }
        finally { switching.current = false }
      }
      async function toggleHistory() {
        if (versions) return setVersions(null)
        try { setVersions((await api(sessionId, 'history', { id: doc.id })).versions) }
        catch (e) { setNotice(e.message) }
      }
      return h('div', { className: 'dso' }, h('style', null, css),
        h('div', { className: 'bar' }, mark(path),
          h('strong', { className: 'cut', title: path }, path.split('/').pop()),
          button('历史版本', toggleHistory, { disabled: !doc || pending || polishing, 'aria-expanded': !!versions }),
          h('span', { className: 'label', role: 'status' }, pending ? '正在保存…' : polishing ? '正在修改…' : status.conflict ? '版本冲突' : status.dirty ? '未保存' : status.saved ? '已保存' : status.connected ? '已打开' : '正在连接…'),
          button('保存', () => save('save'), { className: 'primary', disabled: !doc || pending || polishing || status.conflict })),
        versions && h('section', { className: 'versions', 'aria-label': '历史版本' },
          h('div', { className: 'version' }, h('strong', { className: 'cut' }, '历史版本 · 最多保留 20 份'), button('关闭', () => setVersions(null))),
          !versions.length && h('div', { className: 'empty' }, '暂无历史版本。修改并保存后，可在这里找回之前的内容。'),
          versions.map(v => h('div', { key: v.id, className: 'version' },
            h('time', null, new Date(v.time).toLocaleString('zh-CN', { hour12: false })),
            h('span', { className: 'label' }, v.label + ' · ' + Math.ceil(v.size / 1024) + ' KB'),
            button(v.current ? '当前版本' : '回退', () => {
              if (window.confirm('确认回退到 ' + new Date(v.time).toLocaleString() + '？当前内容将先存入历史版本。')) {
                void changeVersion('restore', null, v.id)
              }
            }, { disabled: v.current || pending || polishing || status.conflict })))),
        status.conflict && h('div', { className: 'banner alert' }, h('span', null, '原文件已在外部更改，当前编辑内容仍保留。'),
          button('另存副本', () => save('copy')),
          button('保留我的版本', () => { if (window.confirm('将当前内容写回原文件？外部版本会存入历史版本。')) void save('keep') }),
          button('载入磁盘版本', () => { if (window.confirm('将当前内容存入历史版本，再载入磁盘版本？')) void changeVersion('reload', status.external) })),
        error && h('div', { className: 'banner alert', role: 'alert' }, h('span', null, error), button('重新连接', () => refresh(x => x + 1))),
        notice && h('div', { className: 'banner' }, h('span', null, notice), button('知道了', () => setNotice(''))),
        doc ? h('iframe', { title: 'Office 编辑器', ref: frame, src: doc.url, referrerPolicy: 'no-referrer',
          sandbox: 'allow-scripts allow-same-origin allow-forms allow-modals allow-downloads',
          allow: 'clipboard-read; clipboard-write; fullscreen; local-fonts' })
          : !error && h('div', { className: 'empty' }, '正在启动 GenOffice…'))
    }

    return {
      inject: ['slots', 'sessions', 'sidebarRightTabs', 'sidebarRight'],
      apply(ctx) {
        const unsaved = new Set()
        if (ctx.sidebarRight.registerCloseHandler) ctx.effect(() => ctx.sidebarRight.registerCloseHandler(id, (sessionId, tab) => {
          if (unsaved.has(sessionId + '/' + tab.id) && !window.confirm('当前内容尚未保存，确定要关闭吗？')) throw Error('已取消关闭')
        }))
        ctx.effect(() => ctx.sidebarRightTabs.register({
          id, kind: id, keepMounted: true, priority: 'extension',
          patterns: ['dsh-resource://file/session/**/*.docx', 'dsh-resource://file/session/**/*.xlsx', 'dsh-resource://file/session/**/*.pptx', '*.docx', '*.xlsx', '*.pptx'],
          canOpen: uri => !uri.startsWith('dsh-resource://file/') || !!filePath(uri),
          title: uri => filePath(uri).split('/').pop() || 'Office',
          guide: [{ id: 'office', order: 25, title: () => 'Office', description: () => 'Word、Excel、PowerPoint' }]
        }))
        function Body({ useTabInfo, sessionId }) {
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
          return h(React.Fragment, null, h('style', null, css), button([h('span', { key: 1, style: { display: 'flex' } }, icon()), 'Office'],
            () => ctx.sidebarRight.openTab(id), { className: 'dso-link', title: '在右侧栏打开 Office' }))
        }
        for (const [name, component, options] of [
          ['sidebar.right.pane.tab', Body, { key: id }],
          ['conversation.session.header.actions', Entry, { id, order: 20 }]
        ]) ctx.effect(() => ctx.slots.inject(name, () => ctx.slots.register({ name, ...options }, component)))
      }
    }
  }
})
