// Keep directional overrides and other invisible controls visible in reviews.
// All project content goes through node() (textContent), including diff lines.
function visible(text) {
  return text.replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u061c\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]/gu,
    c => '⟨U+'+c.codePointAt(0).toString(16).padStart(4,'0')+'⟩')
}

function patch(node, text) {
  const lines = text.split('\n')
  if (lines.length > 4001 || lines.some(line => line.length > 8192)) {
    return node('div','This diff exceeds the display limit of 4,000 lines or 8,192 characters per line.','hint')
  }
  const view = node('pre','','vcs-patch')
  view.tabIndex = 0
  let before, after
  for (const line of lines) {
    if (!line) continue
    const hunk = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(line)
    let kind = 'meta', left = '', right = ''
    if (hunk) {
      before = Number(hunk[1])
      after = Number(hunk[2])
      kind = 'hunk'
    } else if (before !== undefined && /^[ +\-]/.test(line)) {
      if (line[0] !== '+') left = before++
      if (line[0] !== '-') right = after++
      kind = line[0] === '+' ? 'added' : line[0] === '-' ? 'removed' : 'context'
    }
    const row = node('span','','vcs-line '+kind)
    row.append(node('span',left),node('span',right),node('span',visible(line)))
    view.append(row)
  }
  if (!view.childElementCount) view.textContent = 'No textual differences.'
  return view
}

