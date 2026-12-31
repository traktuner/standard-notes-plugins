let view = 'fill'
let selected = 0
const values = {} // kept in memory only, never written into the note
const main = document.querySelector('main')
const note = connectNote({
  preview: Snippets.preview,
  render: (_, isNewNote) => {
    if (isNewNote) {
      view = 'fill'
      selected = 0
      for (const key of Object.keys(values)) delete values[key]
    }
    draw()
  },
})
document.querySelector('#fill').addEventListener('click', () => { view = 'fill'; draw() })
document.querySelector('#text').addEventListener('click', () => { view = 'text'; draw() })

function draw() {
  main.replaceChildren()
  if (view === 'text') return main.append(rawEditor(note))
  const snippets = Snippets.parse(note.text)
  if (!snippets.length) {
    return main.append(el('p', { class: 'muted' }, 'Open the text view and write a command or prompt. Mark gaps like {{server}} or {{lines|100}}.'))
  }
  selected = Math.min(selected, snippets.length - 1)
  const snippet = snippets[selected]
  if (snippets.length > 1) {
    const picker = el('select', { onchange: (event) => { selected = Number(event.target.value); draw() } },
      ...snippets.map((item, index) => el('option', { value: index, selected: index === selected }, item.title)))
    main.append(el('div', { class: 'row' }, picker))
  } else main.append(el('strong', {}, snippet.title))
  const result = el('pre', {})
  const update = () => (result.textContent = Snippets.fill(snippet.body, values))
  for (const hole of Snippets.holes(snippet.body)) {
    const input = el('input', { class: 'value', placeholder: hole.name, autocapitalize: 'off', spellcheck: 'false',
      oninput: (event) => { values[hole.name] = event.target.value; update() } })
    input.value = Object.hasOwn(values, hole.name) ? values[hole.name] : hole.fallback
    main.append(el('label', { class: 'row' }, el('span', { class: 'label' }, hole.name), input))
  }
  update()
  const copy = el('button', { class: 'primary', onclick: () => copyText(result.textContent, copy) }, 'Copy')
  main.append(result, copy)
}
