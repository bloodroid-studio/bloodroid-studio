const windowMs = 120000
const delayMs = 2500

function bytes(value) {
  if (value < 1024) return value+' B/s'
  if (value < 1048576) return (value/1024).toFixed(1)+' KiB/s'
  return (value/1048576).toFixed(1)+' MiB/s'
}
const metrics = [
  {title:'CPU', keys:['cpuPermille'], min:1000, format:n=>(n/10).toFixed(1)+'%',
    source:s=>s.cpuSource && '/proc/<pid>/stat · 100% = 1 core'},
  {title:'RAM', keys:['rssKiB'], min:1, format:n=>(n/1024).toFixed(1)+' MiB',
    detail:'Summed process RSS can count shared pages more than once.',
    source:s=>s.rssKiB != null && 'ps · RSS incl. shared pages'},
  {title:'Network', keys:['rxBps','txBps'], min:1, format:bytes,
    detail:'UID totals include other packages sharing this UID.',
    source:s=>s.networkSource && (s.networkSource==='bpf'?'BPF':'xt_qtaguid')+' · UID '+s.uid+' · shared UID possible'}
]

function svg(tag, props) {
  const el = document.createElementNS('http://www.w3.org/2000/svg',tag)
  for (const [key,value] of Object.entries(props)) el.setAttribute(key,value)
  return el
}

function chart(metric, node) {
  const box = node('section','','prof-chart')
  const head = node('div','','prof-head')
  const value = node('strong')
  const peak = node('small')
  const plot = svg('svg',{viewBox:'0 0 320 60',preserveAspectRatio:'none','aria-hidden':true})
  const caption = node('div','','prof-source')
  head.append(node('b',metric.title),value,peak)
  box.append(head,plot,caption)

  function update(history) {
    const sample = history.at(-1)
    const source = sample && metric.source(sample)
    const [first,second] = metric.keys
    caption.textContent = source || (sample ? 'Counters restricted or missing' : 'Awaiting sample')
    caption.title = source && metric.detail || caption.textContent
    value.replaceChildren()
    if (!sample || sample[first] == null) {
      value.textContent = sample ? source ? 'Measuring…' : 'Unavailable' : '—'
    } else if (second) {
      value.append(node('span','↓ '+bytes(sample[first])),node('span','↑ '+bytes(sample[second]),'prof-tx'))
    } else value.textContent = metric.format(sample[first])
    plot.replaceChildren()
    const values = history.flatMap(s=>metric.keys.map(k=>s[k])).filter(Number.isFinite)
    peak.textContent = values.length ? 'Peak '+metric.format(Math.max(...values)) : ''
    const top = Math.max(metric.min,...values)
    for (const [index,key] of metric.keys.entries()) {
      let path = '', segment = false
      const color = index ? 'prof-tx' : ''
      for (const point of history) {
        if (!Number.isFinite(point[key])) { segment = false; continue }
        const x = 318 - (sample.time-point.time)*316/windowMs
        const y = 57 - point[key]*54/top
        path += (segment?'L':'M')+x.toFixed(1)+' '+y.toFixed(1)
        if (point===sample || !segment) {
          plot.append(svg('circle',{cx:x,cy:y,r:1.9,class:color}))
        }
        segment = true
      }
      if (path) plot.append(svg('path',{d:path,class:color}))
    }
  }
  update([])
  return {box,update}
}

export function createProfiler({api,node,button,getSerial}) {
  let dispose, pending
  function reset() {
    dispose?.()
    dispose = null
  }
  function mount(output) {
    reset()
    const serial = getSerial()
    const root = node('div','','profiler')
    const controls = node('div','','prof-controls')
    const input = node('input')
    input.placeholder = 'Package · defaults to last build'
    input.setAttribute('aria-label','Application package')
    input.autocomplete = 'off'
    input.spellcheck = false
    input.maxLength = 255
    const status = node('span','','prof-status')
    status.setAttribute('role','status')
    const toggle = button('Pause',()=>active ? stop('Paused') : start(),'secondary')
    const device = node('span',serial==='@studio' ? 'Studio' : serial,'prof-device')
    device.title = serial
    controls.append(device,input,toggle,status,node('small','Last 2 min'))
    const charts = metrics.map(metric=>chart(metric,node))
    const row = node('div','','prof-row')
    row.append(...charts.map(c=>c.box))
    root.append(controls,row)
    output.append(root)

    let history = [], timer, generation = 0, active = false, fresh = true
    const visible = () => !document.hidden && root.isConnected && !root.closest('[hidden]') && getSerial()===serial
    function suspend() {
      clearTimeout(timer)
      generation++
      fresh = true
    }
    function stop(message) {
      suspend()
      active = false
      toggle.textContent = 'Start'
      status.textContent = message
      status.title = message
    }
    function clear() {
      history = []
      for (const c of charts) c.update(history)
    }
    function start() {
      suspend()
      clear()
      if (!serial || serial!==getSerial()) return stop('Select a connected device.')
      active = true
      toggle.textContent = 'Pause'
      status.textContent = 'Connecting…'
      status.title = ''
      poll(generation)
    }
    async function poll(id) {
      const current = () => id===generation && active && visible()
      if (!current()) return
      // A prior mount may still be completing its last bounded request.
      if (pending) {
        try { await pending } catch {}
        if (!current()) return
      }
      let next = delayMs
      try {
        const request = {serial,package:input.value.trim(),reset:fresh}
        pending = api('profileSample',request)
        const sample = await pending
        if (!current()) return
        if (sample.error) throw new Error(sample.error)
        if (sample.retryMs) {
          next = Math.max(500,Math.min(delayMs,sample.retryMs))
          return
        }
        if (!request.package) input.value = sample.package
        fresh = false
        const time = performance.now()
        if (history.length && history.at(-1).uid!==sample.uid) clear()
        history = history.filter(s=>time-s.time<=windowMs).slice(-59)
        history.push({...sample,time})
        for (const c of charts) c.update(history)
        status.textContent = 'Live · '+sample.processes+(sample.processes===1?' process':' processes')
        status.title = sample.package+' · UID '+sample.uid
      } catch (error) {
        if (current()) {
          clear()
          stop(error.message || 'Profiler unavailable')
        }
      } finally {
        pending = null
        if (current()) timer = setTimeout(()=>poll(id),next)
      }
    }
    function visibility() {
      if (!active) return
      if (document.hidden) suspend()
      else if (visible()) start()
    }
    input.oninput = () => { stop('Press Enter to sample this app.'); clear() }
    input.onkeydown = e => { if (e.key==='Enter') start() }
    dispose = () => {
      stop('')
      document.removeEventListener('visibilitychange',visibility)
      root.remove()
    }
    document.addEventListener('visibilitychange',visibility)
    start()
  }
  return {mount,reset}
}
