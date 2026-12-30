;(function (root) {
  const LINE = /^\s*(?:(\d{4})-(\d{2})-(\d{2})|(\d{1,2})\.(\d{1,2})\.(\d{4}))\s+(.*)$/
  const RANGE = /^(\d{1,2}):(\d{2})\s*[-–]\s*(?:(\d{1,2}):(\d{2}))?/
  const HOURS = /^(\d+(?:[.,]\d+)?)\s*(?:h\b|std\b\.?|stunden?\b|hours?\b)/i
  const PAUSE = /\b(?:pause|break)\s+(\d+)\b/i
  const TYPES = { standby: /\b(bereitschaft|standby)\b/i, callout: /\b(einsatz|call-?out)\b/i }
  const pad = (n) => String(n).padStart(2, '0')

  function parseLine(line) {
    const match = line.match(LINE)
    if (!match) return null
    const [y, mo, d] = match[1] ? [+match[1], +match[2], +match[3]] : [+match[6], +match[5], +match[4]]
    const date = new Date(y, mo - 1, d)
    if (date.getMonth() !== mo - 1) return null
    let rest = match[7]
    const entry = { date: `${y}-${pad(mo)}-${pad(d)}`, month: `${y}-${pad(mo)}`, minutes: 0, open: false }
    const range = rest.match(RANGE)
    const hours = rest.match(HOURS)
    const pause = rest.match(PAUSE)
    if (range) {
      const [all, h1, m1, h2, m2] = range
      if (+h1 > 23 || +m1 > 59 || +h2 > 24 || +m2 > 59) return null
      const start = new Date(y, mo - 1, d, +h1, +m1)
      entry.start = start.getTime()
      if (h2 === undefined) entry.open = true
      else {
        let end = new Date(y, mo - 1, d, +h2, +m2)
        if (end <= start) end = new Date(y, mo - 1, d + 1, +h2, +m2)
        entry.minutes = Math.round((end - start) / 60000) - (pause ? +pause[1] : 0)
        if (entry.minutes < 0) return null
      }
      rest = rest.slice(all.length)
    } else if (hours) {
      entry.minutes = Math.round(parseFloat(hours[1].replace(',', '.')) * 60)
      rest = rest.slice(hours[0].length)
    } else return null
    rest = rest.replace(PAUSE, '')
    entry.type = TYPES.standby.test(rest) ? 'standby' : TYPES.callout.test(rest) ? 'callout' : 'work'
    entry.text = rest.replace(/\s+/g, ' ').trim()
    return entry
  }

  function parse(text) {
    const entries = []
    const skipped = []
    for (const line of text.split('\n')) {
      if (!line.trim() || /^\s*#/.test(line)) continue
      const entry = parseLine(line)
      if (entry) entries.push(entry)
      else skipped.push(line.trim())
    }
    return { entries, skipped }
  }

  function totals(entries) {
    const months = new Map()
    for (const entry of entries) {
      if (entry.open) continue
      const sum = months.get(entry.month) || { work: 0, standby: 0, callout: 0 }
      sum[entry.type] += entry.minutes
      months.set(entry.month, sum)
    }
    return [...months].sort((a, b) => b[0].localeCompare(a[0]))
  }

  const stamp = (now) => [`${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`, `${pad(now.getHours())}:${pad(now.getMinutes())}`]

  function start(text, now, type, description) {
    const [date, time] = stamp(now)
    const word = { work: '', standby: 'Bereitschaft ', callout: 'Einsatz ' }[type]
    const line = `${date} ${time}- ${word}${description}`.trimEnd()
    return text.trim() ? `${text.replace(/\s*$/, '')}\n${line}` : line
  }

  // Closes the last open line. Returns null when there is none, or when it is older than one day.
  function stop(text, now) {
    const lines = text.split('\n')
    for (let index = lines.length - 1; index >= 0; index--) {
      const entry = parseLine(lines[index])
      if (!entry || !entry.open) continue
      const elapsed = now.getTime() - entry.start
      if (elapsed < 60000 || elapsed >= 86400000) return null
      lines[index] = lines[index].replace(/(\d{1,2}:\d{2})\s*[-–]/, `$1-${stamp(now)[1]}`)
      return lines.join('\n')
    }
    return null
  }

  const hm = (minutes) => `${Math.floor(minutes / 60)}:${pad(minutes % 60)}`

  function preview(text) {
    const [latest] = totals(parse(text).entries)
    if (!latest) return 'Time log'
    const [month, sum] = latest
    return `Time log · ${month}: work ${hm(sum.work)}, standby ${hm(sum.standby)}, call-out ${hm(sum.callout)}`
  }

  const api = { parse, totals, start, stop, hm, preview }
  if (typeof module !== 'undefined') module.exports = api
  else root.TimeLog = api
})(this)
