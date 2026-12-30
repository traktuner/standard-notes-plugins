;(function (root) {
  const SECRET = /(secret|passw|kennwort|^pw$|token|key|schlüssel|\bpin\b|puk|seed|phrase|cvc|code)/i
  const EXPIRY = /(ablauf|gültig bis|gueltig bis|expir|valid until)/i
  const NAME = /^(name|service|dienst|titel|title)$/i
  const looksSecret = (value) => /^\S{12,}$/.test(value) && /\d/.test(value) && /[A-Za-z]/.test(value) && !/^https?:\/\/[^@]*$/.test(value)

  function parseDate(value) {
    let m = value.match(/(\d{4})-(\d{2})-(\d{2})/)
    if (m) return new Date(+m[1], m[2] - 1, +m[3])
    m = value.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/)
    return m ? new Date(+m[3], m[2] - 1, +m[1]) : null
  }

  function daysLeft(date, today) {
    const day = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())
    return Math.round((day(date) - day(today)) / 86400000)
  }

  function parseLine(line, today) {
    const match = line.match(/^\s*([^:=]{1,40}?)\s*[:=](?:\s+(.*?))?\s*$/)
    if (!match) return { label: '', value: line.trim(), secret: looksSecret(line.trim()) }
    const [, label, value = ''] = match
    const field = { label, value, secret: value !== '' && (SECRET.test(label) || looksSecret(value)) }
    if (EXPIRY.test(label)) {
      const date = parseDate(value)
      if (date) Object.assign(field, { secret: false, daysLeft: daysLeft(date, today) })
    }
    return field
  }

  function parse(text, today = new Date()) {
    return text
      .split(/\n\s*(?:---\s*)?\n|^\s*---\s*$/m)
      .map((block) => block.split('\n').filter((line) => line.trim() && line.trim() !== '---'))
      .filter((lines) => lines.length)
      .map((lines) => {
        const fields = lines.map((line) => parseLine(line, today))
        const name = fields.find((field) => NAME.test(field.label))
        return { name: name ? name.value : '', fields: fields.filter((field) => field !== name) }
      })
  }

  // The list preview must never contain a value that could be a secret.
  function preview(text) {
    const entries = parse(text)
    const names = entries.map((entry) => entry.name).filter(Boolean)
    return `Key card · ${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}${names.length ? ': ' + names.join(', ') : ''}`
  }

  const api = { parse, preview }
  if (typeof module !== 'undefined') module.exports = api
  else root.KeyCard = api
})(this)
