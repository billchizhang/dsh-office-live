import test from 'node:test'
import assert from 'node:assert/strict'
import { polish, parseRewrite } from '../host/polish.js'

function mock(events) {
  const calls = []
  const ctx = {
    sessionController: { resolveAgent: async () => ({
      agent: { model: { current: () => ({ provider: 'current', model: 'selected', reasoningEffort: 'high' }) } }
    }) },
    llm: { async prepareCall(config, signal, controls) {
      return {
        config: controls(config, { reasoning: { efforts: [{ id: 'low' }, { id: 'off' }] } }),
        async *stream(options) { calls.push(options); yield* events }
      }
    } }
  }
  return { ctx, calls }
}

test('一次润色仅请求当前模型一次，无工具、不传文件或对话上下文', async () => {
  const output = '["第一句。","第二句。"]'
  const { ctx, calls } = mock([
    { type: 'reasoning-delta', index: 0, text: 'ignore' },
    { type: 'text-delta', index: 1, text: output },
    { type: 'block-end', index: 1, block: { type: 'text', text: output } },
    { type: 'finish', reason: { kind: 'stop' } }
  ])
  const selection = ['第一句', '第二句']
  assert.deepEqual(await polish(ctx, 'test', '润色', selection), ['第一句。', '第二句。'])
  assert.equal(calls.length, 1)
  const call = calls[0]
  assert.equal(call.tools, undefined)
  assert.equal(call.model, 'selected')
  assert.equal(call.reasoningEffort, 'off')
  assert.equal(call.messages.length, 1)
  assert.deepEqual(JSON.parse(call.messages[0].content[0].text), { request: '润色', selection })
})

test('返回不完整或不符合段落数量时保留原文，不自动重试', async () => {
  for (const raw of ['[]', '["合并"]', '["a",""]', '["a",false]', '解释', '["a","b","c"]']) {
    assert.throws(() => parseRewrite(raw, 2), /保留原文/)
  }
  const { ctx, calls } = mock([{ type: 'finish', reason: { kind: 'max-tokens' } }])
  await assert.rejects(polish(ctx, 'test', '润色', ['原文']), /未完整/)
  assert.equal(calls.length, 1)
})

test('空选区和超限选区不会发起请求', async () => {
  const { ctx, calls } = mock([])
  for (const lines of [[], [''], ['x'.repeat(4001)], Array(41).fill('x')]) {
    await assert.rejects(polish(ctx, 'test', '润色', lines), /请选取/)
  }
  assert.equal(calls.length, 0)
})
