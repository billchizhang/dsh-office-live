// Loads client.js in a test, with small stand-ins for React, the page, and the services of DeepSeek Harness.
import { readFileSync } from 'node:fs'

const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
const id = 'dsh-office-live'
const origin = 'http://127.0.0.1:4100'

// Draws the full tree again after each change. A component keeps its state as long as it stays at its place.
function react(changed, element) {
  const Fragment = Symbol('Fragment')
  let places = new Map()
  let place, next, seen
  const hook = make => place.hooks[next++] ??= make()
  const same = (a, b) => !!a && !!b && a.length === b.length && a.every((x, i) => Object.is(x, b[i]))
  const React = {
    Fragment,
    createElement: (type, props, ...children) => ({ type, props: { ...props, children } }),
    useRef: current => hook(() => ({ current })),
    useState(first) {
      const cell = hook(() => {
        const cell = { value: first, set: value => { cell.value = typeof value === 'function' ? value(cell.value) : value; changed() } }
        return cell
      })
      return [cell.value, cell.set]
    },
    useEffect(run, list) {
      const cell = hook(() => ({ effect: true }))
      if (!same(cell.list, list)) Object.assign(cell, { list, run })
    },
    useCallback(fn, list) {
      const cell = hook(() => ({}))
      if (!same(cell.list, list)) Object.assign(cell, { list, fn })
      return cell.fn
    },
    useSyncExternalStore(subscribe, snapshot) {
      React.useEffect(() => subscribe(changed), [subscribe])
      return snapshot()
    }
  }
  function draw(node, path) {
    if (node === null || node === undefined || typeof node === 'boolean') return []
    if (Array.isArray(node)) return node.flatMap((child, i) => draw(child, path + '/' + (child?.props?.key ?? i)))
    if (typeof node !== 'object') return [String(node)]
    const { type, props } = node
    if (type === Fragment) return draw(props.children, path)
    if (typeof type !== 'function') {
      const children = draw(props.children, path)
      const node = { type, props, children }
      if (props.ref) Object.assign(props.ref.current ??= element(), { node })
      return [node]
    }
    path += '<' + type.name + '>'
    place = places.get(path) || { hooks: [] }
    next = 0
    seen.set(path, place)
    return draw(type(props), path)
  }
  const effects = list => [...list.values()].flatMap(x => x.hooks).filter(x => x.effect)
  return {
    React,
    draw(node) {
      seen = new Map()
      const tree = draw(node, '')
      const gone = new Map([...places].filter(([path]) => !seen.has(path)))
      places = seen
      for (const cell of effects(gone)) cell.clean?.()
      for (const cell of effects(places)) {
        if (!cell.run) continue
        cell.clean?.()
        cell.clean = cell.run()
        cell.run = null
      }
      return tree
    }
  }
}

// The service `locale` of DeepSeek Harness: the active language, then English, then the key.
function locale(active) {
  const names = new Map()
  const listeners = new Set()
  let snapshot = { active }
  const publish = value => { snapshot = { active: value }; for (const fn of [...listeners]) fn() }
  return {
    names,
    register(name, texts) { names.set(name, texts); return () => names.delete(name) },
    bind: name => (key, values) => {
      const text = names.get(name)?.[snapshot.active]?.[key] ?? names.get(name)?.en?.[key] ?? key
      return values ? text.replace(/\{(\w+)\}/g, (all, x) => x in values ? String(values[x]) : all) : text
    },
    getSnapshot: () => snapshot,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) },
    set: publish
  }
}

const settle = () => new Promise(done => setImmediate(done))

