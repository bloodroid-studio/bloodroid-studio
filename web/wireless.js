const modes = {
  scan: ['Scan QR', 'On Android 11 or later, open Developer options → Wireless debugging → Pair device with QR code. Use the same Wi-Fi as this computer.'],
  pair: ['Pair', 'On Android 11 or later, open Developer options → Wireless debugging → Pair using pairing code. Keep that window open.'],
  connect: ['Connect', 'Use IP address & port on the main Wireless debugging screen. The pairing window shows a different port.'],
  disconnect: ['Disconnect', 'Use the connection address in Devices. This ends one connection. To revoke access, choose Forget on your phone.']
}

const problems = new Map(Object.entries({
  tools: 'Install or update Android Platform Tools in Studio setup, then try again.',
  environment: 'Use a local ADB server. Turn off ADB tracing and custom server overrides, then restart Studio.',
  busy: 'Another wireless request is running. Wait for it to finish and try again.',
  timeout: 'ADB timed out. Check that both devices are on the same Wi-Fi and verify the current port.',
  response: 'Unexpected ADB response. Refresh Devices and check your Platform Tools version.',
  pair: 'Pairing failed. Open a fresh pairing window and enter its new port and six-digit code.',
  discovery: 'This ADB cannot look for phones on the network. Choose Pair and type the code instead.',
  address: 'The phone did not answer from a private IPv4 address. Join the same Wi-Fi or choose Pair.',
  scan: 'Pairing failed. Show a new QR code and scan it again.',
  connect: 'Could not connect. Check the main Wireless debugging port, verify both devices share Wi-Fi and pair again if needed.',
  disconnect: 'Could not confirm disconnection. Refresh Devices and check the exact connection address.'
}))

// Give immediate guidance. The Blood worker enforces this independently.
function validEndpoint(value) {
  const parts = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3}):([1-9]\d{0,4})$/.exec(value)
  if (!parts || Number(parts[5]) > 65535) return false
  const ip = parts.slice(1,5)
  if (ip.some(octet => Number(octet) > 255 || String(Number(octet)) !== octet)) return false
  const [a,b] = ip.map(Number)
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)
}

function element(tag, text = '', className = '') {
  const node = document.createElement(tag)
  node.className = className
  node.textContent = text
  return node
}

const delay = ms => new Promise(done => setTimeout(done, ms))

// 32 symbols divide a random byte evenly. Omit characters that look alike.
function token(length) {
  const symbols = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return Array.from(crypto.getRandomValues(new Uint8Array(length)), byte => symbols[byte % 32]).join('')
}

// Scanners need dark modules on white with a margin of four modules.
function drawQr(rows) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  const path = document.createElementNS(svg.namespaceURI, 'path')
  let data = ''
  rows.forEach((row, y) => [...row].forEach((cell, x) => { if (cell === '1') data += `M${x} ${y}h1v1h-1z` }))
  path.setAttribute('d', data)
  svg.setAttribute('viewBox', `-4 -4 ${rows.length + 8} ${rows.length + 8}`)
  svg.setAttribute('role', 'img')
  svg.setAttribute('aria-label', 'Pairing QR code')
  svg.append(path)
  return svg
}

