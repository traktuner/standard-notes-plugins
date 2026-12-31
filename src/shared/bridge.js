// Connects an editor to the open note. Nothing is written until the user changes something, except with
// protectPreview: it replaces a list preview that could show a secret, as soon as the note opens.
function connectNote({ render, preview, protectPreview = false }) {
  let note = null
  let relay = null
  let recent = [] // own saves of the last seconds
  const write = (target, text) => {
    relay.saveItemWithPresave(target, () => {
      target.content.text = text
      target.content.preview_plain = preview(text)
      target.content.preview_html = undefined
    })
  }
  const api = {
    text: '',
    locked: false,
    stalePreview: false,
    save(text) {
      if (!note || api.locked || text === api.text) return
      api.text = text
      recent = [...recent.filter((entry) => Date.now() - entry.time < 2000), { text, time: Date.now() }]
      write(note, text)
    },
  }
  relay = new ComponentRelay({
    targetWindow: window,
    initialPermissions: [{ name: 'stream-context-item' }],
    // Save at once. A delayed save is lost when the user leaves the note, and it can overwrite a synced change.
    options: { acceptsThemes: true, coallesedSaving: false },
  })
  relay.streamContextItem((item) => {
    const sameNote = note && note.uuid === item.uuid
    const wasLocked = api.locked
    const wasStale = api.stalePreview
    note = item
    const appData = item.content.appData && item.content.appData['org.standardnotes.sn']
    api.locked = Boolean(appData && appData.locked)
    let text = item.content.text || ''
    if (!sameNote) recent = []
    // The app can send an older state of our own typing after a title or lock change. Keep the newer text.
    else if (text !== api.text && recent.some((entry) => entry.text === text && Date.now() - entry.time < 2000)) text = api.text
    const unsafe = protectPreview && text !== '' && item.content.preview_plain !== preview(text)
    // Revision history shows a copy that cannot be saved; the app marks it with the date 1970.
    // A note that was never synced has the same date, so its preview is replaced after the first sync or edit.
    const readOnly = item.updated_at !== undefined && new Date(item.updated_at).getTime() === 0
    api.stalePreview = unsafe && (api.locked || readOnly)
    if (unsafe && !api.stalePreview) write(item, text)
    const lockChanged = !sameNote || wasLocked !== api.locked || wasStale !== api.stalePreview
    if (!lockChanged && (item.isMetadataUpdate || text === api.text)) return
    api.text = text
    const active = document.activeElement
    const cursor = sameNote && active && active.tagName === 'TEXTAREA' ? [active.selectionStart, active.selectionEnd] : null
    render(api, !sameNote)
    const area = cursor && document.querySelector('textarea')
    if (area) {
      area.focus()
      area.setSelectionRange(...cursor)
    }
  })
  return api
}

// The app does not grant the clipboard API to plugin frames, so fall back to the copy command.
async function copyText(value, button) {
  let ok = false
  const area = document.createElement('textarea')
  area.value = value
  document.body.appendChild(area)
  area.select()
  try {
    ok = document.execCommand('copy')
  } catch (error) {
    ok = false
  }
  area.remove()
  if (!ok) {
    try {
      await navigator.clipboard.writeText(value)
      ok = true
    } catch (error) {
      ok = false
    }
  }
  const label = (button.dataset.label ||= button.textContent)
  button.textContent = ok ? 'Copied' : 'Copy failed'
  clearTimeout(button.resetTimer)
  button.resetTimer = setTimeout(() => (button.textContent = label), 1800)
  return ok
}

function el(tag, attributes = {}, ...children) {
  const node = document.createElement(tag)
  for (const [key, value] of Object.entries(attributes)) {
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value)
    else if (value !== false && value !== undefined) node.setAttribute(key, value === true ? '' : value)
  }
  node.append(...children.filter((child) => child !== null && child !== undefined))
  return node
}

// "Text" view shared by all editors: the note stays plain text.
function rawEditor(note) {
  const area = el('textarea', { spellcheck: 'false', autocapitalize: 'off', readonly: note.locked })
  area.value = note.text
  area.addEventListener('input', () => note.save(area.value))
  return area
}
