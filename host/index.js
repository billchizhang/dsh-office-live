// Changed in 2026 by the fork billchizhang/dsh-office-live
import { homedir } from 'node:os'
import { join } from 'node:path'
import { Documents, files } from './files.js'
import { Runtime } from './runtime.js'
import { definitions } from './tools.js'
import { polish } from './polish.js'
import { quickEdit } from './quick.js'
import { beforeTurn, officeSkill } from './strategy.js'
import { Templates, maxTemplateBytes } from './templates.js'
import { privateFolder } from './platform.js'
import { explain, Fault, languageOf } from './texts.js'

export const name = 'dsh-office-live'
export const inject = ['webServer', 'tools', 'sessions', 'sessionController', 'llm']

export function api(ctx, store) {
  return async request => {
    const respond = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
    const language = languageOf(request.headers.get('x-office-language'))
    const refuse = (error, status = 400) => respond({ error: explain(error, language), key: error.key }, status)
    try {
      if (request.method !== 'POST' || request.headers.get('x-office-client') !== 'dsh' ||
          request.headers.get('sec-fetch-site') === 'cross-site') return refuse(new Fault('request.origin'), 403)
      const upload = request.headers.get('x-office-template')
      const params = upload ? { action: 'import', session: decodeURIComponent(request.headers.get('x-office-session') || '') } : await request.json()
      const { session, action, path, id, instruction, lines, selection, version, expected, endReview } = params
      if (!session || typeof session !== 'string') throw new Fault('request.session')
      const current = ctx.sessions.get(session) || (await ctx.sessionController.resolveAgent(session)).agent?.session
      if (!current?.header?.cwd) throw new Fault('request.workspace')
      const cwd = current.header.cwd
      if (upload) return respond(await store.templates.import(decodeURIComponent(upload), Buffer.from(await request.arrayBuffer())))
      if (action === 'templates') return respond({ rows: await store.templates.list(language) })
      if (action === 'inspectTemplate') return respond(await store.templates.inspect(params.name))
      if (action === 'fromTemplate') return respond(await store.templates.create(cwd, params))
      if (action === 'files') return respond(await files(cwd, path, language))
      if (action === 'open') return respond(await store.open(session, cwd, path, false, language, endReview))
      if (action === 'settings') return respond(await store.reviews.settings(params))
      const doc = store.get(session, id)
      if (action === 'quick') return respond(await quickEdit(ctx, store, doc, selection, instruction))
      if (action === 'polish') {
        if (doc.kind !== 'docs' || doc.polishing || doc.editing) throw new Fault('polish.busy')
        doc.polishing = true
        let result
        try {
          if ((await store.status(doc)).conflict) throw new Fault('polish.conflict')
          result = await polish(ctx, session, instruction, lines)
          if ((await store.status(doc)).conflict) throw new Fault('polish.changed')
        } finally { doc.polishing = false }
        // The same text needs no step of the review.
        return respond({ lines: result, ...(result.some((line, i) => line !== lines[i]) && await store.rewrite(doc, params.key)) })
      }
      if (action === 'rewritten') return respond(await store.rewritten(doc, params))
      if (action === 'history') return respond({ versions: await store.history.list(doc, language) })
      if (['restore', 'reload', 'refresh'].includes(action)) return respond(await store.changeVersion(doc, action, { version, expected, endReview }))
      if (['review', 'reveal', 'decide'].includes(action)) return respond(await store.alone(doc, () => store.reviews[action](doc, params)))
      if (action === 'keep') return respond(await store.save(doc, 'keep', expected))
      if (action === 'status') return respond(await store.status(doc))
      if (['save', 'sync', 'copy'].includes(action)) return respond(await store.save(doc, action, undefined, undefined, language))
      return refuse(new Fault('request.action'))
    } catch (err) {
      return refuse(err)
    }
  }
}

export function apply(ctx, config = {}) {
  const data = join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'data', name)
  // A fault here goes to the panel with the next request. It does not stop DSH.
  const secure = () => {
    try { privateFolder(data) }
    catch (cause) {
      return new Fault('data.private', { reason: cause }, { cause })
    }
  }
  secure()
  const runtime = new Runtime(config.runtimePath, data)
  const store = new Documents(runtime, data)
  store.templates = new Templates(data)
  ctx.on('agent/pre-step', beforeTurn(store), { prepend: true })
  ctx.inject(['skills'], scope => {
    scope.effect(() => scope.skills.register(officeSkill))
  })
  ctx.effect(() => {
    const stop = () => runtime.stop()
    process.once('exit', stop)
    return async () => {
      await store.close()
      process.off('exit', stop)
      runtime.close()
    }
  })
  ctx.effect(() => {
    const timer = setInterval(() => store.drafts(), 2000)
    timer.unref()
    return () => clearInterval(timer)
  })
  const route = api(ctx, store)
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact', path: '/dsh-office-live/api',
    async handler(req, res) {
      const peer = req.socket.remoteAddress
      if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(peer) ||
          !/^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/i.test(req.headers.host || '')) {
        res.writeHead(403).end()
        return
      }
      if (req.method !== 'POST' || req.headers['x-office-client'] !== 'dsh' || req.headers['sec-fetch-site'] === 'cross-site') {
        res.writeHead(403).end()
        return
      }
      const fault = secure()
      if (fault) {
        res.writeHead(400, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
        res.end(JSON.stringify({ error: explain(fault, languageOf(req.headers['x-office-language'])), key: fault.key }))
        return
      }
      const limit = req.headers['x-office-template'] ? maxTemplateBytes : 32768
      const chunks = []
      let size = 0
      for await (const chunk of req) {
        size += chunk.length
        if (size > limit) { res.writeHead(413).end(); return }
        chunks.push(chunk)
      }
      const result = await route(new Request('http://localhost/dsh-office-live/api', {
        method: 'POST', headers: req.headers, body: Buffer.concat(chunks)
      }))
      res.writeHead(result.status, Object.fromEntries(result.headers))
      res.end(await result.text())
    }
  }))
  for (const tool of definitions(store)) {
    ctx.effect(() => ctx.tools.register(tool, {
      when: ({ agent }) => tool.name === 'office_template'
        ? !!agent?.session?.header?.cwd
        : [...store.docs.values()].some(doc => doc.session === agent?.session?.id)
    }))
  }
}
