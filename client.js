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
        'panel.name': 'DSH MS Office Editor, based on DSH Office Live',
        'close.confirm': 'The current content is not saved. Close it anyway?',
        'close.cancelled': 'The file stays open',
        'close.review': 'Close the file? The review stays, and the original file has not changed. You can continue later.',
        'close.latest': 'Your latest edits are not saved in the draft.',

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
        'state.review': 'In review',
        'state.saved': 'Saved',
        'state.open': 'Open',
        'state.connecting': 'Connecting…',
        'state.closed': 'Not open',

        'history.title': 'Versions',
        'history.limit': 'Older versions · at most 20 are kept',
        'history.close': 'Close',
        'history.empty': 'There are no older versions yet. After you change and save the file, you can get its earlier content back here.',
        'history.current': 'Current version',
        'history.restore': 'Restore',
        'history.confirm': 'Restore the version from {time}? The current content is kept under "Versions".',

        'review.open': 'Review open. Original file: no change',
        'review.outside': 'Review open',
        'review.count.one': '{count} open change',
        'review.count.other': '{count} open changes',
        'review.title.one': '{count} agent change',
        'review.title.other': '{count} agent changes',
        'review.was': 'Was',
        'review.now': 'Now',
        'review.empty': 'empty',
        'review.blank': 'empty paragraph or row',
        'review.object': '[picture or object]',
        'review.moved': '{place}, moved from {from}',
        'review.typed': 'Has text that you typed',
        'review.keep': 'Keep',
        'review.discard': 'Discard',
        'review.keepall': 'Keep all',
        'review.discardall': 'Discard all',
        'review.kept': 'Kept',
        'review.discarded': 'Discarded',
        'review.edited': 'Changed by you',
        'review.changed': 'The list has changed in the meantime. Nothing was decided. Check it again.',
        'review.saved': 'The review is finished, and the file is saved. The older version is under "Versions".',
        'review.unchanged': 'All changes were discarded. The original file is the same as before.',
        'review.original': 'Open the original file',
        'review.leave': 'Open the original file? The review ends, and its changes are not in the file. The draft goes to "Versions" if it can still be read.',
        'review.left': 'The original file is open. The draft of the review is under "Versions".',
        'review.nodraft': 'The original file is open. No draft of the review was found.',
        'review.decided': 'The review is finished. The original file is not saved yet. Press Save.',
        'review.copy.one': 'The copy also has the {count} change that you have not decided. Save the copy?',
        'review.copy.other': 'The copy also has the {count} changes that you have not decided. Save the copy?',
        'review.restore': 'Restore the version from {time}? The review ends, and its changes are not in the file any more. The current content is kept under "Versions".',
        'review.replace': 'Load the version from the disk? The review ends, and its changes are not in the file any more. Your current content is kept under "Versions".',
        'review.conflict': 'The original file has changed outside the panel. Finish the review first, and then you can keep your version.',
        'review.recovered': 'A change of the agent was not finished, so it was removed. The file has the content from before it.',
        'review.aside': 'Some of your last edits are not in the file. You can find them under "Versions".',
        'review.elsewhere.one': 'This file has a review with {count} open change in {place}. Here you see the file without it.',
        'review.elsewhere.other': 'This file has a review with {count} open changes in {place}. Here you see the file without them.',
        'review.conversation': 'the conversation "{title}"',
        'review.another': 'another conversation',
        'missing.text': 'The original file was moved or deleted. Your draft is safe. Save a copy, or put the file back.',

        'kind.sort': 'Sort',
        'kind.rows': 'Rows or columns',
        'kind.cells': 'Filled, copied, or moved cells',
        'kind.format': 'Format',
        'kind.rich': 'Text with several formats',
        'kind.formula': 'Special formulas',
        'kind.sheet': 'Sheets',
        'kind.page': 'Page setup',
        'kind.header': 'Header or footer',
        'kind.watermark': 'Watermark',
        'kind.style': 'Styles',
        'kind.paragraph': 'Paragraph format',
        'kind.comment': 'Comments',
        'kind.footnote': 'Footnotes',
        'kind.endnote': 'Endnotes',
        'kind.chart': 'Chart or picture',
        'kind.table': 'Table',
        'kind.filter': 'Filter',
        'kind.protected': 'Change in a protected document',
        'kind.object': 'Other change, for example a chart or a picture',
        'kind.any': 'Other change',
        'batch.cells.one': '{count} cell',
        'batch.cells.other': '{count} cells',
        'batch.earlier.one': 'Also has {count} earlier change',
        'batch.earlier.other': 'Also has {count} earlier changes',
        'batch.nomark': 'Word shows no mark for this change.',
        'batch.somemarks': 'Word does not mark all of this change.',
        'batch.protected': 'Keep leaves the marks of Word in the file.',
        'batch.typed.one': 'Discard this? What you typed in {count} change also goes away.',
        'batch.typed.other': 'Discard this? What you typed in {count} changes also goes away.',
        'batch.question': 'Discard this? The file goes back to the content from before the change. This also goes away:',
        'batch.edits': '• What you typed after it',
        'batch.changes.one': '• {count} later agent change',
        'batch.changes.other': '• {count} later agent changes',
        'batch.decisions.one': '• Your decision on {count} change, which then waits for you again',
        'batch.decisions.other': '• Your decisions on {count} changes, which then wait for you again',
        'batch.versions': 'The present content is kept under "Versions".',
        'batch.back': 'The change was discarded. The file has the content from before it.',

        'slide.title.one': 'Slide',
        'slide.title.other': 'Slides',
        'slide.goto': 'Go to slide {place}',
        'slide.elements.one': '{count} changed element',
        'slide.elements.other': '{count} changed elements',
        'slide.new.one': 'New slide: {list}',
        'slide.new.other': 'New slides: {list}',
        'slide.deleted.one': 'Deleted slide: {list}',
        'slide.deleted.other': 'Deleted slides: {list}',
        'slide.gone.one': 'Deleted element: {list}',
        'slide.gone.other': 'Deleted elements: {list}',
        'slide.notes.one': 'Notes: slide {list}',
        'slide.notes.other': 'Notes: slides {list}',
        'slide.settings.one': 'Background, layout, animation, or other settings: slide {list}',
        'slide.settings.other': 'Background, layout, animation, or other settings: slides {list}',
        'slide.order': 'New order of the slides',
        'slide.layout': 'Layout',
        'slide.theme': 'Theme',
        'slide.master': 'Master',
        'slide.used.one': '{kind} (on {count} slide)',
        'slide.used.other': '{kind} (on {count} slides)',
        'slide.size': 'Slide size',
        'slide.fonts': 'Fonts in the file',
        'slide.sections': 'Sections',
        'slide.file': 'Full presentation, because its slides cannot be compared one by one',
        'slide.frame': 'Agent change {number}',
        'slide.question': 'Discard this? The slides go back to the content from before the change. This also goes away:',
        'slide.later': '• Agent change {number}: {place}',
        'slide.keptlater': '• Agent change {number}, which you kept: {place}',
        'slide.edits.one': '• Your edits on slide {list}',
        'slide.edits.other': '• Your edits on slides {list}',
        'slide.yourorder': '• Your changes to the order or the sections of the slides',
        'slide.alledits': '• All that you edited after it',
        'slide.back': 'The change was discarded. The other slides are as they were.',

        'switch.review': 'Review agent changes before saving',
        'switch.stays': 'The open review stays until you decide. After that, changes of the agent save directly.',

        'conflict.text': 'The original file has changed outside the panel. Your current edits are still here.',
        'conflict.copy': 'Save a copy',
        'conflict.keep': 'Keep my version',
        'conflict.overwrite': 'Write your content to the original file? The outside version is kept under "Versions".',
        'conflict.load': 'Load the version on the disk',
        'conflict.replace': 'Load the version from the disk? Your current content is kept under "Versions".',

        'notice.close': 'OK',
        'notice.copied': 'Saved as {file}',
        'notice.held': 'Your edits are in the draft. The original file waits for the review.',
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
        'quick.held.one': 'Changed {count} cell{skipped}. The original file waits for the review.',
        'quick.held.other': 'Changed {count} cells{skipped}. The original file waits for the review.',
        'quick.heldboxes.one': 'Changed {count} text box{skipped}. The original file waits for the review.',
        'quick.heldboxes.other': 'Changed {count} text boxes{skipped}. The original file waits for the review.',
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
        'panel.name': 'DSH MS Office Editor，基于 DSH Office Live',
        'close.confirm': '当前内容尚未保存，确定要关闭吗？',
        'close.cancelled': '已取消关闭',
        'close.review': '确定要关闭吗？审阅会保留，原文件未更改，之后可以继续。',
        'close.latest': '最近的编辑尚未存入草稿。',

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
        'state.review': '等待审阅',
        'state.saved': '已保存',
        'state.open': '已打开',
        'state.connecting': '正在连接…',
        'state.closed': '未打开',

        'history.title': '历史版本',
        'history.limit': '历史版本 · 最多保留 20 份',
        'history.close': '关闭',
        'history.empty': '暂无历史版本。修改并保存后，可在这里找回之前的内容。',
        'history.current': '当前版本',
        'history.restore': '回退',
        'history.confirm': '确认回退到 {time}？当前内容将先存入历史版本。',

        'review.open': '审阅中。原文件未更改',
        'review.outside': '审阅中',
        'review.count.one': '{count} 处修改待处理',
        'review.count.other': '{count} 处修改待处理',
        'review.title.one': 'AI 修改了 {count} 处',
        'review.title.other': 'AI 修改了 {count} 处',
        'review.was': '原',
        'review.now': '新',
        'review.empty': '空',
        'review.blank': '空段落或空行',
        'review.object': '[图片或对象]',
        'review.moved': '{place}，原为第 {from} 个',
        'review.typed': '含有你输入的内容',
        'review.keep': '保留',
        'review.discard': '放弃',
        'review.keepall': '全部保留',
        'review.discardall': '全部放弃',
        'review.kept': '已保留',
        'review.discarded': '已放弃',
        'review.edited': '你已修改',
        'review.changed': '列表刚刚有变化，没有处理任何修改。请重新查看。',
        'review.saved': '审阅已完成，文件已保存。之前的内容可从历史版本找回。',
        'review.unchanged': '已放弃全部修改。原文件与之前相同。',
        'review.original': '打开原文件',
        'review.leave': '打开原文件？审阅将结束，文件中不会有这些修改。草稿如果还能读取，会存入历史版本。',
        'review.left': '已打开原文件。审阅的草稿已存入历史版本。',
        'review.nodraft': '已打开原文件。没有找到审阅的草稿。',
        'review.decided': '审阅已完成，原文件尚未保存。请点击「保存」。',
        'review.copy.one': '副本也会包含 {count} 处尚未处理的修改。要另存吗？',
        'review.copy.other': '副本也会包含 {count} 处尚未处理的修改。要另存吗？',
        'review.restore': '确认回退到 {time}？审阅将结束，文件中不再有这些修改。当前内容将先存入历史版本。',
        'review.replace': '载入磁盘版本？审阅将结束，文件中不再有这些修改。当前内容将先存入历史版本。',
        'review.conflict': '原文件已在外部更改。请先完成审阅，之后可以保留你的版本。',
        'review.recovered': 'AI 有一处修改没有完成，已撤销。文件内容与该修改之前相同。',
        'review.aside': '最近的部分编辑不在文件中，可从历史版本找回。',
        'review.elsewhere.one': '{place}中正在审阅此文件，{count} 处修改待处理。这里显示的文件不含这处修改。',
        'review.elsewhere.other': '{place}中正在审阅此文件，{count} 处修改待处理。这里显示的文件不含这些修改。',
        'review.conversation': '会话「{title}」',
        'review.another': '另一个会话',
        'missing.text': '原文件已被移动或删除，草稿仍然保留。请另存副本，或将原文件放回原处。',

        'kind.sort': '排序',
        'kind.rows': '行或列',
        'kind.cells': '填充、复制或移动的单元格',
        'kind.format': '格式',
        'kind.rich': '含多种格式的文字',
        'kind.formula': '特殊公式',
        'kind.sheet': '工作表',
        'kind.page': '页面设置',
        'kind.header': '页眉或页脚',
        'kind.watermark': '水印',
        'kind.style': '样式',
        'kind.paragraph': '段落格式',
        'kind.comment': '批注',
        'kind.footnote': '脚注',
        'kind.endnote': '尾注',
        'kind.chart': '图表或图片',
        'kind.table': '表格',
        'kind.filter': '筛选',
        'kind.protected': '受保护文档中的修改',
        'kind.object': '其他修改，例如图表或图片',
        'kind.any': '其他修改',
        'batch.cells.one': '{count} 个单元格',
        'batch.cells.other': '{count} 个单元格',
        'batch.earlier.one': '包含之前的 {count} 处修改',
        'batch.earlier.other': '包含之前的 {count} 处修改',
        'batch.nomark': 'Word 中不会标出这处修改。',
        'batch.somemarks': 'Word 中只标出了这处修改的一部分。',
        'batch.protected': '保留后，Word 的修订标记仍留在文件中。',
        'batch.typed.one': '放弃吗？你在 {count} 处修改中输入的内容也会一并移除。',
        'batch.typed.other': '放弃吗？你在 {count} 处修改中输入的内容也会一并移除。',
        'batch.question': '放弃这处修改？文件将恢复到修改之前的内容。以下内容也会一并移除：',
        'batch.edits': '• 你在这之后的编辑',
        'batch.changes.one': '• AI 之后的 {count} 处修改',
        'batch.changes.other': '• AI 之后的 {count} 处修改',
        'batch.decisions.one': '• 你对 {count} 处修改的决定，之后需要重新处理',
        'batch.decisions.other': '• 你对 {count} 处修改的决定，之后需要重新处理',
        'batch.versions': '当前内容将先存入历史版本。',
        'batch.back': '已放弃这处修改。文件内容与修改之前相同。',

        'slide.title.one': '幻灯片',
        'slide.title.other': '幻灯片',
        'slide.goto': '转到幻灯片 {place}',
        'slide.elements.one': '{count} 个元素有修改',
        'slide.elements.other': '{count} 个元素有修改',
        'slide.new.one': '新增幻灯片：{list}',
        'slide.new.other': '新增幻灯片：{list}',
        'slide.deleted.one': '已删除幻灯片：{list}',
        'slide.deleted.other': '已删除幻灯片：{list}',
        'slide.gone.one': '已删除元素：{list}',
        'slide.gone.other': '已删除元素：{list}',
        'slide.notes.one': '备注：幻灯片 {list}',
        'slide.notes.other': '备注：幻灯片 {list}',
        'slide.settings.one': '背景、版式、动画或其他设置：幻灯片 {list}',
        'slide.settings.other': '背景、版式、动画或其他设置：幻灯片 {list}',
        'slide.order': '幻灯片的新顺序',
        'slide.layout': '版式',
        'slide.theme': '主题',
        'slide.master': '母版',
        'slide.used.one': '{kind}（用于 {count} 张幻灯片）',
        'slide.used.other': '{kind}（用于 {count} 张幻灯片）',
        'slide.size': '幻灯片大小',
        'slide.fonts': '文件中的字体',
        'slide.sections': '节',
        'slide.file': '整份演示文稿，无法逐页比较',
        'slide.frame': 'AI 修改 {number}',
        'slide.question': '放弃这处修改？这些幻灯片将恢复到修改之前的内容。以下内容也会一并移除：',
        'slide.later': '• AI 修改 {number}：{place}',
        'slide.keptlater': '• AI 修改 {number}（你已保留）：{place}',
        'slide.edits.one': '• 你在幻灯片 {list} 上的编辑',
        'slide.edits.other': '• 你在幻灯片 {list} 上的编辑',
        'slide.yourorder': '• 你对幻灯片顺序或节的调整',
        'slide.alledits': '• 你在这之后的全部编辑',
        'slide.back': '已放弃这处修改。其他幻灯片保持不变。',

        'switch.review': '保存前审阅 AI 的修改',
        'switch.stays': '当前审阅会保留，直到你处理完毕。之后 AI 的修改会直接保存。',

        'conflict.text': '原文件已在外部更改，当前编辑内容仍保留。',
        'conflict.copy': '另存副本',
        'conflict.keep': '保留我的版本',
        'conflict.overwrite': '将当前内容写回原文件？外部版本会存入历史版本。',
        'conflict.load': '载入磁盘版本',
        'conflict.replace': '将当前内容存入历史版本，再载入磁盘版本？',

        'notice.close': '知道了',
        'notice.copied': '已另存为 {file}',
        'notice.held': '你的编辑已存入草稿。原文件将在审阅完成后更新。',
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
        'quick.held.one': '已修改 {count} 个单元格{skipped}。原文件将在审阅完成后更新。',
        'quick.held.other': '已修改 {count} 个单元格{skipped}。原文件将在审阅完成后更新。',
        'quick.heldboxes.one': '已修改 {count} 个文本框{skipped}。原文件将在审阅完成后更新。',
        'quick.heldboxes.other': '已修改 {count} 个文本框{skipped}。原文件将在审阅完成后更新。',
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
      if (!response.ok) throw Object.assign(Error(data.error), { key: data.key })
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
      '.dso .review{display:flex;flex-direction:column;max-height:45%;min-height:0;flex:none;border-bottom:1px solid var(--line)}.dso .review .bar{min-height:0;border:0}.dso .review ul{list-style:none;margin:0;padding:0 6px;overflow:auto;min-height:0}',
      '.dso .review li{padding:4px 8px 7px;border-top:1px solid var(--line)}.dso .review li[aria-current]{background:var(--hover);box-shadow:inset 3px 0 #b45309}.dso .review li>div{display:flex;align-items:baseline;gap:8px}.dso .review li button{color:#4575dc}.dso .review .label:not(.cut){flex:none}.dso .review li .label:first-child{min-width:2.4em}',
      '.dso .review .slide{display:inline;margin:0 -3px;padding:0 3px;font-weight:600;text-decoration:underline;text-underline-offset:2px}',
      '.dso .review .kind{flex:1;min-width:0;overflow-wrap:anywhere}.dso .review p{margin:0;overflow-wrap:anywhere}',
      '.dso .review .text{min-width:0;white-space:pre-wrap;overflow-wrap:anywhere;overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3}',
      '.dso .foot{display:flex;margin-top:auto;align-items:center;gap:7px;padding:6px 10px;border-top:1px solid var(--line);font-size:12px;flex:none}.dso .foot input{margin:0;flex:none}.dso label.foot{cursor:pointer}',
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
              h('span', { className: 'label' }, row.folder ? t('files.folder') : ext(row.name).toUpperCase())))),
        h('div', { className: 'foot' }, t('panel.name')))
    }

    // The keys of the host part for a review that cannot go on.
    const stuck = /^review\.(?:broken|newer)$/
    // The changes of the agent, and what the user decided. Word and Excel have the same list.
    const decided = { kept: 'review.kept', discarded: 'review.discarded', edited: 'review.edited' }
    // What a Discard of a batch also removes. The user sees this before it happens.
    const question = ({ texts, edits, changes, decisions }) => [
      texts ? many('batch.typed', texts) : t('batch.question'), edits && t('batch.edits'), changes && many('batch.changes', changes),
      decisions && many('batch.decisions', decisions), t('batch.versions')
    ].filter(Boolean).join('\n')
    // PowerPoint: the words for each change of a line that has no frame in the editor.
    const wholes = {
      layout: 'slide.layout', theme: 'slide.theme', master: 'slide.master',
      size: 'slide.size', fonts: 'slide.fonts', sections: 'slide.sections', file: 'slide.file'
    }
    // Four or more slides in a row are one range, because a new theme can change hundreds of them.
    const runsOf = slides => slides.reduce((runs, slide) => {
      const last = runs.at(-1)?.at(-1)
      if (last?.place === slide.place - 1 && (last.index === undefined) === (slide.index === undefined)) runs.at(-1).push(slide)
      else runs.push([slide])
      return runs
    }, []).flatMap(run => run.length > 3 ? [run] : run.map(slide => [slide]))
    const nameOf = run => run[0].place + (run.length > 1 ? '–' + run.at(-1).place : '')
    const placesOf = slides => runsOf(slides).map(nameOf).join(', ')
    function wordsOf({ slides, order, shared, other }) {
      const elements = slides.flatMap(slide => slide.elements).length
      const gone = slides.flatMap(({ gone }) => gone).map(name => name || t('review.object'))
      const used = kind => new Set(shared.filter(part => part.kind === kind).flatMap(part => part.slides)).size
      const listed = (is, text) => { const some = slides.filter(is); return some.length > 0 && text(some.length, { list: placesOf(some) }) }
      return [
        elements > 0 && many('slide.elements', elements),
        listed(({ state }) => state === 'new', (count, values) => many('slide.new', count, values)),
        listed(({ state }) => state === 'deleted', (count, values) => many('slide.deleted', count, values)),
        gone.length > 0 && many('slide.gone', gone.length, { list: gone.slice(0, 8).join(', ') + (gone.length > 8 ? ' +' + (gone.length - 8) : '') }),
        listed(({ notes }) => notes, (count, values) => many('slide.notes', count, values)),
        listed(({ slide }) => slide, (count, values) => many('slide.settings', count, values)),
        order && t('slide.order'),
        ...[...new Set(shared.map(({ kind }) => kind))].map(kind => used(kind) ? many('slide.used', used(kind), { kind: t(wholes[kind]) }) : t(wholes[kind])),
        ...new Set(other.map(kind => t(wholes[kind] || 'kind.any')))
      ].filter(Boolean)
    }
    const titleOf = line => line.slides.length ? many('slide.title', line.slides.length) + ' ' + placesOf(line.slides) : wordsOf(line).join(' · ')
    const slideQuestion = ({ edits, slides, order, calls }, lines) => [
      t('slide.question'),
      ...(calls.length > 8 ? [many('batch.changes', calls.length)] : lines.filter(line => calls.includes(line.id))
        .map(line => t(line.state === 'kept' ? 'slide.keptlater' : 'slide.later', { number: line.call, place: titleOf(line) }))),
      slides.length > 0 && many('slide.edits', slides.length, { list: placesOf(slides.map(place => ({ place }))) }),
      order && t('slide.yourorder'), edits && t('slide.alledits'), t('batch.versions')
    ].filter(Boolean).join('\n')
    // The number of a slide goes to it. A deleted slide has no place in the editor.
    function Slides({ line, go }) {
      if (!line.slides.length) return h('strong', { className: 'kind' }, line.call + '. ' + titleOf(line))
      const number = run => button(nameOf(run), event => {
        event.stopPropagation()
        go(line, run[0])
      }, { className: 'slide', title: t('slide.goto', { place: run[0].place }) })
      return h('strong', { className: 'kind' }, line.call + '. ' + many('slide.title', line.slides.length), ' ', runsOf(line.slides).map((run, i) => (
        h(React.Fragment, { key: i }, i > 0 && ', ', run[0].index === undefined ? nameOf(run) : number(run)))))
    }
    function Batch({ line, word }) {
      const is = kind => line.kinds.includes(kind)
      const note = word && t(is('protected') ? 'batch.protected' : line.count ? 'batch.somemarks' : 'batch.nomark')
      const parts = [!word && line.count && many('batch.cells', line.count), line.earlier && many('batch.earlier', line.earlier), note]
      return h('p', { className: 'label' }, parts.filter(Boolean).join(' · '))
    }
    const kinds = {
      sort: 'kind.sort', rows: 'kind.rows', cells: 'kind.cells', format: 'kind.format', rich: 'kind.rich', formula: 'kind.formula', sheet: 'kind.sheet',
      page: 'kind.page', header: 'kind.header', watermark: 'kind.watermark', style: 'kind.style', paragraph: 'kind.paragraph', comment: 'kind.comment',
      footnote: 'kind.footnote', endnote: 'kind.endnote', chart: 'kind.chart', table: 'kind.table', filter: 'kind.filter', protected: 'kind.protected'
    }

    function Review({ lines, word, selected, here, busy, select, pick, decide, go }) {
      const at = Math.max(0, lines.findIndex(line => line.id === selected))
      function keys(event) {
        if (event.ctrlKey || event.metaKey || event.altKey) return
        const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
        const decision = { k: 'keep', d: 'discard' }[event.key.toLowerCase()]
        if (!step && !decision) return
        event.preventDefault()
        if (step) pick(lines[Math.min(Math.max(at + step, 0), lines.length - 1)])
        // A key that stays down must not decide on one line after the other.
        else if (!event.repeat && lines[at].state === 'open') decide(decision, lines[at])
      }
      const value = (name, side) => {
        // Word has a sign for all that is no text, and a new row has only ends of lines.
        const given = side?.formula || (side?.text ?? side)
        const text = given && !given.trim() && word ? t('review.blank') : given?.replaceAll('\ufffc', t('review.object'))
        return h('div', null, h('span', { className: 'label' }, t(name)),
          text ? h('span', { className: 'text', title: text }, text) : h('span', { className: 'text label' }, t('review.empty')))
      }
      const choice = (name, key, decision, line) => button(t(name), event => { event?.stopPropagation(); decide(decision, line) },
        { disabled: busy, title: t(name) + ' (' + key + ')', 'aria-keyshortcuts': key })
      const place = line => {
        const at = line.sheet ? line.cell : t('place.block', { start: line.block + 1 })
        return line.moved ? t('review.moved', { place: at, from: line.from + 1 }) : at
      }
      // The same text two times is a moved paragraph or a new format.
      const sides = line => word && line.old === line.new ? [value(line.moved ? 'review.now' : 'kind.format', line.new)]
        : [value('review.was', line.old), value('review.now', line.new),
            word && line.edited && line.state === 'open' && h('p', { className: 'label' }, t('review.typed'))]
      const title = line => {
        if (line.slides) return h(Slides, { line, go })
        if (!line.batch) return h('strong', null, place(line))
        return h('strong', { className: 'kind' }, line.kinds.map(kind => t(kinds[kind] || (word ? 'kind.object' : 'kind.any'))).join(t('list.semicolon')))
      }
      const content = line => {
        // With no slide, the title has these words.
        if (line.slides) return line.slides.length > 0 && h('p', { className: 'label' }, wordsOf(line).join(' · '))
        return line.batch ? h(Batch, { line, word }) : sides(line)
      }
      return h('section', { className: 'review', 'aria-label': many('review.title', lines.length) },
        h('div', { className: 'bar' }, h('strong', { className: 'cut' }, many('review.title', lines.length))),
        h('ul', { onKeyDown: keys }, lines.map((line, i) => h('li', {
          key: line.id, ref: line.id === selected ? here : undefined, tabIndex: i === at ? 0 : -1,
          'aria-current': line.id === selected ? 'true' : undefined, onFocus: () => select(line.id), onClick: () => pick(line)
        },
          h('div', null, title(line),
            !line.batch && h('span', { className: 'cut label', title: line.sheet }, line.sheet || ''),
            line.state === 'open'
              ? h(React.Fragment, null, choice('review.keep', 'K', 'keep', line), choice('review.discard', 'D', 'discard', line))
              : h('span', { className: 'label' }, t(decided[line.state]))),
          content(line)))),
        h('div', { className: 'bar' }, h('span', { className: 'cut' }),
          button(t('review.discardall'), () => decide('discard'), { disabled: busy }),
          button(t('review.keepall'), () => decide('keep'), { disabled: busy })))
    }

    // One setting for all files. Another tab can change it, so each tab asks again when the user comes to it.
    function Switch({ sessionId, visible, changed, problem }) {
      const [on, setOn] = useState(true)
      const set = review => api(sessionId, 'settings', { review }).then(answer => setOn(answer.review !== false))
      useEffect(() => { if (visible) set().catch(() => {}) }, [sessionId, visible])
      return h('label', { className: 'foot' },
        h('input', { type: 'checkbox', checked: on, onChange: e => {
          const review = e.target.checked
          set(review).then(() => changed(review)).catch(problem)
        } }), t('switch.review'))
    }

    // The messages about the state that the file had before the next change.
    const [finished, untouched, restored, loaded] = ['review.saved', 'review.unchanged', 'notice.restored', 'notice.loaded'].map(key => () => t(key))
    const past = [finished, untouched, restored, loaded]

    function Editor({ sessionId, path, conversation, visible, remember, titleOf }) {
      const [doc, setDoc] = useState()
      const [status, setStatus] = useState({})
      // `text` is a function, so that a message on the screen follows a change of the language.
      const [error, setError] = useState(null)
      const [notice, setNotice] = useState(null)
      const fail = (text, key) => setError(text ? { text, key } : null)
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
      const { state: reviewing, open: waiting } = status.review || {}
      const inReview = reviewing === 'open'
      const reviewed = inReview || reviewing === 'decided'
      const [lines, setLines] = useState(null)
      const [selected, select] = useState(null)
      const [deciding, setDeciding] = useState(false)
      // Lines that stay discarded after the file went back to the content from before a batch.
      const [rest, setRest] = useState(null)
      const again = useRef(null)
      const busy = pending || polishing || deciding || !!rest
      const here = useRef()
      // `now` is for the functions that a message of the editor or a slow answer calls later.
      const now = useRef({})
      Object.assign(now.current, { lines, reviewing, notice, rest })
      const before = useRef()
      const leaving = useRef(false)
      useEffect(() => remember(status.dirty || status.conflict || busy, reviewed), [status.dirty, status.conflict, busy, reviewed, remember])
      useEffect(() => {
        let current = true
        setDoc(null)
        fail()
        setStatus({})
        tell(afterSwitch.current)
        afterSwitch.current = null
        setVersions(null)
        setLines(null)
        select(null)
        switching.current = false
        setRest(again.current)
        again.current = null
        const endReview = leaving.current || undefined
        leaving.current = false
        api(sessionId, 'open', { path, endReview }).then(value => {
          if (!current) return
          const { recovered, aside, elsewhere } = value
          const { notice } = now.current
          // The other review is named one time, and not with each new opening.
          const other = now.current.told !== path && elsewhere
          if (other) now.current.told = path
          const title = other && titleOf(other.session)
          const texts = [notice?.text, endReview && (() => t(value.draft ? 'review.left' : 'review.nodraft')), recovered && (() => t('review.recovered')),
            aside && (() => t('review.aside')),
            other && (() => many('review.elsewhere', other.count, { place: title ? t('review.conversation', { title }) : t('review.another') }))].filter(Boolean)
          if (texts.length) tell(texts.length > 1 ? () => texts.map(text => text()).join(' ') : texts[0])
          const url = new URL(value.url)
          if (window.location.hostname === 'localhost') url.hostname = 'localhost'
          url.searchParams.set('host', window.location.origin)
          setStatus({ review: value.review })
          setDoc({ ...value, url: url.href, origin: url.origin })
        }).catch(e => { if (current) fail(() => e.message, e.key) })
        return () => { current = false }
      }, [sessionId, path, revision])
      // The end of a review can come from the list, a save, or an edit of the last open cell.
      useEffect(() => {
        if (reviewing === 'none' && (before.current === 'open' || before.current === 'decided')) tell(finished)
        if (reviewing === 'open' && past.includes(now.current.notice?.text)) tell()
        before.current = reviewing
      }, [reviewing])
      // A fault loads the list again with the next status.
      useEffect(() => {
        if (inReview && status.connected && lines?.version !== status.review.version && !now.current.loading) void loadReview()
        if (rest && inReview && status.connected) void decide('discard', null, false, rest)
      }, [status])
      useEffect(() => {
        const line = here.current
        if (!line) return
        line.scrollIntoView({ block: 'nearest' })
        // The user can be in the document again, and there a letter must not decide.
        if (now.current.focus && window.document?.activeElement !== frame.current) line.focus({ preventScroll: true })
        now.current.focus = false
      }, [selected, lines])
      // A list also says where the slides are now. So a new language needs a new list, and an older one is not sent again.
      useEffect(() => {
        boxTexts()
        if (doc?.kind === 'slides' && now.current.reviewing === 'open') void loadReview()
      }, [active])
      useEffect(() => {
        if (doc?.kind !== 'slides' || !lines) return
        const open = inReview ? lines.changes.filter(line => line.state === 'open') : []
        const frames = open.flatMap(line => line.slides.map(({ index, elements, state, slide }) => (
          { index, elements, whole: state === 'new' || (slide && !elements.length), label: t('slide.frame', { number: line.call }) })))
        send({ type: 'dsh:review-frames', slides: frames.filter(({ index, elements, whole }) => index !== undefined && (elements.length || whole)) })
      }, [lines, inReview])
      const send = data => frame.current?.contentWindow?.postMessage(data, doc.origin)
      const goto = slide => { if (slide) send({ type: 'dsh:review-goto', index: slide.index }) }
      function go(line, slide) {
        select(line.id)
        goto(slide)
      }
      function boxTexts() {
        if (doc?.kind !== 'sheets') return
        frame.current?.contentWindow?.postMessage({ type: 'dsh:review-texts', was: t('review.was'), empty: t('review.empty'),
          keep: t('review.keep'), discard: t('review.discard') }, doc.origin)
      }
      const problem = e => tell(() => e.message)
      // Some fields of the editor, for example the notes of a slide, pass their text on only when they lose the focus. A mouse click
      // takes the focus from them, but a press by an assistive program does not.
      const passOn = () => { if (frame.current && window.document?.activeElement === frame.current) frame.current.blur() }
      // The editor also gets its marks with this question, when it has a new page.
      async function loadReview(next) {
        const key = now.current.loading = (now.current.last || 0) + 1
        now.current.last = key
        try {
          const { changes = [], ...review } = await api(sessionId, 'review', { id: doc.id })
          if (key !== now.current.last) return
          const ended = now.current.reviewing === 'open' && review.state === 'decided'
          setLines({ version: review.version, changes })
          setStatus(s => ({ ...s, review }))
          if (next) {
            const at = changes.findIndex(line => line.id === next)
            const open = line => line.state === 'open'
            select((changes.slice(at).find(open) || changes.find(open))?.id)
            now.current.focus = true
          }
          // The user typed over the last open cell. This was the last decision.
          if (ended) await save('sync')
        } catch {} finally { if (key === now.current.loading) now.current.loading = 0 }
      }
      // Shows the place of a line. With a slow editor, only the last selected one counts.
      async function pick(line) {
        const { current } = now
        current.focus = true
        if (line.slides) return go(line, line.slides.find(({ index }) => index !== undefined))
        select(line.id)
        current.wanted = line.state === 'open' && line.id
        if (current.showing) return
        current.showing = true
        try {
          while (current.wanted) {
            const change = current.wanted
            current.wanted = null
            if ((await api(sessionId, 'reveal', { id: doc.id, change })).changed) await loadReview()
          }
        } catch (e) { problem(e) }
        finally { current.showing = false }
      }
      // With no line, it is a decision on all open lines of the list on the screen. The `rest` of a "Discard all" goes first, because
      // a "Keep" of the user would count for the same lines.
      async function decide(decision, line, inBox, rest) {
        const { current } = now
        if (current.deciding || (rest ? current.rest !== rest : current.rest || !current.lines)) return
        current.deciding = true
        setDeciding(true)
        if (!rest) {
          tell()
          passOn()
        }
        try {
          const choice = rest ? { changes: rest } : line ? { changes: [{ id: line.id, seen: line.seen }] } : { all: true, version: current.lines.version }
          setRest(null)
          let answer = await api(sessionId, 'decide', { id: doc.id, decision, ...choice })
          // The host does nothing before the user said yes to exactly this question.
          while (answer.confirm) {
            if (!window.confirm(doc.kind === 'slides' ? slideQuestion(answer.confirm, current.lines.changes) : question(answer.confirm))) return
            answer = await api(sessionId, 'decide', { id: doc.id, decision, ...choice, confirmed: answer.confirm })
          }
          const { saved, unchanged, conflict, changed, reopen, rest: next, ...review } = answer
          if (reopen) {
            again.current = next.length ? next : null
            // The new page starts with the first slide.
            current.slide = line?.slides?.find(({ index }) => index !== undefined)
            afterSwitch.current = saved ? finished : () => t(doc.kind === 'slides' ? 'slide.back' : 'batch.back')
            return refresh(x => x + 1)
          }
          if (unchanged) {
            afterSwitch.current = untouched
            return refresh(x => x + 1)
          }
          if (changed) tell(() => t('review.changed'))
          setStatus(s => ({ ...s, review, conflict: s.conflict || !!conflict, saved: saved ? Date.now() : s.saved }))
          if (review.state === 'open') await loadReview(!inBox && line?.id)
        } catch (e) { problem(e) }
        finally {
          current.deciding = false
          setDeciding(false)
        }
      }
      async function save(mode) {
        setPending(true)
        fail()
        if (mode !== 'sync') passOn()
        try {
          const result = await api(sessionId, mode, { id: doc.id, expected: status.external })
          if (result.copy) tell(() => t('notice.copied', { file: result.copy }))
          else if (result.held) setStatus(s => ({ ...s, dirty: false }))
          else setStatus(s => ({ ...s, dirty: false, conflict: false, saved: result.saved, review: { state: 'none', open: 0 } }))
          if (mode === 'keep') tell(() => t('notice.kept'))
          if (mode === 'save' && result.held) tell(() => t('notice.held'))
          return result
        } catch (e) { fail(() => e.message, e.key); return null }
        finally { setPending(false) }
      }
      useEffect(() => {
        if (!doc) return
        let closed = false
        let timer, clear, reply, polishingKey, waits, failures = 0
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
            const result = await api(sessionId, 'polish', { id: doc.id, key, lines, instruction: data.instruction.trim() })
            if (closed || polishingKey !== key) return
            if (result.lines.every((line, i) => line === lines[i])) return finishPolish(() => t('notice.fits'))
            waits = result.waits
            reply = setTimeout(() => finishPolish(() => t('notice.silent')), 8000)
            post({ type: 'dsh:polish', key, lines: result.lines })
          } catch (e) { finishPolish(() => e.message) }
        }
        async function poll() {
          try {
            const state = await api(sessionId, 'status', { id: doc.id })
            if (closed) return
            if (state.reopen) {
              afterSwitch.current ||= now.current.notice?.text
              return refresh(x => x + 1)
            }
            if (state.conflict && !state.dirty && !state.review?.open && state.review?.state !== 'decided' && !polishingKey && visibleNow.current && !state.editing) {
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
              // The host has the change in its review when it hears that the page is ready.
              const told = waits && api(sessionId, 'rewritten', { id: doc.id, key: data.key, error: data.error ? true : undefined })
              if (data.error) {
                if (told) await told.catch(() => {})
                return finishPolish(() => t(String(data.error)))
              }
              if (told) return finishPolish(await told.then(() => () => t('notice.held'), e => () => e.message))
              const result = await save('save')
              return finishPolish(() => t(!result ? 'notice.unsaved' : result.held ? 'notice.held' : 'notice.polished'))
            }
            case 'genoffice:disconnected': return fail(() => t('editor.lost'))
            case 'genoffice:ready':
              fail()
              boxTexts()
              goto(now.current.slide)
              now.current.slide = null
              if (now.current.reviewing === 'open') void loadReview()
              return
            case 'dsh:review-changed': return void loadReview()
            case 'dsh:review-focus':
              // While the panel shows a place, this is the answer to it.
              if (!now.current.showing && now.current.lines?.changes.some(line => line.id === data.id)) select(data.id)
              return
            case 'dsh:review-decide': {
              if (data.decision !== 'keep' && data.decision !== 'discard') return
              const line = now.current.lines?.changes.find(line => line.id === data.id && line.state === 'open')
              // The box waits for the host. With an unknown line, a new list ends this.
              return void (line ? decide(data.decision, line, true) : loadReview())
            }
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
                if (result.held && doc.kind === 'slides') return many('quick.heldboxes', result.changed, { skipped })
                if (result.held) return many('quick.held', result.changed, { skipped })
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
      async function changeVersion(action, expected, version, endReview) {
        if (switching.current) return
        switching.current = true
        passOn()
        try {
          const result = await api(sessionId, action, { id: doc.id, version, expected, endReview })
          if (!result.reopen) return
          afterSwitch.current = action === 'restore' ? restored : loaded
          refresh(x => x + 1)
        } catch (e) { tell(() => e.message) }
        finally { switching.current = false }
      }
      // The way out of a review that cannot go on. The draft goes to the versions, as far as it can be read.
      function leave() {
        if (!window.confirm(t('review.leave'))) return
        leaving.current = true
        refresh(x => x + 1)
      }
      const copy = () => { if (!inReview || window.confirm(many('review.copy', waiting))) void save('copy') }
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
          button(t('history.title'), toggleHistory, { disabled: !doc || busy, 'aria-expanded': !!versions }),
          h('span', { className: 'label', role: 'status' }, t(pending ? 'state.saving' : polishing || deciding ? 'state.changing' : status.conflict ? 'state.conflict' : inReview ? 'state.review' : status.dirty ? 'state.dirty' : status.saved ? 'state.saved' : status.connected ? 'state.open' : error && !doc ? 'state.closed' : 'state.connecting')),
          button(t('editor.save'), () => save('save'), { className: 'primary', disabled: !doc || busy || status.conflict || (status.missing && !inReview) })),
        versions && h('section', { className: 'versions', 'aria-label': t('history.title') },
          h('div', { className: 'version' }, h('strong', { className: 'cut' }, t('history.limit')), button(t('history.close'), () => setVersions(null))),
          !versions.length && h('div', { className: 'empty' }, t('history.empty')),
          versions.map(v => h('div', { key: v.id, className: 'version' },
            h('time', null, dateOf(v.time)),
            h('span', { className: 'label' }, v.label + ' · ' + Math.ceil(v.size / 1024) + ' KB'),
            button(t(v.current ? 'history.current' : 'history.restore'), () => {
              if (window.confirm(t(reviewed ? 'review.restore' : 'history.confirm', { time: dateOf(v.time) }))) {
                void changeVersion('restore', null, v.id, reviewed || undefined)
              }
            }, { disabled: v.current || busy || status.conflict })))),
        inReview && h('div', { className: 'banner', role: 'status' }, h('span', null, t(status.conflict || status.missing ? 'review.outside' : 'review.open')),
          h('strong', null, many('review.count', waiting))),
        reviewing === 'decided' && !status.conflict && !status.missing && h('div', { className: 'banner alert', role: 'status' }, h('span', null, t('review.decided'))),
        status.missing && h('div', { className: 'banner alert' }, h('span', null, t('missing.text')), button(t('conflict.copy'), copy)),
        status.conflict && h('div', { className: 'banner alert' }, h('span', null, t(inReview ? 'review.conflict' : 'conflict.text')),
          button(t('conflict.copy'), copy),
          !inReview && button(t('conflict.keep'), () => { if (window.confirm(t('conflict.overwrite'))) void save('keep') }),
          button(t('conflict.load'), () => {
            if (window.confirm(t(reviewed ? 'review.replace' : 'conflict.replace'))) void changeVersion('reload', status.external, undefined, reviewed || undefined)
          })),
        inReview && !!lines?.changes.length && h(Review, { lines: lines.changes, word: doc?.kind === 'docs', selected, here, busy, select, pick, decide, go }),
        error && h('div', { className: 'banner alert', role: 'alert' }, h('span', null, error.text()),
          stuck.test(error.key) ? button(t('review.original'), leave) : button(t('editor.reconnect'), () => refresh(x => x + 1))),
        notice && h('div', { className: 'banner', role: 'status' }, h('span', null, notice.text()), button(t('notice.close'), () => tell())),
        doc ? h('iframe', { title: t('editor.title'), ref: frame, src: doc.url, referrerPolicy: 'no-referrer',
          sandbox: 'allow-scripts allow-same-origin allow-forms allow-modals allow-downloads',
          allow: 'clipboard-read; clipboard-write; fullscreen; local-fonts' })
          : !error && h('div', { className: 'empty' }, t('editor.starting')),
        h(Switch, { sessionId, visible, problem, changed: review => tell(!review && inReview ? () => t('switch.stays') : null) }))
    }

    return {
      inject: ['slots', 'sessions', 'sidebarRightTabs', 'sidebarRight', 'locale'],
      apply(ctx) {
        locale = ctx.locale
        ctx.effect(() => locale.register(id, texts))
        const unsaved = new Map()
        if (ctx.sidebarRight.registerCloseHandler) ctx.effect(() => ctx.sidebarRight.registerCloseHandler(id, (sessionId, tab) => {
          const { dirty, review } = unsaved.get(sessionId + '/' + tab.id) || {}
          const question = review ? [t('close.review'), dirty && t('close.latest')].filter(Boolean).join('\n\n') : dirty && t('close.confirm')
          if (question && !window.confirm(question)) throw Error(t('close.cancelled'))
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
          const remember = React.useCallback((dirty, review) => {
            const key = sessionId + '/' + tab.id
            if (dirty || review) unsaved.set(key, { dirty, review })
            return () => unsaved.delete(key)
          }, [sessionId, tab.id])
          const path = filePath(tab.contentId, sessionId)
          const conversation = () => {
            const scope = ctx.sessions.scope(sessionId)
            return scope.get('conversation').input.for(scope)
          }
          const titleOf = session => ctx.sessions.list?.getSnapshot().byId?.[session]?.title?.trim() || ''
          return path ? h(Editor, { path, sessionId, visible: tab.visible, conversation, remember, titleOf }) : h(Picker, { sessionId, tab })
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
