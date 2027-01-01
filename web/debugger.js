// The Debug panel and the editor's breakpoints. Everything shown is fetched
// when it is looked at: one page of frames, the locals of one frame, one level
// of an object. Nothing is polled. One request waits for the next state change.
const limits = {breakpoints:256, watches:20, results:40, frames:20, children:100}
const source = path => /\.(kt|java)$/.test(path)
const fileName = path => path.split('/').at(-1)

// The JVM classes a source file compiles into. Nested and anonymous classes
// follow from these names.
export function classesOf(path, text) {
  const pkg = text.match(/^\s*package\s+([\w.]+)/m)?.[1]
  const base = fileName(path).replace(/\.\w+$/, '')
  const names = new Set()
  if (path.endsWith('.kt')) {
    const facade = text.match(/@file\s*:\s*(?:kotlin\.jvm\.)?JvmName\s*\(\s*"([\w$]+)"\s*\)/)?.[1]
    names.add(facade || (base[0].toUpperCase() + base.slice(1)).replace(/[^\w$]/g, '_') + 'Kt')
  } else names.add(base)
  const modifier = '(?:(?:public|private|internal|protected|abstract|final|open|sealed|non-sealed|data|enum|annotation|value|inline|fun|static|strictfp|expect|actual)\\s+|@[\\w.]+(?:\\([^)\\n]*\\))?\\s+)*'
  const declaration = new RegExp('^' + modifier + '(?:class|interface|object|enum|record|@interface)\\s+([A-Za-z_$][\\w$]*)', 'gm')
  for (const match of text.matchAll(declaration)) names.add(match[1])
  return [...names].filter(name => /^[\w$]+$/.test(name)).slice(0, 16).map(name => pkg ? pkg + '.' + name : name)
}
// An inline function's lines run inside its callers' classes.
export const inlines = (path, text) => path.endsWith('.kt') && /\binline\s+fun\b/.test(text)

