;(function (root) {
  const HOLE = /\{\{([^{}|\n]{1,80})(?:\|([^{}\n]*))?\}\}/g
  const NAME = /^[\p{L}\p{N}_ -]+$/u

  // Fenced code blocks are templates. Text outside them is split at "---". "# ..." names the next snippet.
  function parse(text) {
    const snippets = []
    const push = (title, body) => {
      if (body.trim()) snippets.push({ title: title || `Snippet ${snippets.length + 1}`, body: body.replace(/^\n+/, '').trimEnd() })
    }
    let title = ''
    let loose = []
    let block = null
    let fence = ''
    const flush = () => {
      if (!loose.some((line) => line.trim())) {
        loose = []
        return
      }
      const lines = loose.join('\n').replace(/^\n+/, '').split('\n')
      const heading = /^#\s/.test(lines[0]) ? lines.shift().slice(2).trim() : ''
      const body = lines.join('\n')
      if (body.trim()) {
        push(heading || title, body)
        title = ''
      } else if (heading) title = heading
      loose = []
    }
    for (const line of text.split('\n')) {
      const mark = line.match(/^(`{3,})([^`]*)$/)
      const oneLine = block === null && line.match(/^```([^`]+)```\s*$/)
      if (oneLine) {
        flush()
        push(title, oneLine[1])
        title = ''
      } else if (block !== null) {
        if (mark && mark[1].length >= fence.length && !mark[2].trim()) {
          push(title, block.join('\n'))
          block = null
          title = ''
        } else block.push(line)
      } else if (mark) {
        flush()
        fence = mark[1]
        block = []
      } else if (line.trim() === '---') flush()
      else if (/^#+\s/.test(line) && !loose.some((entry) => entry.trim())) {
        title = line.replace(/^#+\s*/, '').trim()
        loose = []
      } else loose.push(line)
    }
    if (block !== null) push(title, block.join('\n'))
    else flush()
    return snippets
  }

  // "{{ x | filter }}" belongs to a template language, so a default needs "|" without a space before it.
  const isGap = (raw, fallback) => NAME.test(raw.trim()) && !(fallback !== undefined && /\s$/.test(raw))

  function holes(body) {
    const found = new Map()
    for (const [, raw, fallback] of body.matchAll(HOLE)) {
      const name = raw.trim()
      if (!isGap(raw, fallback)) continue
      if (!found.has(name) || (found.get(name) === undefined && fallback !== undefined)) found.set(name, fallback)
    }
    return [...found].map(([name, fallback]) => ({ name, fallback: fallback ?? '', optional: fallback !== undefined }))
  }

  // A gap with a default ("{{x|}}" too) may be left or made empty. A gap without one stays visible until filled.
  function fill(body, values) {
    const gaps = new Map(holes(body).map((hole) => [hole.name, hole]))
    return body.replace(HOLE, (whole, raw, fallback) => {
      const hole = gaps.get(raw.trim())
      if (!hole || !isGap(raw, fallback)) return whole
      const typed = Object.hasOwn(values, hole.name) ? values[hole.name] : undefined
      if (hole.optional) return typed ?? hole.fallback
      return typed || whole
    })
  }

  const preview = (text) => `Snippets: ${parse(text).map((snippet) => snippet.title).join(', ')}`

  const api = { parse, holes, fill, preview }
  if (typeof module !== 'undefined') module.exports = api
  else root.Snippets = api
})(this)
