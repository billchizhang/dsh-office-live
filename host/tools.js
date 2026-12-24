// Changed in 2026 by the fork billchizhang/dsh-office-live
const text = (description, required = false) => ({ type: 'string', description, required })
const json = description => ({ type: 'json', description })
const document = text('当前会话内已打开的工作区相对路径，或由 office_list 返回的文档 ID。', true)
const output = { schema: { type: 'string' }, render: (_, value) => [{ type: 'text', text: value }] }

export function definitions(store) {
  function tool(name, description, parameters, run) {
    return {
      name, description, parameters, output,
      async execute(args, exec) {
        const session = exec.agent?.session?.id
        if (!session) throw Error('需要 DSH 会话')
        exec.signal?.throwIfAborted()
        const result = await run(args, session, exec.agent.session.header?.cwd)
        return typeof result === 'string' ? result : JSON.stringify(result)
      }
    }
  }
  function live(name, description, params, fn) {
    return tool(name, description, { document, ...params }, async (args, session) => {
      const doc = await store.resolveTarget(session, args.document)
      const target = await store.target(doc)
      const call = (name, input = {}) => store.runtime.call(name, { ...input, document: target.id })
      return fn(doc, args, call)
    })
  }
  return [
    tool('office_template', '用户要求套用模板时使用。list 列出本机 Word/PPT 模板。inspect 返回字段、版本和可替换的段落。create 按模板生成工作区新文件，保留母版和页眉页脚，不覆盖已有文件。生成后给出工作区文件链接。', {
      action: text('list、inspect 或 create', true),
      name: text('模板库中的完整文件名，包含扩展名。'),
      output: text('新文件名，不含路径。'),
      folder: text('工作区内已有的目标子目录，默认根目录。'),
      fields: json('占位符填充值对象，例如 {"项目名称":"年度总结"}。'),
      replacements: json('替换普通段落，例如 {"slide1.2":"项目进展"}。只用 inspect 返回的编号。'),
      version: text('inspect 返回的版本标识。指定 replacements 时必填。'),
      offset: { type: 'integer', description: 'inspect 的 next 值，用于继续查看下一批段落。' }
    }, async (args, session, cwd) => {
      if (!cwd) throw Error('请先选择本地工作区。')
      if (args.action === 'list') return store.templates.list()
      if (args.action === 'inspect') return store.templates.inspect(args.name, { offset: args.offset, includeText: true })
      if (args.action === 'create') return store.templates.create(cwd, args)
      throw Error('模板操作仅支持 list、inspect、create。')
    }),
    tool('office_list', '列出当前对话右栏正在编辑的 Office 文件及 ID。打开时请始终用 office 工具编辑这一份，勿用脚本覆盖磁盘文件。', {}, (_, session) => store.active(session)),
    live('office_read', '读取右栏中的实时内容，包括用户未保存的修改。Word 返回块，Excel 返回工作表和指定单元格，PPT 返回幻灯片与元素。', {
      sheet: text('Excel 工作表名称'), addresses: json('Excel 的 A1 地址数组，最多 100 个单元格。')
    }, (doc, args, call) => {
      if (doc.kind === 'sheets') return call('read_sheet', { sheet: args.sheet, addresses: args.addresses })
      return call(doc.kind === 'docs' ? 'read_document' : 'read_deck')
    }),
    live('office_guide', '查询编辑器操作的参数。先省略 tool 获取目录，再按名称查看。PPT 可指定 groups。', {
      tool: text('Word 或 Excel 的具体工具名'), groups: json('PPT 操作分组数组，如 ["text"]')
    }, async (doc, args, call) => {
      if (doc.kind === 'slides') return call('slide_ops_guide', { groups: args.groups })
      const guide = await call(doc.kind === 'docs' ? 'list_docx_tools' : 'list_xlsx_tools')
      if (!Array.isArray(guide.tools)) return guide
      if (!args.tool) return guide.tools.map(t => t.name)
      return guide.tools.find(t => t.name === args.tool) || '未找到工具'
    }),
    live('office_edit', '修改右栏文件并自动保存。Word 整段用 tool=replace_blocks，input={startBlockIndex,endBlockIndex,html}，索引从 0 开始，保留修订。局部选区用 replace_selection，input={html}。Excel、PPT 用一批 ops。仅参数不明时查 office_guide。保存成功后不必再调用 office_save。', {
      tool: text('office_guide 列出的操作名'), input: json('工具输入对象'), ops: json('Excel 或 PPT 操作数组')
    }, (doc, args, call) => store.edit(doc, async () => {
      if (doc.kind !== 'slides' && args.tool) {
        const word = doc.kind === 'docs'
        return call(word ? 'run_docx_tool' : 'run_xlsx_tool', {
          tool: args.tool, input: args.input || {}, ...(word && { track: true, author: 'DSH (AI)' })
        })
      }
      if (doc.kind === 'docs' || !Array.isArray(args.ops) || !args.ops.length) throw Error('请按 office_guide 提供参数')
      return call(doc.kind === 'sheets' ? 'apply_sheet_ops' : 'apply_slide_ops', { ops: args.ops })
    })),
    tool('office_save', '将右栏的编辑状态保存到原文件。遇到外部版本变更时请用户在右栏处理。', { document },
      async (args, session) => store.save(await store.resolveTarget(session, args.document)))
  ]
}