export function createDebugger({api, node, button, icon, warn, status, editor, openFile, tabs,
  getProject, getCurrent, getPaths, getSerial, execute, reveal, onEnd}) {
  const idle = {active:false, status:'ended', seq:0, log:'', breakpoints:[]}
  let items = [], caught = false, uncaught = true, watches = []
  let state = idle, verified = new Map(), epoch = 0, looping = false, launching = false, launchLog = ''
  let threads = [], thread = '', frames = [], frameTotal = 0, frame = 0, locals = null, stop = 0
  let exec = null, results = [], ui = null, syncing = null, resync = false, shiftTimer, pop
  const located = new Map()

  const stopped = () => state.active && state.status === 'stopped'
  const mounted = () => ui?.root.isConnected ? ui : (ui = null)
  const storeKey = () => 'bloodroid.debug:' + getProject()?.root

  // ---- breakpoints ------------------------------------------------------
  function restore() {
    items = []; watches = []; caught = false; uncaught = true
    try {
      const saved = JSON.parse(localStorage.getItem(storeKey()) || '{}')
      for (const b of Array.isArray(saved.items) ? saved.items.slice(0, limits.breakpoints) : []) {
        if (typeof b.path === 'string' && source(b.path) && Number.isInteger(b.line) && b.line > 0 && Array.isArray(b.classes)) {
          items.push({path:b.path, line:b.line, enabled:b.enabled !== false, condition:String(b.condition || '').slice(0, 2048),
            classes:b.classes.filter(c => typeof c === 'string').slice(0, 16), inline:!!b.inline})
        }
      }
      if (Array.isArray(saved.watches)) watches = saved.watches.filter(w => typeof w === 'string').slice(0, limits.watches)
      caught = !!saved.caught
      uncaught = saved.uncaught !== false
    } catch { /* storage unavailable or damaged: start empty */ }
  }
  function persist() {
    try { localStorage.setItem(storeKey(), JSON.stringify({items, caught, uncaught, watches})) } catch { /* optional */ }
  }
  function describe(item) {
    const file = tabs.get(item.path)
    if (!file) return
    item.classes = classesOf(item.path, file.text)
    item.inline = inlines(item.path, file.text)
  }
  function payload() {
    for (const item of items) describe(item)
    return {breakpoints:items.map(({path, line, enabled, condition, classes, inline}) =>
      ({path, line, enabled, condition, classes, inline})), caught, uncaught}
  }
  function marks(path) {
    const map = new Map()
    for (const b of items) {
      if (b.path !== path) continue
      const known = state.active && verified.get(b.path + ':' + b.line)
      map.set(b.line, !b.enabled ? 'off' : known && !known.verified ? 'pending' : b.condition ? 'cond' : 'on')
    }
    return map
  }
  function gutter() {
    const file = getCurrent()
    if (!file) return
    editor.setBreakpoints(marks(file.path), source(file.path))
    editor.setExecution(exec?.path === file.path ? exec.line : 0, exec?.top)
  }
  // Sends the whole list. A change made while one is on its way sends again.
  function sync() {
    persist()
    gutter()
    drawBreaks()
    if (syncing) { resync = true; return syncing }
    const mine = epoch
    syncing = (async () => {
      do {
        resync = false
        const next = await api('debug', {command:'breakpoints', list:payload()})
        if (mine !== epoch) return
        absorb(next)
      } while (resync)
    })().catch(error => { if (mine === epoch) warn(error) }).finally(() => { if (mine === epoch) syncing = null })
    return syncing
  }
  const at = (path, line) => items.find(b => b.path === path && b.line === line)
  function toggle(path, line) {
    const found = at(path, line)
    if (found) items = items.filter(b => b !== found)
    else {
      if (items.length >= limits.breakpoints) return warn('Remove a breakpoint first. Studio keeps at most ' + limits.breakpoints + '.')
      const item = {path, line, enabled:true, condition:'', classes:[], inline:false}
      describe(item)
      items.push(item)
    }
    sync()
  }
  function closePop() {
    pop?.remove()
    pop = null
  }
  // Condition and state of one breakpoint, next to its line.
  function edit(item, rect) {
    closePop()
    pop = node('form', '', 'dbg-pop')
    const condition = node('input')
    condition.value = item.condition
    condition.placeholder = 'Condition, for example count > 3'
    condition.setAttribute('aria-label', 'Breakpoint condition')
    condition.spellcheck = false
    const enabled = node('input')
    enabled.type = 'checkbox'
    enabled.checked = item.enabled
    const label = node('label', '', 'dbg-check')
    label.append(enabled, 'Enabled')
    const done = button('Done', null, 'primary')
    done.type = 'submit'
    const remove = button('Remove', () => { closePop(); items = items.filter(b => b !== item); sync() }, 'secondary')
    const row = node('div', '', 'actions')
    row.append(label, node('span', '', 'spacer'), remove, done)
    pop.append(node('strong', fileName(item.path) + ':' + item.line), condition, row)
    pop.onsubmit = event => {
      event.preventDefault()
      item.condition = condition.value.trim().slice(0, 2048)
      item.enabled = enabled.checked
      closePop()
      sync()
    }
    pop.onkeydown = event => { if (event.key === 'Escape') { event.stopPropagation(); closePop() } }
    pop.style.left = Math.max(8, Math.min(innerWidth - 340, rect.right + 6)) + 'px'
    pop.style.top = Math.max(8, Math.min(innerHeight - 130, rect.top - 6)) + 'px'
    document.body.append(pop)
    condition.focus()
  }
  addEventListener('pointerdown', event => { if (pop && !pop.contains(event.target)) closePop() }, true)

  // ---- session ----------------------------------------------------------
  function resolve(place) {
    if (!place?.file) return null
    const key = place.dir + '/' + place.file
    if (located.has(key)) return located.get(key)
    const want = '/' + key
    let found = null
    for (const path of [...tabs.keys(), ...getPaths()]) {
      if (path !== place.file && !path.endsWith('/' + place.file)) continue
      if (('/' + path).endsWith(want)) { found = path; break }
      found ??= path
    }
    if (located.size > 64) located.clear()
    located.set(key, found)
    return found
  }
  async function show(place, top) {
    const path = resolve(place)
    exec = path && place.line > 0 ? {path, line:place.line, top} : null
    if (exec) await openFile(path, place.line, 1).catch(warn)
    gutter()
  }
  function clearStop() {
    stop++
    threads = []; frames = []; frameTotal = 0; frame = 0; locals = null
    exec = null
  }
  async function ask(command, more = {}) {
    const mine = epoch, held = stop
    const current = () => mine === epoch && (held === stop || command === 'threads')
    let answer
    try { answer = await api('debug', {command, ...more}) } catch (error) {
      // The app moved on while this was on its way. Its answer no longer matters.
      if (current()) throw error
      return null
    }
    return current() ? answer : null
  }
  async function loadFrames() {
    const answer = await ask('frames', {thread, start:frames.length, count:limits.frames}).catch(warn)
    if (!answer) return
    frames.push(...answer.frames)
    frameTotal = answer.total
    drawFrames()
  }
  async function loadLocals() {
    locals = null
    drawVars()
    const answer = await ask('locals', {thread, frame}).catch(error => ({vars:[], note:error.message}))
    if (!answer) return
    locals = answer
    drawVars()
    drawWatches()
  }
  async function loadThreads() {
    const answer = await ask('threads').catch(() => null)
    if (!answer || !stopped()) return
    threads = answer.threads
    drawBar()
  }
  function absorb(next) {
    if (!next || typeof next.seq !== 'number') return
    if (state.active && next.active && next.seq < state.seq) return
    const before = state
    state = next
    verified = new Map((next.breakpoints || []).map(b => [b.key, b]))
    const halted = stopped()
    const fresh = halted && (before.status !== 'stopped' || before.thread !== next.thread ||
      JSON.stringify(before.at) !== JSON.stringify(next.at))
    if (fresh) {
      clearStop()
      thread = next.thread
      status('Paused' + (next.at?.file ? ' at ' + next.at.file + ':' + next.at.line : ''))
      reveal()
      show(next.at, true)
      loadFrames()
      loadLocals()
      loadThreads()
    } else if (!halted && before.status === 'stopped') {
      clearStop()
    }
    if (before.active && !next.active) {
      clearStop()
      status('Debugging ended')
      onEnd()
    }
    draw()
    gutter()
  }
  // One request is parked in the session until its state changes.
  async function watch() {
    if (looping) return
    looping = true
    const mine = epoch
    try {
      while (mine === epoch) {
        const next = await api('debug', state.active ? {command:'wait', seq:state.seq} : {command:'state'})
        if (mine !== epoch) return
        absorb(next)
        if (next.active) continue
        if (!launching) break
        await new Promise(done => setTimeout(done, 300))
      }
    } catch (error) {
      if (mine === epoch) warn(error)
    } finally {
      if (mine === epoch) looping = false
    }
  }
  function control(command, more) {
    if (!state.active) return
    if (command !== 'pause') {
      if (!stopped()) return
      state = {...state, status:'running', reason:'', at:null}
      clearStop()
      draw()
      gutter()
    }
    const mine = epoch
    api('debug', {command, ...more}).then(next => { if (mine === epoch) absorb(next) }, warn)
  }
  async function detach() {
    const mine = epoch
    const next = await api('debug', {command:'exit'}).catch(warn)
    if (next && mine === epoch) absorb(next)
  }

  // ---- drawing ----------------------------------------------------------
  function variable(v, depth) {
    const box = node('div', '', 'dbg-node')
    const row = node('div', '', 'dbg-var')
    row.style.paddingLeft = 4 + depth * 14 + 'px'
    const open = v.ref && v.kind !== 'string'
    const twist = node('span', open ? '▸' : '', 'dbg-twist')
    row.append(twist, node('span', v.name, 'dbg-name'))
    if (v.failed) row.append(node('span', v.failed, 'dbg-failed'))
    else row.append(node('span', v.kind === 'string' ? '"' + v.value + '"' : v.value, 'dbg-value dbg-' + v.kind), node('small', v.type || ''))
    row.title = v.failed || v.type || ''
    box.append(row)
    if (open) {
      let kids
      row.classList.add('dbg-open')
      row.onclick = () => {
        if (kids) { kids.remove(); kids = null; twist.textContent = '▸'; return }
        twist.textContent = '▾'
        kids = node('div')
        box.append(kids)
        page(kids, v.ref, 0, depth + 1)
      }
    }
    return box
  }
  async function page(into, ref, start, depth) {
    const more = into.querySelector(':scope > .dbg-more')
    const answer = await ask('children', {ref, start, count:limits.children}).catch(error => ({vars:[], note:error.message}))
    if (!answer || !into.isConnected) return
    more?.remove()
    for (const v of answer.vars) into.append(variable(v, depth))
    if (answer.note || (!start && !answer.vars.length)) {
      const empty = node('div', answer.note || 'No fields', 'dbg-var dbg-note')
      empty.style.paddingLeft = 4 + depth * 14 + 'px'
      into.append(empty)
    }
    const next = start + answer.vars.length
    if (answer.total > next && answer.vars.length) {
      const rest = button('Show more · ' + next + ' of ' + answer.total, () => page(into, ref, next, depth), 'dbg-more')
      rest.style.marginLeft = 4 + depth * 14 + 'px'
      into.append(rest)
    }
  }
  function drawBar() {
    const u = mounted()
    if (!u) return
    const halted = stopped(), live = state.active && state.status !== 'ended'
    u.resume.disabled = u.over.disabled = u.into.disabled = u.out.disabled = !halted
    u.pause.disabled = !(live && state.status === 'running')
    u.stop.disabled = !state.active
    u.attach.disabled = launching
    u.threads.replaceChildren()
    for (const t of threads) {
      const option = node('option', t.name + ' · ' + (t.suspended ? 'paused' : t.status))
      option.value = t.id
      u.threads.append(option)
    }
    u.threads.hidden = !halted || !threads.length
    u.threads.value = thread
    const where = state.at?.file ? state.at.file + ':' + state.at.line : ''
    const reasons = {breakpoint:'Breakpoint', step:'Step', pause:'Paused', exception:'Exception'}
    let text = launching && !state.active ? 'Building and starting the app…' : 'Not debugging'
    if (state.active) {
      text = state.status === 'waiting' ? 'Waiting for the app to start…' : state.status === 'running' ? 'Running' :
        (reasons[state.reason] || 'Paused') + (where ? ' · ' + where : '') + (state.at?.method ? ' · ' + state.at.method + '()' : '')
      if (halted && state.exception?.type) text += ' · ' + state.exception.type + (state.exception.message ? ': ' + state.exception.message : '')
    } else if (state.message) text = state.message
    u.state.textContent = text
    u.state.title = text
    u.state.classList.toggle('dbg-paused', halted)
  }
  function drawFrames() {
    const u = mounted()
    if (!u) return
    u.frames.replaceChildren()
    frames.forEach((f, i) => {
      const row = button('', () => {
        frame = i
        drawFrames()
        show(f, i === 0)
        loadLocals()
      }, i === frame ? 'dbg-frame active' : 'dbg-frame')
      const known = resolve(f)
      row.append(node('span', f.method + (f.inlined ? ' (inline)' : ''), known ? '' : 'dbg-foreign'),
        node('small', (f.file || f.class.split('.').at(-1)) + (f.line > 0 ? ':' + f.line : '')))
      row.title = f.class + '.' + f.method
      u.frames.append(row)
    })
    if (frames.length < frameTotal) u.frames.append(button('Show more · ' + frames.length + ' of ' + frameTotal, loadFrames, 'dbg-more'))
    if (!frames.length) u.frames.append(node('div', stopped() ? 'Loading…' : 'Frames appear when the app pauses.', 'dbg-note'))
  }
  function drawVars() {
    const u = mounted()
    if (!u) return
    u.vars.replaceChildren()
    if (!stopped()) return u.vars.append(node('div', 'Variables appear when the app pauses.', 'dbg-note'))
    if (!locals) return u.vars.append(node('div', 'Loading…', 'dbg-note'))
    for (const v of locals.vars) u.vars.append(variable(v, 0))
    if (locals.note || !locals.vars.length) u.vars.append(node('div', locals.note || 'No local variables here.', 'dbg-note'))
  }
  async function evaluate(expression, compile = false) {
    const mine = epoch, held = stop
    try {
      const answer = await api('debug', {command:'eval', expression, thread, frame, compile})
      return mine === epoch && held === stop ? {...answer, name:expression} : null
    } catch (error) {
      return mine === epoch && held === stop ? {name:expression, failed:error.message} : null
    }
  }
  function drawWatches() {
    const u = mounted()
    if (!u) return
    u.watches.replaceChildren()
    for (const expression of watches) {
      const line = node('div', '', 'dbg-watch')
      const slot = variable({name:expression, value:stopped() ? '…' : '', kind:'unavailable'}, 0)
      const remove = button('', () => {
        watches = watches.filter(w => w !== expression)
        persist()
        drawWatches()
      }, 'dbg-x')
      remove.title = 'Remove watch'
      remove.append(icon('x'))
      line.append(slot, remove)
      u.watches.append(line)
      if (stopped()) evaluate(expression).then(v => { if (v && slot.isConnected) slot.replaceWith(variable(v, 0)) })
    }
  }
  function drawBreaks() {
    const u = mounted()
    if (!u) return
    u.breaks.replaceChildren()
    for (const b of items) {
      const row = node('div', '', 'dbg-break')
      const on = node('input')
      on.type = 'checkbox'
      on.checked = b.enabled
      on.title = 'Enabled'
      on.onchange = () => { b.enabled = on.checked; sync() }
      const known = state.active && verified.get(b.path + ':' + b.line)
      const name = button(fileName(b.path) + ':' + b.line, () => openFile(b.path, b.line, 1))
      name.title = known && !known.verified ? known.note || 'Not reached yet. Its class is not loaded.' : b.path
      if (known && !known.verified && b.enabled) name.classList.add('dbg-pending')
      const cond = button(b.condition ? 'if ' + b.condition : 'Add condition', event => edit(b, event.currentTarget.getBoundingClientRect()), 'dbg-cond')
      const remove = button('', () => { items = items.filter(x => x !== b); sync() }, 'dbg-x')
      remove.title = 'Remove breakpoint'
      remove.append(icon('x'))
      row.append(on, name, cond, remove)
      u.breaks.append(row)
    }
    if (!items.length) u.breaks.append(node('div', 'Click beside a line number in a Kotlin or Java file.', 'dbg-note'))
  }
  function drawLog() {
    const u = mounted()
    if (!u) return
    const text = [launchLog, state.log].filter(Boolean).join('\n')
    const pinned = u.console.scrollTop + u.console.clientHeight >= u.console.scrollHeight - 30
    if (u.log.textContent !== text) u.log.textContent = text
    u.results.replaceChildren()
    for (const r of results) {
      const item = variable(r, 0)
      // Anything the built-in evaluator cannot answer may be tried with the compiler.
      if (r.failed && !r.compiled && !/^Threw /.test(r.failed)) {
        const compile = button('Compile and evaluate', async () => {
          compile.disabled = true
          const v = await evaluate(r.name, true)
          if (!v) return
          results[results.indexOf(r)] = {...v, compiled:true}
          drawLog()
        }, 'secondary dbg-compile')
        compile.title = 'Starts a compiler with a small memory cap for this one expression.'
        item.append(compile)
      }
      u.results.append(item)
    }
    if (pinned) u.console.scrollTop = u.console.scrollHeight
  }
  function draw() {
    drawBar(); drawFrames(); drawVars(); drawWatches(); drawBreaks(); drawLog()
  }

  function tool(name, title, fn) {
    const b = button('', fn, 'dbg-tool')
    b.title = title
    b.setAttribute('aria-label', title)
    b.append(icon(name))
    return b
  }
  function section(title, ...body) {
    const box = node('section', '', 'dbg-pane')
    box.append(node('h3', title), ...body)
    return box
  }
  function entry(placeholder, submit) {
    const form = node('form', '', 'dbg-entry')
    const input = node('input')
    input.placeholder = placeholder
    input.setAttribute('aria-label', placeholder)
    input.spellcheck = false
    input.maxLength = 2048
    form.append(input)
    form.onsubmit = event => {
      event.preventDefault()
      const value = input.value.trim()
      if (!value) return
      input.value = ''
      submit(value)
    }
    return form
  }
  function check(text, read, write) {
    const label = node('label', '', 'dbg-check')
    const box = node('input')
    box.type = 'checkbox'
    box.checked = read()
    box.onchange = () => { write(box.checked); sync() }
    label.append(box, text)
    return label
  }
  function mount(output) {
    const root = node('div', '', 'debugger')
    const bar = node('div', '', 'dbg-bar')
    const u = ui = {root,
      resume:tool('play', 'Resume (F9)', () => control('resume')),
      pause:tool('pause', 'Pause', () => control('pause')),
      over:tool('stepOver', 'Step over (F8)', () => control('step', {kind:'over'})),
      into:tool('stepInto', 'Step into (F7)', () => control('step', {kind:'into'})),
      out:tool('stepOut', 'Step out (Shift+F8)', () => control('step', {kind:'out'})),
      stop:tool('stop', 'Stop debugging. The app keeps running.', detach),
      attach:button('Attach to running app', () => execute('attach'), 'secondary'),
      threads:node('select'), state:node('span', '', 'dbg-state'),
      frames:node('div', '', 'dbg-list'), vars:node('div', '', 'dbg-list'), watches:node('div'),
      breaks:node('div', '', 'dbg-list'), console:node('div', '', 'dbg-list dbg-console'),
      log:node('pre', '', 'log'), results:node('div')}
    u.threads.setAttribute('aria-label', 'Thread')
    u.threads.onchange = () => {
      thread = u.threads.value
      stop++
      frames = []; frameTotal = 0; frame = 0
      drawFrames()
      loadFrames()
      loadLocals()
    }
    u.state.setAttribute('role', 'status')
    bar.append(u.resume, u.pause, u.over, u.into, u.out, u.stop, u.threads, u.state, node('span', '', 'spacer'), u.attach)
    const watching = entry('Add watch', value => {
      if (watches.includes(value)) return
      if (watches.length >= limits.watches) return warn('Remove a watch first.')
      watches.push(value)
      persist()
      drawWatches()
    })
    const asking = entry('Evaluate expression', async value => {
      if (!stopped()) return warn('Pause the app or wait for a breakpoint first.')
      const v = await evaluate(value)
      if (!v) return
      results.push(v)
      if (results.length > limits.results) results.shift()
      drawLog()
      u.console.scrollTop = u.console.scrollHeight
    })
    u.console.append(u.log, u.results)
    const exceptions = node('div', '', 'dbg-exceptions')
    exceptions.append(check('Uncaught exceptions', () => uncaught, v => { uncaught = v }),
      check('Caught exceptions', () => caught, v => { caught = v }))
    const grid = node('div', '', 'dbg-grid')
    grid.append(section('Frames', u.frames), section('Variables', u.vars, node('h3', 'Watches'), u.watches, watching),
      section('Breakpoints', exceptions, u.breaks), section('Console', u.console, asking))
    root.append(bar, grid)
    output.append(root)
    draw()
    u.console.scrollTop = u.console.scrollHeight
  }

  return {
    mount,
    active:() => state.active,
    // A new project: forget the session view and load that project's list.
    reset() {
      epoch++
      looping = launching = false
      syncing = null
      clearTimeout(shiftTimer)
      closePop()
      state = idle
      verified = new Map()
      results = []
      launchLog = ''
      located.clear()
      clearStop()
      if (getProject()?.root) restore()
      else { items = []; watches = [] }
    },
    // The editor shows another file.
    opened:gutter,
    toggle(line, menu, rect) {
      const file = getCurrent()
      if (!file || !source(file.path)) return
      if (!menu) return toggle(file.path, line)
      if (!at(file.path, line)) toggle(file.path, line)
      const item = at(file.path, line)
      if (item) edit(item, rect)
    },
    // Lines after an edit keep their breakpoints.
    shifted(start, removed, added) {
      const path = getCurrent()?.path
      const seen = new Set()
      let moved = false
      items = items.filter(b => {
        if (b.path === path && b.line > start) {
          b.line = b.line > start + removed ? b.line + added - removed : Math.max(1, start)
          moved = true
        }
        const key = b.path + ':' + b.line
        return !seen.has(key) && seen.add(key)
      })
      if (!moved) return
      gutter()
      clearTimeout(shiftTimer)
      shiftTimer = setTimeout(sync, 600)
    },
    // Studio is about to build and start, or attach to, the app.
    async begin() {
      epoch++
      looping = false
      syncing = null
      state = idle
      results = []
      launchLog = ''
      clearStop()
      launching = true
      draw()
      gutter()
      await sync()
      watch()
    },
    end(result) {
      launching = false
      launchLog = result.ok ? '' : result.log
      draw()
      watch()
    },
    key(event) {
      if (!state.active) return false
      const key = event.key
      if (key === 'F9') control('resume')
      else if (key === 'F8') control('step', {kind:event.shiftKey ? 'out' : 'over'})
      else if (key === 'F7') control('step', {kind:'into'})
      else return false
      return true
    }
  }
}
