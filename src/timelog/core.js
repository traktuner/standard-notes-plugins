;(function (root) {
  const LINE = /^\s*(?:(\d{4})-(\d{2})-(\d{2})|(\d{1,2})\.(\d{1,2})\.(\d{4}))\s+(.*)$/
  const RANGE = /^(\d{1,2}):(\d{2})\s*(?:[-–]|bis(?![\p{L}]))(?:\s*(\d{1,2}):(\d{2}))?(?=\s|$)/u
  const HOURS = /^(\d+(?:[.,]\d+)?)\s*(?:h|std\.?|stunden?|hours?)(?![\p{L}\p{N}])(?:\s*(\d{1,2})\s*(?:minuten?|minutes?|mins?|m)(?![\p{L}\p{N}]))?/iu
  // Accepted breaks: "pause 30", "Pause: 30 min", "pause 1 Std.", "pause 0,5 Stunden", "pause 0:30"
  const UNIT = '(h|std|stunden?|hours?|min|mins|minuten?|minutes?|m)\\.?'
  const PAUSE = new RegExp(`(?<![^\\s,;(])(?:pause|break) ?[:=]? ?(?:(\\d{1,2}):(\\d{2})|(\\d+(?:[.,]\\d+)?)(?: ?${UNIT}(?: (\\d{1,2})(?: ?(?:min|m))?(?=$|[,;]))?)?)(?![\\p{L}\\p{N}]|[:.,]\\d| ?[-–+] ?\\d)`, 'iu')
  // Another time or duration in the rest of a line means that the line is not understood.
  const MORE = /\d{1,2}:\d{2}|[-–] ?\d{1,2}[.:]\d{2}|\d ?(?:h|std|stunden?|hours?|min|minuten?|minutes?)(?![\p{L}\p{N}])|\d ?(?:[-–]|bis) ?\d{1,2}(?:[.:]\d{2})? ?uhr|^[+&-]|^\d+(?:[.,]\d+)?$/iu
  // A break written without the word "Pause".
  const HIDDEN_BREAK = /(?:mittag|minus|abzgl|abzüglich)[^"]*(?:\d|½)|½/iu
  const BREAK_WORD = /pause|break/i
  const AMOUNT = /\d|½|stunde|minute|viertel|halb/i
  const TYPE = /(?<callout>(?<![\p{L}])(?:\p{L}*(?:einsatz|einsätze)|call[- ]?out)(?![\p{L}]))|(?<standby>bereitschaft|stand[- ]?by)/iu
  // Text in quotes is a description only. Start uses it when a description could be read as something else.
  const QUOTED = /"[^"]*"/g
  const pad = (n) => String(n).padStart(2, '0')
  // Every started step counts, a quarter hour unless a line "# round 30" sets other minutes (1 = exact).
  // The note keeps the real times.
  const STEP = 15
  const ROUND = /^[ \t]*#[ \t]*round:?[ \t]*(\d{1,3})[ \t]*$/im
  const step = (text) => {
    const match = text.match(ROUND)
    return match && +match[1] > 0 ? +match[1] : STEP
  }
  function setStep(text, minutes) {
    const line = `# round ${minutes}`
    if (ROUND.test(text)) return text.replace(ROUND, line)
    if (minutes === step(text)) return text
    return text.trim() ? `${line}\n${text}` : line
  }

  function pauseMinutes(match) {
    if (!match) return 0
    if (match[1] !== undefined) return +match[1] * 60 + +match[2]
    const hourUnit = /^(h|std|stunde|hour)/i.test(match[4] || '')
    const amount = parseFloat(match[3].replace(',', '.'))
    return Math.round(hourUnit ? amount * 60 + Number(match[5] || 0) : amount)
  }

  function parseLine(line, size = STEP) {
    const match = line.replace(/\s+/g, ' ').match(LINE)
    if (!match) return null
    const [y, mo, d] = match[1] ? [+match[1], +match[2], +match[3]] : [+match[6], +match[5], +match[4]]
    const date = new Date(y, mo - 1, d)
    if (date.getMonth() !== mo - 1 || date.getDate() !== d) return null
    let rest = match[7].trim()
    const entry = { date: `${y}-${pad(mo)}-${pad(d)}`, month: `${y}-${pad(mo)}`, minutes: 0, open: false }
    const range = rest.match(RANGE)
    const hours = rest.match(HOURS)
    if (range) {
      const [all, h1, m1, h2, m2] = range
      if (+h1 > 23 || +m1 > 59 || +h2 > 24 || +m2 > 59 || (+h2 === 24 && +m2 > 0)) return null
      const start = new Date(y, mo - 1, d, +h1, +m1)
      entry.start = start.getTime()
      if (h2 === undefined) entry.open = true
      else {
        if (+h1 === +h2 && +m1 === +m2) return null
        let end = new Date(y, mo - 1, d, +h2, +m2)
        if (end <= start) end = new Date(y, mo - 1, d + 1, +h2, +m2)
        entry.minutes = Math.round((end - start) / 60000)
      }
      rest = rest.slice(all.length).trim()
    } else if (hours) {
      entry.minutes = Math.round(parseFloat(hours[1].replace(',', '.')) * 60) + Number(hours[2] || 0)
      rest = rest.slice(hours[0].length).trim()
    } else return null
    // Quoted text is taken out before the rest of the line is judged.
    const quoted = rest.match(QUOTED) || []
    let plain = rest.replace(QUOTED, '""')
    const pause = plain.match(PAUSE)
    // Without a unit the number means minutes, so "pause 1" or "pause 0,5" is not clear enough.
    if (pause && pause[3] !== undefined && !pause[4] && !(/^\d+$/.test(pause[3]) && +pause[3] >= 5)) return null
    if (pause) plain = plain.replace(PAUSE, '').trim()
    if (HIDDEN_BREAK.test(plain.replace(QUOTED, ''))) return null
    if (MORE.test(plain) || (BREAK_WORD.test(plain) && AMOUNT.test(plain.replace(QUOTED, '')))) return null
    entry.pause = pauseMinutes(pause)
    if (!entry.open) {
      entry.minutes -= entry.pause
      if (entry.minutes < 0) return null
    }
    entry.exact = entry.minutes
    entry.minutes = Math.ceil(entry.minutes / size) * size
    const type = plain.match(TYPE)
    entry.type = !type ? 'work' : type.groups.callout ? 'callout' : 'standby'
    let index = 0
    entry.text = plain.replace(QUOTED, () => quoted[index++].slice(1, -1)).replace(/\s+/g, ' ').trim()
    return entry
  }

  function parse(text) {
    const entries = []
    const skipped = []
    for (const line of text.split('\n')) {
      if (!line.trim() || /^\s*#/.test(line)) continue
      const entry = parseLine(line, step(text))
      if (entry) entries.push(entry)
      else skipped.push(line.trim())
    }
    return { entries, skipped }
  }

  // A day with 6 h or more of work (standby does not count) gets 30 minutes added. The note has no line for it.
  const BREAK_FROM = 360
  const BREAK_ADDED = 30

  // date -> the type whose total gets the added break
  function addedBreaks(entries) {
    const days = new Map()
    for (const entry of entries) {
      if (entry.open || entry.type === 'standby') continue
      const day = days.get(entry.date) || { minutes: 0, type: 'callout' }
      day.minutes += entry.minutes
      if (entry.type === 'work') day.type = 'work'
      days.set(entry.date, day)
    }
    return new Map([...days].filter(([, day]) => day.minutes >= BREAK_FROM).map(([date, day]) => [date, day.type]))
  }

  function totals(entries) {
    const months = new Map()
    for (const entry of entries) {
      if (entry.open) continue
      const sum = months.get(entry.month) || { work: 0, standby: 0, callout: 0 }
      sum[entry.type] += entry.minutes
      months.set(entry.month, sum)
    }
    for (const [date, type] of addedBreaks(entries)) months.get(date.slice(0, 7))[type] += BREAK_ADDED
    return [...months].sort((a, b) => b[0].localeCompare(a[0]))
  }

  const stamp = (now) => [`${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`, `${pad(now.getHours())}:${pad(now.getMinutes())}`]

  function start(text, now, type, description) {
    const [date, time] = stamp(now)
    const word = { work: '', standby: 'Bereitschaft ', callout: 'Einsatz ' }[type]
    const clean = description.replace(/"/g, "'")
    const unclear = BREAK_WORD.test(clean) || MORE.test(clean) || HIDDEN_BREAK.test(clean) || TYPE.test(clean)
    const line = `${date} ${time}- ${word}${unclear ? `"${clean}"` : clean}`.trimEnd()
    return text.trim() ? `${text.replace(/\s*$/, '')}\n${line}` : line
  }

  // Closes the last open line. Returns { text }, or { error } with the reason why nothing was changed.
  function stop(text, now) {
    const lines = text.split('\n')
    for (let index = lines.length - 1; index >= 0; index--) {
      const entry = parseLine(lines[index])
      if (!entry || !entry.open) continue
      let elapsed = Math.floor(now.getTime() / 60000) - entry.start / 60000
      if (elapsed < 0) return { error: 'future' }
      // Stopped within the first minute: still one quarter hour. The line needs an end after its start.
      const end = elapsed === 0 ? new Date(entry.start + 60000) : now
      elapsed = Math.max(elapsed, 1)
      if (elapsed >= 1440) return { error: 'old' }
      if (elapsed <= entry.pause) return { error: 'pause' }
      lines[index] = lines[index].replace(/(\d{1,2}:\d{2})\s*[-–]/, `$1-${stamp(end)[1]}`)
      // A clock change can make the two times say something else than the time that really passed.
      const closed = parseLine(lines[index])
      if (!closed || closed.exact !== elapsed - entry.pause) return { error: 'clock' }
      return { text: lines.join('\n') }
    }
    return { error: 'none' }
  }

  const hours = (minutes) => `${String(+(minutes / 60).toFixed(2)).replace('.', ',')} h`

  function preview(text) {
    const [latest] = totals(parse(text).entries)
    if (!latest) return 'Time log'
    const [month, sum] = latest
    return `Time log · ${month}: work ${hours(sum.work)}, standby ${hours(sum.standby)}, call-out ${hours(sum.callout)}`
  }

  const api = { parse, totals, addedBreaks, BREAK_ADDED, start, stop, hours, preview, step, setStep }
  if (typeof module !== 'undefined') module.exports = api
  else root.TimeLog = api
})(this)
