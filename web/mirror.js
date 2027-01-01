// Annex B key access units carry SPS/PPS. Use the encoder's profile,
// constraints and level, including when Android restarts the encoder.
function codecOf(data) {
  for (let i = 3; i + 3 < data.length; i++) {
    if (data[i-3] === 0 && data[i-2] === 0 && data[i-1] === 1 && (data[i] & 31) === 7) {
      return 'avc1.' + Array.from(data.subarray(i+1, i+4), n => n.toString(16).padStart(2,'0')).join('')
    }
  }
  throw Error('Missing H.264 configuration')
}

async function play(signal, target, draw, failed) {
  const bridge = window.bloodroid
  let id, decoder, codec, width, height, reading, latest, paint
  const timeout = setTimeout(() => failed(Error('No video received')), 8000)
  function stop() {
    if (id != null) bridge.mirrorStop(id).catch(() => {})
  }
  function clearPicture() {
    cancelAnimationFrame(paint)
    latest?.close()
    latest = paint = null
  }
  signal.addEventListener('abort', () => {
    clearTimeout(timeout)
    clearPicture()
    if (decoder && decoder.state !== 'closed') decoder.close()
    stop()
  }, {once:true})

  // Only discard *decoded* frames. Dropping a compressed delta corrupts
  // every following prediction until the next keyframe.
  function output(frame) {
    if (signal.aborted) return frame.close()
    latest?.close()
    latest = frame
    if (paint != null) return
    paint = requestAnimationFrame(() => {
      paint = null
      const frame = latest
      latest = null
      try {
        draw(frame, width || frame.displayWidth, height || frame.displayHeight)
        clearTimeout(timeout)
      } catch (error) {
        failed(error)
      } finally {
        frame.close()
      }
    })
  }

  // Pull one complete access unit at a time. Let the decoder's dequeue
  // event resume reads when it has room instead of growing an IPC backlog.
  async function read() {
    if (reading || signal.aborted || decoder.decodeQueueSize >= 3) return
    reading = true
    try {
      const packet = await bridge.mirrorRead(id)
      if (signal.aborted) return
      const {data, key, timestamp} = packet
      if (key) {
        const next = codecOf(data)
        if (codec !== next || width !== packet.width || height !== packet.height) {
          // An encoder restart can rotate the device while an old picture
          // is still queued. A keyframe is a safe place to drop that work.
          if (codec) {
            decoder.reset()
            clearPicture()
          }
          codec = next
          decoder.configure({codec, optimizeForLatency:true})
        }
      }
      // The initial display probe can complete after the first IDR.
      if (key || !width || !height) {
        width = packet.width
        height = packet.height
      }
      if (!codec) throw Error('Video did not start on a keyframe')
      decoder.decode(new EncodedVideoChunk({type:key?'key':'delta',timestamp,data}))
      reading = false
      read()
    } catch (error) {
      if (!signal.aborted) failed(error)
    }
  }

  try {
    if (!bridge.mirrorStart || !window.VideoDecoder || !window.EncodedVideoChunk) {
      throw Error('Live video unavailable')
    }
    decoder = new VideoDecoder({output, error:failed})
    id = await bridge.mirrorStart(target)
    if (signal.aborted) return stop()
    decoder.ondequeue = read
    read()
  } catch (error) {
    if (!signal.aborted) failed(error)
  }
}

