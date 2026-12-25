// Changed in 2026 by the fork billchizhang/dsh-office-live
import { spawn } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'
import { engineEnv, enginePaths, pageHas } from './platform.js'
import { Fault, say } from './texts.js'

const plugin = fileURLToPath(new URL('..', import.meta.url))
export const defaultRoot = join(plugin, '.local/gen')
// Offline releases own their engine. Never pick up an unrelated global installation.
export function engineRoot(base = plugin) {
  if (existsSync(join(base, 'release.json'))) return join(base, 'runtime')
  return process.env.DSH_OFFICE_RUNTIME || join(base, '.local/gen')
}
const loop = '127.0.0.1'

function port() {
  return new Promise((ok, fail) => {
    const socket = createServer().once('error', fail)
    socket.listen(0, loop, () => {
      const value = socket.address().port
      socket.close(() => ok(value))
    })
  })
}

export function unpack(text, id) {
  for (const line of text.trim().split(/\r?\n/)) {
    if (!line.startsWith('data:') && !line.startsWith('{')) continue
    const message = JSON.parse(line.replace(/^data:\s*/, ''))
    if (message.id !== id) continue
    if (message.error) throw Error(message.error.message)
    const result = message.result
    const raw = result?.content?.find(x => x.type === 'text')?.text
    if (result?.isError) throw raw ? Error(raw) : new Fault('engine.failed')
    if (raw === undefined) return result
    try { return JSON.parse(raw) } catch { return raw }
  }
  throw new Fault('engine.answer')
}

export class Runtime {
  constructor(root, data) {
    this.root = resolve(root || engineRoot())
    this.data = data
    this.seq = 0
    this.language = 'en'
  }

  // The language is the one of the panel that opens a file. A call with no language changes nothing.
  async start(language = this.language) {
    if (this.closed) throw new Fault('engine.start', { reason: 'closed' })
    if (!this.running) {
      this.language = language
      this.running = this.launch().catch(error => {
        this.stop()
        throw error
      })
    }
    const state = await this.running
    // A fault of this step loses nothing: the file opens in the old language, and the next opening tries again.
    if (language !== this.language) await this.changeLanguage(state, language).catch(() => {})
    return state
  }

  // One message on the channel that the home page of the editor uses, with the secret of its pages.
  async changeLanguage({ origin, token }, language) {
    const socket = new WebSocket(origin.replace('http', 'ws') + '/?token=' + token)
    let timer
    try {
      await new Promise((done, fail) => {
        timer = setTimeout(fail, 3000)
        socket.onerror = socket.onclose = fail
        socket.onopen = () => socket.send(JSON.stringify({ t: 'invoke', id: 1, channel: 'home:set-language', args: [language] }))
        socket.onmessage = event => {
          try {
            const { t, ok } = JSON.parse(event.data)
            if (t === 'reply') ok ? done() : fail()
          } catch { fail() }
        }
      })
      this.language = language
    } finally {
      clearTimeout(timer)
      socket.close()
    }
  }

  // The tools for PowerPoint run in the main part of the editor, so its page cannot answer if it has the frames of the review. The files
  // of the build can.
  async hasSlideReview() {
    return this.frames ||= await pageHas(this.root, 'slides', 'dsh:review-frames')
  }

  // Excel writes a copy of an open workbook here, for a stop of the editor. The name is in `recoveryPathFor` of its main part.
  crashCopy(path) {
    return join(this.profile, 'sheets-autosave', createHash('sha1').update(path).digest('hex').slice(0, 16) + '.xlsx')
  }

  async launch() {
    const { program, shell } = enginePaths(this.root)
    for (const file of [program, join(shell, 'out/main/index.js')]) {
      if (!existsSync(file)) throw new Fault('engine.missing', { file })
    }
    const [http, mcp] = await Promise.all([port(), port()])
    const profile = this.profile = join(this.data, 'engine-' + process.pid)
    const temp = engineEnv(profile)
    for (const dir of [profile, ...Object.values(temp)]) await mkdir(dir, { recursive: true })
    await writeFile(join(profile, 'app-settings.json'), JSON.stringify({
      aiPanelShowSidebar: false, mcpEnabled: true, mcpPort: mcp, mcpBackground: false,
      mcpLogging: false, authorName: say(this.language, 'author.user')
    }))
    const token = randomBytes(32).toString('hex')
    const env = { ...process.env, GENOFFICE_WEB: '1', GENOFFICE_WEB_ONLY: '1',
      GENOFFICE_WEB_HOST: loop, GENOFFICE_WEB_PORT: String(http), GENOFFICE_WEB_TOKEN: token,
      GENOFFICE_USER_DATA: profile, GENOFFICE_LANG: this.language, ...temp }
    delete env.ELECTRON_RUN_AS_NODE
    delete env.NODE_OPTIONS
    // This option needs the region too, for example zh-CN.
    const { language, region } = new Intl.Locale(this.language).maximize()
    if (this.closed) throw new Fault('engine.start', { reason: 'closed' })
    const child = this.child = spawn(program, [shell, '--web-only', '--lang=' + language + '-' + region], {
      cwd: this.root, env, stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true
    })
    let reason = ''
    child.stderr.on('data', chunk => { reason = (reason + chunk).slice(-400) })
    child.once('error', err => { reason = err.message })
    child.once('exit', () => { if (this.child === child) this.stop() })
    const origin = 'http://' + loop + ':' + http
    const state = { origin, token, endpoint: 'http://' + loop + ':' + mcp + '/mcp' }
    for (let i = 0; i < 100 && child.pid && this.child === child; i++) {
      await delay(350)
      try {
        const res = await fetch(origin + '/?token=' + token, { redirect: 'manual', signal: AbortSignal.timeout(2000) })
        if (res.status !== 302) continue
        await this.connect(state)
        return state
      } catch (e) { if (i >= 98) reason = e.message }
    }
    throw new Fault('engine.start', { reason: reason.replaceAll(token, '***') })
  }

  async request(state, method, params, session) {
    const id = ++this.seq
    const res = await fetch(state.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream',
        ...(session ? { 'mcp-session-id': session } : {}) },
      body: JSON.stringify({ jsonrpc: '2.0', id: method.startsWith('notifications/') ? undefined : id, method, params }),
      signal: AbortSignal.timeout(method === 'tools/call' ? 90000 : 5000)
    })
    if (!res.ok) throw Object.assign(Error('GenOffice MCP HTTP ' + res.status), { status: res.status })
    if (method === 'initialize') {
      await res.text()
      const key = res.headers.get('mcp-session-id')
      if (!key) throw new Fault('engine.session')
      return key
    }
    if (res.status !== 202) return unpack(await res.text(), id)
  }

  async connect(state) {
    const key = await this.request(state, 'initialize', {
      protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'dsh-office-live', version: '0.4.0' }
    })
    await this.request(state, 'notifications/initialized', {}, key)
    state.key = key
  }

  async call(name, args) {
    const state = await this.start()
    const run = () => this.request(state, 'tools/call', { name, arguments: args }, state.key)
    try { return await run() } catch (e) {
      if (e.status !== 404) throw e
      await this.connect(state)
      return run()
    }
  }

  // The plugin ends. A step that still waits must not start the editor again.
  close() {
    this.closed = true
    this.stop()
  }

  stop() {
    const child = this.child
    this.child = this.running = null
    if (!child?.pid || child.exitCode !== null || child.signalCode !== null) return
    child.kill()
    const force = setTimeout(() => child.kill('SIGKILL'), 3000)
    child.once('exit', () => clearTimeout(force))
  }
}
