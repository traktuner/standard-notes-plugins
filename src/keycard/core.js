;(function (root) {
  // Every value is masked. The only exceptions: user name, plain web address, expiry date.
  const USER = /^(user|username|benutzer|benutzername)$/i
  const EXPIRY = /(ablauf|gültig bis|gueltig bis|expir|valid until)/i
  const NAME = /^(name|service|dienst|titel|title)$/i
  const looksSecret = (value) => /^\S{12,}$/.test(value) && /\d/.test(value) && /[A-Za-z]/.test(value) && !value.includes('@')
  const plainUrl = (value) => /^https?:\/\/[^\s?#@]+$/i.test(value) && !value.split('/').some((part, index) => index > 2 && looksSecret(part))

  // Returns { date } for a complete, existing date, { invalid: true } for one that does not exist, else null.
  function parseDate(value) {
    let y, mo, d, m
    if ((m = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) [y, mo, d] = [+m[1], +m[2], +m[3]]
    else if ((m = value.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})$/))) [y, mo, d] = [m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2], +m[1]]
    else if ((m = value.match(/^(\d{1,2})\/(\d{4}|\d{2})$/))) [y, mo, d] = [m[2].length === 2 ? 2000 + +m[2] : +m[2], +m[1], 0]
    else return null
    // "03/2027" means the last day of that month.
    const date = d === 0 ? new Date(y, mo, 0) : new Date(y, mo - 1, d)
    const exists = mo >= 1 && mo <= 12 && (d === 0 || date.getDate() === d)
    return exists ? { date } : { invalid: true }
  }

  function daysLeft(date, today) {
    const day = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())
    return Math.round((day(date) - day(today)) / 86400000)
  }

  function parseLine(line, today) {
    const clean = line.trim().replace(/^[-*]\s+/, '').replace(/\*\*/g, '')
    const bare = { label: '', value: clean, secret: !plainUrl(clean) }
    // A web address, or one token that ends in "=" (Base64), is a value and not "label: value".
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(clean) || /^[^\s:=]+={1,2}$/.test(clean) && looksSecret(clean)) return bare
    const spoken = clean.match(/^(ablauf|gültig bis|gueltig bis|expires|valid until)\s+(\S+)$/i)
    const match = spoken || clean.match(/^([^:=]+?)\s*[:=]\s*(.*)$/)
    if (!match || looksSecret(match[1])) return bare
    const [, label, value] = match
    const field = { label, value, secret: value !== '' }
    if (value === '') return field
    if (EXPIRY.test(label)) {
      const parsed = parseDate(value)
      if (parsed && parsed.date) return { ...field, secret: false, daysLeft: daysLeft(parsed.date, today) }
      return { ...field, secret: !parsed, badDate: true }
    }
    if (USER.test(label)) field.secret = looksSecret(value)
    else if (NAME.test(label)) field.secret = looksSecret(value)
    else if (plainUrl(value)) field.secret = false
    return field
  }

  function parse(text, today = new Date()) {
    return text
      .split(/\n\s*(?:---\s*)?\n|^\s*---\s*$/m)
      .map((block) => block.split('\n').filter((line) => line.trim() && line.trim() !== '---'))
      .filter((lines) => lines.length)
      .map((lines) => {
        const fields = lines.map((line) => parseLine(line, today))
        const name = fields.find((field) => NAME.test(field.label) && !field.secret)
        return { name: name ? name.value : '', fields: fields.filter((field) => field !== name) }
      })
  }

  // The list preview contains only entry names that do not look like a secret.
  function preview(text) {
    const entries = parse(text)
    const names = entries.map((entry) => entry.name).filter(Boolean)
    return `Key card · ${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}${names.length ? ': ' + names.join(', ') : ''}`
  }

  const api = { parse, preview }
  if (typeof module !== 'undefined') module.exports = api
  else root.KeyCard = api
})(this)
