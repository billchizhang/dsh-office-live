import test from 'node:test'
import assert from 'node:assert/strict'
import { quickEdit } from '../host/quick.js'
import { way } from './panel.js'

// 'quick' asks the model for the selected text, 'local' changes it with no model, and 'conversation' goes to the agent.
async function path(type, request) {
  const found = await way(type, request)
  if (found !== 'quick') return found === 'polish' ? 'quick' : found
  let model = false
  const ctx = { sessionController: { resolveAgent() { model = true; throw Error('model') } } }
  const answers = {
    read_sheet: { cells: { A1: { value: ' Text ' } } },
    read_deck: { slides: [{ id: 's', index: 0, elements: [{ id: 'e', type: 'text', text: ' Text ' }] }] }
  }
  const store = { runtime: { call: name => answers[name] }, target: async () => ({ id: 'web:1' }), status: async () => ({}), edit: (_, work) => work(run => run()) }
  const doc = { kind: type === 'xlsx' ? 'sheets' : 'slides' }
  await quickEdit(ctx, store, doc, type === 'xlsx' ? { sheet: 'S', range: 'A1' } : { slide: 0, elements: [{ id: 'e' }] }, request)
    .catch(error => { if (!model) throw error })
  return model ? 'quick' : 'local'
}

async function check(list) {
  for (const [types, expected, requests] of list) for (const type of types) for (const request of requests) {
    assert.equal(await path(type, request), expected, type + ': ' + request)
  }
}

// Written with the code of version 0.4.0, before the words got their tables. The results must not change.
const chinese = [
  [['docx'], 'quick', ['润色', '改写这段', '精简', '简化句子', '改得更正式', '写得更清楚', '优化一下措辞', '优化表述', '优化这段文字', '优化表达']],
  [['docx'], 'conversation', ['润色全文', '改写整篇', '结合上下文改写', '查阅资料后改写', '参考第二段改写', '查询后改写', '搜索后改写', '翻译成英文',
    '润色并加批注', '接受修订并润色', '拒绝修订并润色', '润色，不要修订', '在对话中润色', '解释并改写', '列出问题并改写', '润色但不保存', '合并并精简',
    '拆分并精简', '改写成表格', '润色后另存', '用脚本改写', '给出多种改写', '改写两个版本', '给出改写建议', '转为大写', '纠错', '继续写下一段']],
  [['xlsx', 'pptx'], 'quick', ['润色', '精简', '改写', '简化', '优化文字', '优化一下措辞', '优化表达', '翻译成英文', '译成法语', '译为日语', '翻成英语', '纠错',
    '改正错别字', '改得更简洁', '检查语法', '把英文转成大写']],
  [['xlsx', 'pptx'], 'local', ['去掉首尾空格', '清除首尾空格', '去除首尾空格。', '删除首尾空格！', '转为大写', '转成小写', '转大写']],
  [['xlsx', 'pptx'], 'conversation', ['翻译公式', '计算后改写', '改写数值', '改写图表', '排序后翻译', '合并后精简', '拆分后精简', '改写并调整布局', '翻译整个文件',
    '翻译整张表', '翻译整页', '改写全文', '全部转为大写', '翻译全表', '用脚本翻译', '改写并换背景', '插入翻译', '删除行并精简', '翻译并保留格式', '改写配色说明',
    '精简并加大字号', '精简并换字体', '翻译并加批注', '翻译但不保存', '分析并改写', '解释并翻译', '给出改写建议', '在对话中翻译', '参考其他文件改写', '翻译其他文件', '求和']]
]

test('Each Chinese request takes the same way as in version 0.4.0', () => check(chinese))

const start = ['Make this passage more concise', 'polish', 'Rewrite this', 'rephrase', 'SHORTEN', 'shorten this', 'simplify it', 'condense this', 'make it clearer', 'Make this more formal', 'make the text shorter',
  'improve the wording', 'optimise this text', 'Rephrase the information']
const stop = ['shorten the whole document', 'rewrite the entire sheet', 'rephrase the full text', 'shorten all slides', 'rewrite it like the other file', 'rewrite it with the context',
  'shorten this formula', 'calculate and rewrite', 'rewrite the chart title', 'sort and shorten', 'merge and rephrase', 'split and simplify', 'insert and polish', 'delete the row and polish',
  'polish the layout', 'rewrite with a script', 'shorten and reformat', 'shorten and format', 'polish the colors', 'polish and change the font', 'polish the background', 'explain this formula',
  'explain and rewrite', 'analyze and rewrite', 'analyse and rewrite', 'rewrite after an analysis', 'suggest how to rephrase', 'list the errors and rewrite', 'why shorten this?', 'compare and rewrite', 'rewrite it in the conversation',
  'polish with reference to the title', 'search and rewrite', 'look up the name and rewrite', 'rewrite and add a comment', 'accept changes and polish', 'accept all tracked changes and polish', 'reject the changes and polish',
  'polish but do not save', "polish but don't save", 'polish without saving', 'polish and save as a new file', 'continue the text', 'polished', 'reformat']
const english = [
  [['docx', 'xlsx', 'pptx'], 'quick', start],
  [['docx', 'xlsx', 'pptx'], 'conversation', stop],
  // Word keeps its difference: these words go to the conversation there.
  [['docx'], 'conversation', ['translate', 'rewrite and translate', 'fix grammar', 'proofread', 'uppercase', 'trim', 'rewrite as a table', 'rewrite in several ways', 'rewrite the old version', 'rewrite without tracked changes']],
  [['xlsx', 'pptx'], 'quick', ['translate to French', 'Translation into Chinese', 'proofread', 'fix grammar', 'fix the spelling', 'fix typos', 'uppercase the first word', 'use lower case for names']],
  [['xlsx', 'pptx'], 'local', ['uppercase', 'Upper case.', 'convert to uppercase', 'lowercase', 'make it lower case!', 'trim', 'Trim.', 'remove leading and trailing spaces']],
  [['xlsx', 'pptx'], 'conversation', ['translate the whole document', 'translate all', 'translate the numbers']]
]

test('Each English request takes the way of the same request in Chinese', () => check(english))

const mixed = [
  [['docx', 'xlsx', 'pptx'], 'quick', ['polish一下', 'polish 一下', '把这段 rephrase 一下', '润色 this', 'shorten 这段']],
  [['docx', 'xlsx', 'pptx'], 'conversation', ['shorten 全文', '润色 the whole document', '润色 and explain', 'rewrite，然后解释', '改写 but do not save', 'polish 并加批注']],
  [['xlsx', 'pptx'], 'local', ['uppercase。', 'trim！']]
]

test('A stop word in one language wins over a start word in the other one', () => check(mixed))

test('A long request goes to the conversation', () => check([[['docx', 'xlsx', 'pptx'], 'conversation', ['shorten ' + 'x'.repeat(493)]], [['docx', 'xlsx', 'pptx'], 'quick', ['shorten ' + 'x'.repeat(492)]]]))