// `answer(action, body, options)` gives the answer of the host part, or throws its error.
export async function panel({ file = '', language = 'en', answer = () => ({ path: '', rows: [] }), confirm = () => true } = {}) {
  const calls = []
  const posts = []
  const goals = new Set()
  const timers = new Map()
  const listeners = new Set()
  const disposers = []
  const slots = {}
  const input = { sent: [], state: { getSnapshot: () => ({ phase: 'plain' }) }, focus() {}, setDraft(text) { this.draft = text }, submit() { this.sent.push(this.draft) } }
  const service = locale(language)
  let plugin, tab, close, count = 0
  const page = {
    location: new URL('http://127.0.0.1:4000/'), confirm, document: { activeElement: null },
    addEventListener: (_, fn) => listeners.add(fn), removeEventListener: (_, fn) => listeners.delete(fn),
    __ModuleLoader__: { load: ({ factory }) => { plugin = factory(() => screen.React) } }
  }
  async function request(url, options) {
    const upload = options.headers['X-Office-Template']
    const body = upload ? { action: 'import' } : JSON.parse(options.body)
    calls.push({ ...body, headers: options.headers })
    try { return Response.json(await answer(body.action, body, options) ?? {}) }
    catch (error) { return Response.json({ error: error.message, key: error.key }, { status: 400 }) }
  }
  let drawn, focused, waiting = false
  // The parts of a real element that the panel uses.
  const element = () => {
    const own = { contentWindow: { postMessage: (data, to) => { posts.push(data); goals.add(to) } }, scrollIntoView() {}, focus() { focused = own.node },
      blur() { if (page.document.activeElement === own) { page.document.activeElement = null; calls.push({ action: 'blur' }) } } }
    return own
  }
  const screen = react(() => {
    if (waiting) return
    waiting = true
    queueMicrotask(() => { waiting = false; draw() })
  }, element)
  const root = () => [
    { type: slots['conversation.session.header.actions'], props: {} },
    { type: slots['sidebar.right.pane.tab'], props: { sessionId: 's', useTabInfo: () => ({ tab: view }) } }
  ]
  const view = { id: 't', visible: true, contentId: file && 'dsh-resource://file/session/s/' + encodeURIComponent(file),
    actions: { openResource: address => { view.contentId = address; draw() } } }
  const draw = () => { drawn = screen.draw(root()) }
  Function('window', 'fetch', 'setTimeout', 'clearTimeout', source)(page, request,
    fn => { timers.set(++count, fn); return count }, key => timers.delete(key))
  plugin.apply({
    locale: service,
    effect: fn => { disposers.push(fn()) },
    sidebarRight: { registerCloseHandler(id, fn) { close = fn; return () => {} }, openTab() {} },
    sidebarRightTabs: { register(value) { tab = value; return () => {} } },
    sessions: { scope: () => ({ get: () => ({ input: { for: () => input } }) }), list: { getSnapshot: () => ({ byId: { other: { title: 'Plan 2026' } } }) } },
    slots: { inject: (_, fn) => fn(), register({ name }, component) { slots[name] = component; return () => {} } }
  })
  draw()
  await settle()
  const all = (nodes = drawn) => nodes.flatMap(node => typeof node === 'string' ? [] : [node, ...all(node.children)])
  const words = nodes => nodes.flatMap(node => typeof node === 'string' ? [node] : node.type === 'style' ? []
    : [...['title', 'placeholder', 'aria-label'].map(name => node.props[name]).filter(Boolean), ...words(node.children)])
  const shown = node => words(node.children).join(' ')
  return {
    /** `goals` are the origins that got a message. */
    plugin, tab, calls, posts, goals, input, locale: service, settle, view, close: () => close('s', view),
    texts: () => words(drawn),
    find: type => all().filter(node => node.type === type),
    shown,
    focused: () => focused,
    /** The user goes to the page of the editor, for example to a field with text that the page has not passed on. */
    enter() { page.document.activeElement = all().find(node => node.type === 'iframe').props.ref.current },
    /** A key in the list. It goes up from the element with the focus. */
    async key(key, more) {
      let stopped = false
      all().find(node => node.props.onKeyDown).props.onKeyDown({ key, preventDefault() { stopped = true }, ...more })
      await settle()
      return stopped
    },
    async click(text) {
      const node = all().find(node => node.type === 'button' && shown(node).includes(text))
      if (!node) throw Error('No button: ' + text)
      node.props.onClick()
      await settle()
    },
    // A message of the editor in the frame.
    async message(data, from = origin, source = all().find(node => node.type === 'iframe').props.ref.current.contentWindow) {
      for (const fn of [...listeners]) await fn({ origin: from, source, data })
      await settle()
    },
    async tick() {
      const due = [...timers.values()]
      timers.clear()
      for (const fn of due) await fn()
      await settle()
    },
    stop: () => { for (const fn of disposers) fn() }
  }
}

const kinds = { docx: 'docs', xlsx: 'sheets', pptx: 'slides' }
const selections = {
  docs: { isRange: true, startBlockIndex: 0, endBlockIndex: 0, text: 'text', rewrite: { key: 'k', lines: ['text'] } },
  sheets: { sheet: 'S', range: 'A1' },
  slides: { slide: 0, elements: [{ id: 'e' }] }
}

export const opened = file => {
  const kind = kinds[file.split('.').pop()]
  return { id: 'd', path: file, kind, url: origin + '/' + kind + '/' }
}

// The way of a request from the toolbar of the editor: 'polish', 'quick', or 'conversation'.
export async function way(type, instruction) {
  const file = 'a.' + type
  const answers = { open: opened(file), polish: { lines: ['text'] }, quick: { changed: 0 } }
  const it = await panel({ file, answer: action => answers[action] })
  await it.message({ type: 'genoffice:ai-edit', send: true, instruction, selection: selections[kinds[type]] })
  const call = it.calls.find(({ action }) => action === 'polish' || action === 'quick')
  if (!!call === !!it.input.sent.length) throw Error('Not one way: ' + instruction)
  it.stop()
  return call ? call.action : 'conversation'
}
