// Connects an editor to the open note. Nothing is written until the user changes something, except with
// protectPreview: it replaces a list preview that could show a secret, as soon as the note opens.
function connectNote({ render, preview, protectPreview = false }) {
  let note = null
  let relay = null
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
    save(text) {
      if (!note || api.locked || text === api.text) return
      api.text = text
      write(note, text)
    },
  }
  relay = new ComponentRelay({
    targetWindow: window,
    initialPermissions: [{ name: 'stream-context-item' }],
    options: { acceptsThemes: true },
  })
  relay.streamContextItem((item) => {
    const sameNote = note && note.uuid === item.uuid
    note = item
    const appData = item.content.appData && item.content.appData['org.standardnotes.sn']
    api.locked = Boolean(appData && appData.locked)
    const text = item.content.text || ''
    if (protectPreview && !api.locked && text && item.content.preview_plain !== preview(text)) write(item, text)
    if (item.isMetadataUpdate || (sameNote && text === api.text)) return
    api.text = text
    render(api, !sameNote)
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
  const label = button.textContent
  button.textContent = ok ? 'Copied' : 'Select and copy by hand'
  setTimeout(() => (button.textContent = label), 1800)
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