export function createVcs({api,node,button,project}) {
  const dialog = node('dialog','','vcs')
  dialog.setAttribute('aria-label','Local Git')
  dialog.onkeydown = e => e.stopPropagation()
  document.body.append(dialog)
  let epoch = 0, key, busy, trusted, draft = ''
  const heading = node('div','','heading')
  const body = node('div','','vcs-body')
  const notice = node('div','','vcs-note')
  notice.setAttribute('role','status')
  const refresh = button('Refresh',() => load())
  const close = button('Close',reset)
  const branch = node('span','','truncate')
  heading.append(node('strong','Local Git'),branch,node('span','','spacer'),refresh,close)
  dialog.append(heading,body,notice)

  function reset() {
    ++epoch
    busy = trusted = false
    key = null
    draft = ''
    if (dialog.open) dialog.close()
    branch.textContent = notice.textContent = ''
    body.replaceChildren()
  }
  dialog.oncancel = reset

  function open() {
    reset()
    const info = project()
    if (!info?.root) return
    key = info.key
    refresh.disabled = body.inert = false
    refresh.hidden = true
    notice.textContent = 'Git trust expires when you close this window or switch projects.'
    const prompt = node('div','','vcs-review')
    const trust = button('Trust and view status',() => {
      trusted = true
      refresh.hidden = false
      load()
    },'primary')
    prompt.append(node('strong','Trust this repository?'),node('code',visible(info.root)),
      node('p','Studio will run system Git here to read saved files and local history. Only proceed if you trust this repository and its Git metadata. Every write requires confirmation. Nothing is pushed.'),trust)
    body.replaceChildren(prompt)
    dialog.showModal()
    close.focus()
  }

  async function request(action,fields,done) {
    if (busy || !trusted || !dialog.open || project()?.key !== key) return
    const token = epoch
    busy = refresh.disabled = body.inert = true
    notice.textContent = action === 'status' || action === 'diff' ? 'Reading Git…' : 'Applying local change…'
    try {
      const result = await api('vcs',{key,trust:true,action,...fields})
      if (token !== epoch || key !== project()?.key) return
      busy = refresh.disabled = body.inert = false
      notice.textContent = 'Saved files only · Unsaved editor changes are excluded.'
      done(result)
    } catch (error) {
      if (token !== epoch || key !== project()?.key) return
      busy = refresh.disabled = body.inert = false
      notice.textContent = visible(String(error.message || error))
      if (action !== 'diff') body.replaceChildren(node('div','Refresh to check the current repository state.','hint'))
    }
  }

  function load(message) {
    request('status',{},status => {
      render(status)
      if (message) notice.textContent = message
    })
  }

  function render({revision,branch:name,changes,writable}) {
    branch.textContent = visible(name)
    const list = node('div','','vcs-list')
    const detail = node('div','','vcs-detail')
    const layout = node('div','','vcs-layout')
    layout.append(list,detail)
    const staged = changes.filter(file => file.index !== '.')
    const message = node('input')
    message.placeholder = 'Commit message'
    message.setAttribute('aria-label','Commit message')
    message.value = draft
    message.maxLength = 512
    const review = button('Review commit',reviewCommit,'primary')
    const canCommit = writable && staged.length && !staged.some(file=>file.blocked)
    message.disabled = !canCommit
    message.oninput = () => {
      if (detail.querySelector('.vcs-review')) hint()
      draft = message.value
      review.disabled = !canCommit || !draft.trim() || new TextEncoder().encode(draft.trim()).length > 512
    }
    message.oninput()
    const bar = node('div','','actions vcs-bar')
    bar.append(message,review)
    body.replaceChildren(layout,bar)
    if (!writable) notice.textContent = 'Read-only · Switch to a branch and finish any pending Git operation to make changes.'
    if (!changes.length) list.append(node('div','Working tree clean','hint'))
    const labels = {M:'Modified',A:'Added',D:'Deleted','?':'Untracked',T:'Type changed',U:'Conflict'}
    for (const cached of [true,false]) {
      const side = cached ? 'index' : 'work'
      const count = changes.filter(file => file[side] !== '.').length
      if (!count) continue
      list.append(node('strong',(cached?'Staged':'Unstaged')+' · '+count))
      changes.forEach((file,id)=>{
        if (file[side] === '.') return
        const label = labels[file[side]] || 'Unavailable'
        const row = button('',()=>select(row,file,id,cached))
        row.append(node('small',label),node('span',visible(file.path)))
        row.title = visible(file.path)
        list.append(row)
      })
    }
    function hint() {
      detail.replaceChildren(node('div',changes.length?'Select a change to review its diff.':'No changes to review.','hint'))
      list.querySelector('.active')?.classList.remove('active')
    }
    hint()

    function select(row,file,id,cached) {
      hint()
      row.classList.add('active')
      const title = node('strong',(cached?'Staged · ':'Unstaged · ')+visible(file.path))
      detail.replaceChildren(title)
      if (file.blocked) {
        detail.append(node('div','Linked paths, conflicts, submodules and unsupported filenames are read-only.','hint'))
        return
      }
      request('diff',{revision,id,staged:cached},({diff,view,unavailable})=>{
        const lines = unavailable ? node('div',unavailable,'hint') : patch(node,diff)
        detail.append(lines)
        if (!writable || (!cached && lines.tagName !== 'PRE')) return
        const action = cached?'unstage':'stage'
        const label = cached?'Unstage':'Stage'
        const actions = node('div','','actions vcs-bar')
        const change = button(label+' file',()=>{
          const confirm = button('Confirm '+action,()=>{
            const fields = {id,revision,confirm:true}
            if (!cached) fields.view = view
            request(action,fields,()=>load(cached?'File unstaged. Working file unchanged.':'File staged.'))
          },'primary')
          const cancel = button('Cancel',()=>actions.replaceChildren(change))
          actions.replaceChildren(node('span',label+' this file?'),cancel,confirm)
          cancel.focus()
        })
        actions.append(change)
        detail.append(actions)
      })
    }

    function reviewCommit() {
      const summary = draft.trim()
      const review = node('div','','vcs-review')
      const files = node('ul')
      for (const file of staged) files.append(node('li',visible(file.path)))
      const actions = node('div','','actions')
      const cancel = button('Cancel',hint)
      const confirm = button('Confirm local commit',()=>{
        request('commit',{revision,message:summary,confirm:true},()=>{
          draft = ''
          load('Local commit created. Nothing pushed.')
        })
      },'primary')
      actions.append(cancel,confirm)
      review.append(node('strong','Commit to '+visible(name)+' locally?'),node('code',visible(summary)),
        node('span','All staged files · '+staged.length),files,actions)
      hint()
      detail.replaceChildren(review)
      cancel.focus()
    }
  }
  return {open,reset}
}
