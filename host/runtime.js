// Changed in 2026 by the fork billchizhang/dsh-office-live
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'
import { engineEnv, enginePaths } from './platform.js'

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
    if (result?.isError) throw Error(raw || 'GenOffice 操作失败')
    if (raw === undefined) return result
    try { return JSON.parse(raw) } catch { return raw }
  }
  throw Error('GenOffice 未返回匹配的结果')
}

export class Runtime {
  constructor(root, data) {
    this.root = resolve(root || engineRoot())
    this.data = data
    this.seq = 0
  }

  async start() {
    if (this.running) return this.running
    this.running = this.launch().catch(error => {
      this.stop()
      throw error
    })
    return this.running
  }

  async launch() {
    const { program, shell } = enginePaths(this.root)
    for (const file of [program, join(shell, 'out/main/index.js')]) {
      if (!existsSync(file)) throw Error('缺少 GenOffice 运行文件，请运行 npm run setup。' + file)
    }
    const [http, mcp] = await Promise.all([port(), port()])
    const profile = join(this.data, 'engine-' + process.pid)
    const temp = engineEnv(profile)
    for (const dir of [profile, ...Object.values(temp)]) await mkdir(dir, { recursive: true })
    await writeFile(join(profile, 'app-settings.json'), JSON.stringify({
      aiPanelShowSidebar: false, mcpEnabled: true, mcpPort: mcp, mcpBackground: false,
      mcpLogging: false, authorName: '我'
    }))
    const token = randomBytes(32).toString('hex')
    const env = { ...process.env, GENOFFICE_WEB: '1', GENOFFICE_WEB_ONLY: '1',
      GENOFFICE_WEB_HOST: loop, GENOFFICE_WEB_PORT: String(http), GENOFFICE_WEB_TOKEN: token,
      GENOFFICE_USER_DATA: profile, ...temp }
    delete env.ELECTRON_RUN_AS_NODE
    delete env.NODE_OPTIONS
    const child = this.child = spawn(program, [shell, '--web-only', '--lang=zh-CN'], {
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
    throw Error('GenOffice 启动失败。' + reason.replaceAll(token, '***'))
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
      if (!key) throw Error('编辑服务未建立会话')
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

  stop() {
    const child = this.child
    this.child = this.running = null
    if (!child?.pid || child.exitCode !== null || child.signalCode !== null) return
    child.kill()
    const force = setTimeout(() => child.kill('SIGKILL'), 3000)
    child.once('exit', () => clearTimeout(force))
  }
}