export function createWireless({api, refreshDevices}) {
  // Open on Pair after ADB reports that it cannot look for phones.
  let dialog, discovery = true
  function close() {
    if (!dialog) return
    dialog.querySelector('input[type=password]').value = ''
    dialog.close()
    dialog.remove()
    dialog = null
  }

  function open(serial = '') {
    close()
    const panel = dialog = element('dialog', '', 'wireless')
    const heading = element('h2', 'Wireless debugging')
    heading.id = 'wireless-title'
    panel.setAttribute('aria-labelledby', heading.id)
    panel.onkeydown = event => event.stopPropagation()
    panel.oncancel = event => { event.preventDefault(); close() }
    const picker = element('div', '', 'wireless-modes')
    const hint = element('p')
    const form = element('form')
    form.autocomplete = 'off'
    const addressLabel = element('label')
    const address = element('input')
    Object.assign(address, {spellcheck:false, autocapitalize:'off', placeholder:'192.168.1.24:37149'})
    const codeLabel = element('label', 'Six-digit pairing code')
    const code = element('input')
    Object.assign(code, {type:'password', inputMode:'numeric', autocomplete:'off', placeholder:'••••••'})
    codeLabel.append(code)
    const trustLabel = element('label', '', 'wireless-trust')
    const trust = element('input')
    trust.type = 'checkbox'
    trustLabel.append(trust, 'I trust this phone, computer and Wi-Fi network.')
    const figure = element('div', '', 'wireless-qr')
    figure.hidden = true
    const status = element('div', '', 'wireless-status')
    status.setAttribute('role', 'status')
    const controls = element('div', '', 'wireless-controls')
    const dismiss = element('button', 'Close')
    dismiss.type = 'button'
    dismiss.onclick = close
    const submit = element('button', '', 'primary')
    submit.type = 'submit'
    controls.append(dismiss, submit)
    form.append(addressLabel, codeLabel, trustLabel, figure, status, controls)
    panel.append(heading, picker, hint, form)
    document.body.append(panel)

    let attempt = 0, action, busy = false, pairing = '', connection = validEndpoint(serial) ? serial : ''
    function feedback(text, kind = '') {
      status.dataset.kind = kind
      status.textContent = text
    }
    function clearQr() {
      attempt++
      figure.replaceChildren()
      figure.hidden = true
      submit.textContent = 'Show QR code'
    }
    async function request(payload) {
      try {
        return await api('wireless', payload)
      } catch {
        // Transport errors can include untrusted text. Never render or log it.
      }
    }
    function explain(result) {
      feedback(problems.get(result?.reason) || 'Request failed. Check the current project and refresh Devices before retrying.', 'error')
    }
    async function refresh() {
      try {
        await refreshDevices()
      } catch {
        if (dialog === panel) feedback('ADB succeeded. Refresh Devices to check the current connection.', 'success')
      }
    }
    async function scan() {
      clearQr()
      const id = attempt
      const active = () => dialog === panel && attempt === id
      const code = {service:'studio-' + token(10), secret:token(12), trust:true}
      setBusy(true)
      feedback('Preparing QR code…')
      let result = await request({action:'qr', ...code})
      if (!active()) return
      setBusy(false)
      if (result) discovery = result.reason !== 'discovery'
      if (result?.ok !== true) return explain(result)
      figure.append(drawQr(result.rows))
      figure.hidden = false
      submit.textContent = 'New QR code'
      feedback('Waiting for your phone to scan this code…')
      const end = Date.now() + 120000
      result = {reason:'waiting'}
      do {
        await delay(1000)
        if (!active()) return
        // Like the Devices panel, start no work while the window is hidden.
        if (!document.hidden) result = await request({action:'scan', ...code})
      } while (active() && ['waiting','busy'].includes(result?.reason) && Date.now() < end)
      // Pairing can finish after the dialog closes or another mode opens.
      if (!active()) return result?.ok === true ? refresh() : undefined
      clearQr()
      if (result?.reason === 'waiting') return feedback('This code expired. Show a new one when your phone is ready.', 'error')
      if (result?.ok !== true) return explain(result)
      if (result.serial) feedback('Connected. Select the phone in Devices.', 'success')
      else feedback('Paired. If the phone is missing in Devices, choose Connect.', 'success')
      await refresh()
    }
    function select(next) {
      if (busy || next === action) return
      clearQr()
      action = next
      for (const option of picker.children) option.setAttribute('aria-pressed', option.value === action)
      const pair = action === 'pair'
      hint.textContent = modes[action][1]
      addressLabel.textContent = pair ? 'Pairing IP address and port' : 'Connection IP address and port'
      addressLabel.append(address)
      addressLabel.hidden = action === 'scan'
      address.value = action === 'disconnect' ? connection : ''
      codeLabel.hidden = !pair
      code.value = ''
      trust.checked = false
      if (action !== 'scan') submit.textContent = modes[action][0] + ' device'
      feedback('')
      focus()
    }
    function focus() { (action === 'scan' ? trust : address).focus() }
    for (const [key, [label]] of Object.entries(modes)) {
      const option = element('button', label)
      option.value = key
      option.onclick = () => select(key)
      picker.append(option)
    }
    form.oninput = event => {
      if (event.target !== trust) trust.checked = false
      // Withdrawing trust stops looking for the phone.
      if (action === 'scan' && !trust.checked) clearQr()
      if (figure.hidden) feedback('')
    }
    function setBusy(value) {
      busy = value
      for (const control of [...picker.children, address, code, trust, submit]) control.disabled = value
    }
    function invalid(field, message) {
      feedback(message, 'error')
      field.focus()
    }
    form.onsubmit = async event => {
      event.preventDefault()
      if (busy || dialog !== panel) return
      if (action === 'scan') {
        if (!trust.checked) return invalid(trust, 'Confirm that you trust this phone, computer and network.')
        return scan()
      }
      const endpoint = address.value
      if (!validEndpoint(endpoint)) return invalid(address, 'Enter a private IPv4 address and port, for example 192.168.1.24:37149.')
      if (action === 'connect' && endpoint === pairing) return invalid(address, 'Use the connection port from the main Wireless debugging screen.')
      if (action === 'pair' && !/^[0-9]{6}$/.test(code.value)) return invalid(code, 'Enter all six digits from the pairing window.')
      if (!trust.checked) return invalid(trust, 'Confirm that you trust this phone, computer and network.')
      const payload = {action, endpoint, trust:true}
      if (action === 'pair') payload.code = code.value
      code.value = ''
      trust.checked = false
      setBusy(true)
      feedback('Waiting for ADB…')
      const result = await request(payload)
      if (dialog !== panel) return
      setBusy(false)
      if (result?.ok !== true) return explain(result)
      if (action === 'pair') {
        pairing = endpoint
        select('connect')
        feedback('Paired. Check Devices before connecting manually.', 'success')
      } else if (action === 'connect') {
        connection = endpoint
        feedback('Connected. Select the phone in Devices.', 'success')
      } else {
        connection = address.value = ''
        feedback('Disconnected. The phone is still paired.', 'success')
      }
      await refresh()
    }
    select(connection ? 'disconnect' : discovery ? 'scan' : 'pair')
    panel.showModal()
    focus()
  }
  return {open, close}
}
