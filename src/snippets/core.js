;(function (root) {
  const HOLE = /\{\{([^{}|\n]{1,80})(?:\|([^{}\n]*))?\}\}/g
  const NAME = /^[\p{L}\p{N}_ -]+$/u

  // Fenced code blocks are templates. Text outside them is split at "---". "# ..." names the next snippet.
  function parse(text) {
    const snippets = []
    const push = (title, body) => {
      if (body.trim()) snippets.push({ title: title || `Snippet ${snippets.length + 1}`, body: body.replace(/^\n+|\s+$/g, '') })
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
      const mark = line.match(/^(`{3,})(.*)$/)
      if (block !== null) {
        if (mark && mark[1].length >= fence.length && !mark[2].trim()) {
          push(title, block.join('\n'))
          block = null
          title = ''
        } else block.push(line)
      } else if (mark) {
        flush()
        fence = mark[1]
        block = []
      } else if (/^\s*---\s*$/.test(line)) flush()
      else if (/^#+\s/.test(line) && !loose.some((entry) => entry.trim())) {
        title = line.replace(/^#+\s*/, '').trim()
        loose = []
      } else loose.push(line)
    }
    if (block !== null) push(title, block.join('\n'))
    else flush()
    return snippets
  }

  function holes(body) {
    const found = new Map()
    for (const [, raw, fallback] of body.matchAll(HOLE)) {
      const name = raw.trim()
      if (!NAME.test(name)) continue
      if (!found.has(name) || (found.get(name) === undefined && fallback !== undefined)) found.set(name, fallback)
    }
    return [...found].map(([name, fallback]) => ({ name, fallback: fallback ?? '', optional: fallback !== undefined }))
  }

  // A gap with a default ("{{x|}}" too) may be left or made empty. A gap without one stays visible until filled.
  function fill(body, values) {
    const gaps = new Map(holes(body).map((hole) => [hole.name, hole]))
    return body.replace(HOLE, (whole, raw) => {
      const hole = gaps.get(raw.trim())
      if (!hole) return whole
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