export function openMirror({$, api, warn, serial, key}) {
  const screen = $('screen'), image = $('capture')
  const canvas = document.createElement('canvas')
  canvas.id = 'mirrorVideo'
  canvas.setAttribute('aria-label','Live device screen')
  const context = canvas.getContext('2d',{alpha:false})
  const mode = document.createElement('span'), notice = document.createElement('span')
  mode.id = 'mirrorMode'
  mode.setAttribute('role','status')
  notice.id = 'mirrorNotice'
  $('closeScreen').before(mode)
  image.after(canvas, notice)
  const lifetime = new AbortController()
  const options = {signal:lifetime.signal}
  let run, size, pointer, refresh, sending = false
  const inputs = []

  function status(text, message = '') {
    mode.textContent = text
    mode.classList.toggle('live', text === 'Live')
    notice.textContent = message
    notice.hidden = !message
  }
  function show(element, width, height) {
    if (size?.width === width && size.height === height && size.element === element) return
    pointer = null
    size = {width, height, element}
    element.style.setProperty('--aspect', width / height)
    element.hidden = false
    notice.hidden = true
  }
  function draw(frame, width, height) {
    if (canvas.width !== frame.displayWidth) canvas.width = frame.displayWidth
    if (canvas.height !== frame.displayHeight) canvas.height = frame.displayHeight
    context.drawImage(frame, 0, 0)
    if (canvas.hidden) status('Live')
    show(canvas, width, height)
  }
  function reset() {
    inputs.length = 0
    run?.abort()
    run = size = pointer = refresh = null
    canvas.hidden = image.hidden = true
    image.removeAttribute('src')
  }
  function snapshots(reason) {
    reset()
    mode.title = (reason.message || 'Live video unavailable').slice(0,300)
    status('Snapshots', 'Getting device screen…')
    run = new AbortController()
    const {signal} = run
    let timer, busy, again
    signal.addEventListener('abort', () => clearTimeout(timer), {once:true})
    async function capture() {
      if (signal.aborted) return
      if (busy) {
        again = true
        return
      }
      clearTimeout(timer)
      busy = true
      try {
        const result = await api('screen',{serial,action:'capture'})
        if (signal.aborted) return
        image.src = 'data:image/png;base64,' + result.image
        await image.decode()
        if (signal.aborted) return
        show(image, image.naturalWidth, image.naturalHeight)
        timer = setTimeout(capture, again ? 0 : 1000)
        busy = again = false
      } catch (error) {
        if (signal.aborted) return
        reset()
        const message = error.message || 'Cannot capture device screen.'
        status('Unavailable', message.slice(0,200) + ' Refresh to retry.')
      }
    }
    refresh = capture
    capture()
  }
  function connect() {
    reset()
    if (document.hidden) return
    mode.title = ''
    status('Connecting', 'Starting device screen…')
    run = new AbortController()
    const {signal} = run
    play(signal, {key,serial}, draw, error => {
      if (!signal.aborted) snapshots(error)
    })
  }
  async function input(action, point) {
    if (!run) return
    if (inputs.length >= 16) return warn('Device input is busy. Wait a moment and retry.')
    inputs.push({active:run,action,...point})
    if (sending) return
    sending = true
    try {
      while (inputs.length) {
        const {active,...event} = inputs.shift()
        try {
          await api('screen',{serial,...event})
          if (!active.signal.aborted && !inputs.length) refresh?.()
        } catch (error) {
          if (!active.signal.aborted) {
            inputs.length = 0
            warn(error)
          }
        }
      }
    } finally {
      sending = false
    }
  }

  function position(event) {
    const rect = size.element.getBoundingClientRect()
    const pixel = (offset, length, count) => Math.max(0,Math.min(count-1,Math.floor(offset*count/length)))
    return {x:pixel(event.clientX-rect.left,rect.width,size.width),
            y:pixel(event.clientY-rect.top,rect.height,size.height)}
  }
  for (const element of [canvas,image]) {
    element.tabIndex = 0
    element.title = 'Click to control · Arrow keys, Enter, Backspace, Space and Escape'
    element.addEventListener('keydown', event => {
      if (event.altKey || event.metaKey || event.ctrlKey || event.isComposing || size?.element !== element) return
      const code = {ArrowLeft:'DPAD_LEFT', ArrowRight:'DPAD_RIGHT', ArrowUp:'DPAD_UP',
        ArrowDown:'DPAD_DOWN', Enter:'ENTER', Backspace:'DEL', ' ':'SPACE', Escape:'BACK'}[event.key]
      if (!code) return
      event.preventDefault()
      if (!event.repeat || !inputs.length) input('key',{keyCode:'KEYCODE_'+code})
    }, options)
    element.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0 || pointer || element !== size?.element) return
      element.focus({preventScroll:true})
      element.setPointerCapture(event.pointerId)
      pointer = {id:event.pointerId, start:position(event), time:event.timeStamp,
        x:event.clientX, y:event.clientY}
    }, options)
    element.addEventListener('pointerup', event => {
      if (pointer?.id !== event.pointerId) return
      const {start, time, x, y} = pointer
      pointer = null
      const end = position(event)
      const duration = Math.max(1,Math.min(5000,Math.round(event.timeStamp-time)))
      if (Math.hypot(event.clientX-x,event.clientY-y) < 4 && duration < 500) input('tap',start)
      else input('swipe',{...start,x2:end.x,y2:end.y,duration})
    }, options)
    function cancel(event) {
      if (pointer?.id === event.pointerId) pointer = null
    }
    element.addEventListener('lostpointercapture', cancel, options)
    element.addEventListener('pointercancel', cancel, options)
  }
  for (const button of screen.querySelectorAll('[data-input]')) {
    const action = button.dataset.input
    button.addEventListener('click', action === 'capture' ? connect : () => input(action), options)
  }
  function close() {
    lifetime.abort()
    reset()
    canvas.remove()
    mode.remove()
    notice.remove()
    screen.hidden = true
  }
  document.addEventListener('visibilitychange', connect, options)
  window.addEventListener('pagehide', close, options)
  screen.hidden = false
  connect()
  return {serial,close}
}
