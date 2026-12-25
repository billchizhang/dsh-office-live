// Changed in 2026 by the fork billchizhang/dsh-office-live
const text = (description, required = false) => ({ type: 'string', description, required })
const json = description => ({ type: 'json', description })
const document = text('Path of a file that is open in this conversation, relative to the workspace, or its document ID from office_list.', true)
const output = { schema: { type: 'string' }, render: (_, value) => [{ type: 'text', text: value }] }

export function definitions(store) {
  function tool(name, description, parameters, run) {
    return {
      name, description, parameters, output,
      async execute(args, exec) {
        const session = exec.agent?.session?.id
        if (!session) throw Error('This tool needs a conversation in DSH.')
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
    tool('office_template', 'Use this when the user asks for a template. list shows the local Word and PowerPoint templates. inspect gives the fields, the version, and the paragraphs that can be replaced. ' +
      'create makes a new file in the workspace from the template. It keeps the masters, headers, and footers, and it never overwrites a file. Then give the user a link to the file in the workspace.', {
      action: text('list, inspect, or create', true),
      name: text('Full file name of the template, with its extension.'),
      output: text('Name of the new file, without a path.'),
      folder: text('Folder in the workspace for the new file. It must exist. Default: the top folder of the workspace.'),
      fields: json('Object with the values of the fields, for example {"Project":"Annual summary"}.'),
      replacements: json('New text for ordinary paragraphs, for example {"slide1.2":"Progress of the project"}. Use only IDs from inspect.'),
      version: text('The version from inspect. Required with replacements.'),
      offset: { type: 'integer', description: 'The value next from inspect, to see the next paragraphs.' }
    }, async (args, session, cwd) => {
      if (!cwd) throw Error('Select a local workspace first.')
      if (args.action === 'list') return store.templates.list()
      if (args.action === 'inspect') return store.templates.inspect(args.name, { offset: args.offset, includeText: true })
      if (args.action === 'create') return store.templates.create(cwd, args)
      throw Error('The action must be list, inspect, or create.')
    }),
    tool('office_list', 'Lists the Office files that are open in the right sidebar of this conversation, with their IDs. While a file is open, always edit it with the office tools. Do not overwrite the file on the disk with a script.', {}, (_, session) => store.active(session)),
    live('office_read', 'Reads the live content in the right sidebar, with edits of the user that are not saved yet. Word gives blocks, Excel gives the sheets and the cells that you name, and PowerPoint gives slides and elements.', {
      sheet: text('Name of the Excel sheet'), addresses: json('Array of A1 addresses in Excel, 100 cells at most.')
    }, (doc, args, call) => {
      if (doc.kind === 'sheets') return call('read_sheet', { sheet: args.sheet, addresses: args.addresses })
      return call(doc.kind === 'docs' ? 'read_document' : 'read_deck')
    }),
    live('office_guide', 'Shows the parameters of the editor tools. Leave out tool to get the list, then ask for one by its name. For PowerPoint, you can give groups.', {
      tool: text('Name of one Word or Excel tool'), groups: json('Array of groups of PowerPoint operations, for example ["text"]')
    }, async (doc, args, call) => {
      if (doc.kind === 'slides') return call('slide_ops_guide', { groups: args.groups })
      const guide = await call(doc.kind === 'docs' ? 'list_docx_tools' : 'list_xlsx_tools')
      if (!Array.isArray(guide.tools)) return guide
      if (!args.tool) return guide.tools.map(t => t.name)
      return guide.tools.find(t => t.name === args.tool) || 'There is no tool with this name.'
    }),
    live('office_edit', 'Changes a file in the right sidebar and saves it. Word, full paragraphs: tool=replace_blocks, input={startBlockIndex,endBlockIndex,html}. The numbers start at 0, and the change is tracked. ' +
      'Word, selected text: replace_selection, input={html}. Excel and PowerPoint: one batch of ops. Use office_guide only when a parameter is not clear. After a successful save, do not call office_save.', {
      tool: text('Name of a tool from office_guide'), input: json('Object with the input of the tool'), ops: json('Array of Excel or PowerPoint operations')
    }, (doc, args, call) => store.edit(doc, async () => {
      if (doc.kind !== 'slides' && args.tool) {
        const word = doc.kind === 'docs'
        return call(word ? 'run_docx_tool' : 'run_xlsx_tool', {
          tool: args.tool, input: args.input || {}, ...(word && { track: true, author: 'DSH (AI)' })
        })
      }
      if (doc.kind === 'docs' || !Array.isArray(args.ops) || !args.ops.length) throw Error('Give the parameters as in office_guide.')
      return call(doc.kind === 'sheets' ? 'apply_sheet_ops' : 'apply_slide_ops', { ops: args.ops })
    })),
    tool('office_save', 'Saves the present state in the right sidebar to the original file. If another program changed the file, ask the user to solve this in the right sidebar.', { document },
      async (args, session) => store.save(await store.resolveTarget(session, args.document)))
  ]
}
