;(function (root) {
  // Every value is masked. The only exceptions: user name, plain web address, expiry date.
  const USER = /^(user|username|benutzer|benutzername)$/i
  const EXPIRY = /(^|\s)(expires|expiry|expiration|ablauf|ablaufdatum|gültig bis|gueltig bis|valid until)$/i
  const NAME = /^(name|service|dienst|titel|title)$/i
  const SECRET_WORD = /pass|pw|pin|token|secret|key|code|kennwort|puk|cvv|tan|seed/i
  // Labels that may be shown even without a value.
  const KNOWN = /^(name|service|dienst|titel|title|user|username|benutzer|benutzername|password|passwort|kennwort|pass|pw|pin|puk|cvv|cvc|tan|otp|token|key|api key|secret|seed|url|website|login|notes?|notiz|expires|expiry|ablauf|ablaufdatum|gültig bis|valid until)$/i
  const looksSecret = (value) => /^\S{12,}$/.test(value) && /\d/.test(value) && /[A-Za-z]/.test(value) && !value.includes('@')
  const plainUrl = (value) =>
    /^https?:\/\/[^\s?#@=]+$/i.test(value) && !SECRET_WORD.test(value) && !value.split('/').some((part, index) => index > 2 && looksSecret(part))
  // An entry name goes into the note list, so anything that could be a secret is masked instead.
  const safeName = (value) =>
    value.length <= 40 && !/[:=\/,;@|]/.test(value) && !SECRET_WORD.test(value) &&
    !value.split(/\s+/).some((word) => looksSecret(word) || (word.length >= 6 && /\d/.test(word) && /\p{L}/u.test(word)))
  const safeUser = (value) => /^[^\s:\/,;=|]+$/.test(value) && !looksSecret(value)
  // A label is shown in clear text, so one that could be part of a password is treated as part of the value.
  const safeLabel = (label, value) => !looksSecret(label) && !/\d{2}|\d\p{L}/u.test(label) && (value !== '' || KNOWN.test(label))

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
    let clean = line.trim().replace(/^[-*]\s+/, '')
    const bold = clean.match(/^\*\*([^*]+)\*\*(.*)$/)
    if (bold) clean = bold[1] + bold[2]
    const bare = { label: '', value: clean, secret: !plainUrl(clean) }
    // A web address, or one token that ends in "=" (Base64), is a value and not "label: value".
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(clean) || /^[A-Za-z0-9+\/_-]{6,}={1,2}$/.test(clean)) return bare
    const spoken = clean.match(/^(ablauf|gültig bis|gueltig bis|expires|valid until) +(\S+)$/i)
    const cut = clean.search(/[:=]/)
    if (!spoken && cut < 1) return bare
    const label = spoken ? spoken[1] : clean.slice(0, cut).trim()
    let value = spoken ? spoken[2] : clean.slice(cut + 1).trim()
    if (bold && value.startsWith('**')) value = value.slice(2).trim()
    if (!safeLabel(label, value)) return bare
    const field = { label, value, secret: value !== '' }
    if (value === '') return field
    if (EXPIRY.test(label) && !SECRET_WORD.test(label)) {
      const parsed = parseDate(value)
      if (parsed && parsed.date) return { ...field, secret: false, daysLeft: daysLeft(parsed.date, today) }
      return { ...field, secret: !parsed, badDate: true }
    }
    if (USER.test(label)) field.secret = !safeUser(value)
    else if (NAME.test(label)) field.secret = !safeName(value)
    else if (plainUrl(value)) field.secret = false
    return field
  }

  function parse(text, today = new Date()) {
    const blocks = [[]]
    for (const line of text.split('\n')) {
      const trimmed = line.trim()
      if (trimmed === '' || trimmed === '---') blocks.push([])
      else blocks[blocks.length - 1].push(trimmed)
    }
    return blocks
      .filter((lines) => lines.length)
      .map((lines) => {
        const fields = lines.map((line) => parseLine(line, today))
        const name = fields.find((field) => NAME.test(field.label) && !field.secret)
        // Only the first name of an entry is shown; further ones are masked like any value.
        const rest = fields.filter((field) => field !== name)
        for (const field of rest) if (NAME.test(field.label) && field.value) field.secret = true
        return { name: name ? name.value : '', fields: rest }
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
