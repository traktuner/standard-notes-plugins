let view = 'log'
let message = ''
const main = document.querySelector('main')
const note = connectNote({ preview: TimeLog.preview, render: (_, isNewNote) => { if (isNewNote) { view = 'log'; message = '' } draw() } })
document.querySelector('#log').addEventListener('click', () => { view = 'log'; draw() })
document.querySelector('#text').addEventListener('click', () => { view = 'text'; draw() })

const type = () => document.querySelector('#type').value
const description = () => document.querySelector('#what').value.trim()
const LOCKED = 'This note is locked. Unlock it to add entries.'
const STOP_ERRORS = {
  none: 'No entry is running.',
  old: 'The running entry started more than a day ago. Set the end time in the text view.',
  future: 'The running entry starts in the future. Check its time in the text view.',
  pause: 'The break is longer than the time that has passed. Check the line in the text view.',
  clock: 'The clock changed during this entry, so one line cannot hold it. Split it into two lines in the text view.',
}

document.querySelector('#start').addEventListener('click', () => {
  if (note.locked) message = LOCKED
  else if (TimeLog.parse(note.text).entries.some((entry) => entry.open)) message = 'An entry is already running. Stop it first.'
  else {
    note.save(TimeLog.start(note.text, new Date(), type(), description()))
    message = ''
  }
  draw()
})
document.querySelector('#stop').addEventListener('click', () => {
  const result = note.locked ? null : TimeLog.stop(note.text, new Date())
  if (!result) message = LOCKED
  else if (result.error) message = STOP_ERRORS[result.error]
  else {
    note.save(result.text)
    message = ''
  }
  draw()
})

const round = document.querySelector('#round')
round.addEventListener('change', () => {
  if (note.locked) message = LOCKED
  else note.save(TimeLog.setStep(note.text, Number(round.value)))
  draw()
})

function draw() {
  const size = String(TimeLog.step(note.text))
  if (![...round.options].some((option) => option.value === size)) round.add(new Option(`${size} min`, size))
  round.value = size
  main.replaceChildren()
  if (view === 'text') return main.append(rawEditor(note))
  const { entries, skipped } = TimeLog.parse(note.text)
  if (message) main.append(el('p', { class: 'warn' }, `▲ ${message}`))
  const running = entries.filter((entry) => entry.open)
  const open = running[running.length - 1] // the one that Stop closes
  const since = (entry) => `${new Date(entry.start).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })} ${entry.text}`
  if (open) main.append(el('p', {}, `● Running since ${since(open)}`))
  for (const other of running.slice(0, -1)) main.append(el('p', { class: 'warn' }, `▲ Also still open and not counted: ${since(other)}`))
  const totals = TimeLog.totals(entries)
  if (totals.length) {
    const table = el('table', {}, el('tr', {}, ...['Month', 'Work', 'Standby', 'Call-out'].map((head) => el('th', {}, head))),
      ...totals.map(([month, sum]) => el('tr', {}, ...[month, TimeLog.hours(sum.work), TimeLog.hours(sum.standby), TimeLog.hours(sum.callout)].map((cell) => el('td', {}, cell)))))
    const csv = () => ['month;work;standby;callout', ...totals.map(([month, sum]) => [month, TimeLog.hours(sum.work), TimeLog.hours(sum.standby), TimeLog.hours(sum.callout)].join(';'))].join('\n')
    const copy = el('button', { onclick: () => copyText(csv(), copy) }, 'Copy totals')
    main.append(table, el('div', { class: 'row' }, copy))
  } else if (!open) main.append(el('p', { class: 'muted' }, 'Press Start, or write lines such as "2027-01-05 08:00-16:30 pause 30 Website".'))
  const done = entries.filter((entry) => !entry.open).reverse().slice(0, 40)
  const label = { work: 'Work', standby: 'Standby', callout: 'Call-out' }
  const added = TimeLog.addedBreaks(entries)
  const shown = new Set()
  for (const entry of done) {
    if (added.has(entry.date) && !shown.has(entry.date)) {
      shown.add(entry.date)
      main.append(el('div', { class: 'row' }, el('span', { class: 'label' }, entry.date), el('strong', {}, `+ ${TimeLog.hours(TimeLog.BREAK_ADDED)}`),
        el('span', { class: 'value muted' }, 'Break added from 6 h')))
    }
    main.append(el('div', { class: 'row' }, el('span', { class: 'label' }, entry.date), el('strong', {}, TimeLog.hours(entry.minutes)),
      el('span', { class: 'value muted' }, [label[entry.type], entry.pause ? `break ${entry.pause} min` : '', entry.text].filter(Boolean).join(' · '))))
  }
  if (skipped.length) {
    main.append(el('details', {}, el('summary', { class: 'warn' }, `▲ ${skipped.length} lines not counted`), el('pre', {}, skipped.join('\n'))))
  }
}
