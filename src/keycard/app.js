let view = 'cards'
const main = document.querySelector('main')
const note = connectNote({ preview: KeyCard.preview, protectPreview: true, render: (_, isNewNote) => { if (isNewNote) view = 'cards'; draw() } })

document.querySelector('#cards').addEventListener('click', () => { view = 'cards'; draw() })
document.querySelector('#text').addEventListener('click', () => { view = 'text'; draw() })
document.querySelector('#add').addEventListener('click', () => {
  if (note.locked) return
  const block = 'Name: \nUser: \nSecret: \nExpires: \n'
  note.save(note.text.trim() ? `${note.text.replace(/\s*$/, '')}\n\n${block}` : block)
  view = 'text'
  draw()
})

function fieldRow(field) {
  if (field.label && !field.value) {
    return el('div', { class: 'row' }, el('span', { class: 'label' }, field.label), el('span', { class: 'value muted' }, '—'))
  }
  let shown = !field.secret
  const value = el('span', { class: 'value' })
  const show = () => (value.textContent = shown ? field.value : '••••••••••')
  show()
  const copy = el('button', { onclick: () => copyText(field.value, copy) }, 'Copy')
  const reveal = field.secret
    ? el('button', { onclick: () => { shown = !shown; show(); reveal.textContent = shown ? 'Hide' : 'Show' } }, 'Show')
    : null
  let expiry = field.badDate ? el('strong', { class: 'warn' }, '▲ date not understood') : null
  if (field.daysLeft !== undefined) {
    const left = field.daysLeft
    expiry = el('strong', { class: left < 0 ? 'danger' : left <= 30 ? 'warn' : 'muted' },
      left < 0 ? `✖ expired ${-left} days ago` : left <= 30 ? `▲ ${left} days left` : `${left} days left`)
  }
  return el('div', { class: 'row' }, el('span', { class: 'label' }, field.label), value, expiry, reveal, copy)
}

function draw() {
  main.replaceChildren()
  if (view === 'text') return main.append(rawEditor(note))
  if (note.stalePreview) {
    main.append(el('p', { class: 'warn' }, '▲ The preview in the note list may still show secrets. It is replaced when the note is unlocked and synced, or after your next change.'))
  }
  const entries = KeyCard.parse(note.text)
  if (!entries.length) main.append(el('p', { class: 'muted' }, 'Add an entry, or write lines such as "Secret: value" in the text view.'))
  for (const entry of entries) {
    main.append(el('div', { class: 'card' }, entry.name ? el('strong', {}, entry.name) : null, ...entry.fields.map(fieldRow)))
  }
}
