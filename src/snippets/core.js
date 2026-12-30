;(function (root) {
  const HOLE = /\{\{\s*([\p{L}\p{N}_ -]+?)\s*(?:\|([^{}]*))?\}\}/gu

  // Fenced code blocks are templates; without fences, "---" separates them. "# ..." names the next one.
  function parse(text) {
    const snippets = []
    const push = (title, body) => {
      if (body.trim()) snippets.push({ title: title || `Snippet ${snippets.length + 1}`, body: body.replace(/^\n+|\s+$/g, '') })
    }
    if (/^```/m.test(text)) {
      let title = ''
      let block = null
      for (const line of text.split('\n')) {
        if (/^```/.test(line)) {
          if (block === null) block = []
          else {
            push(title, block.join('\n'))
            block = null
            title = ''
          }
        } else if (block !== null) block.push(line)
        else if (/^#+\s/.test(line)) title = line.replace(/^#+\s*/, '')
      }
      if (block !== null) push(title, block.join('\n'))
      return snippets
    }
    for (const part of text.split(/^\s*---\s*$/m)) {
      const lines = part.replace(/^\n+/, '').split('\n')
      const heading = /^#\s/.test(lines[0] || '') ? lines.shift().slice(2).trim() : ''
      push(heading, lines.join('\n'))
    }
    return snippets
  }

  function holes(body) {
    const found = new Map()
    for (const [, name, fallback] of body.matchAll(HOLE)) {
      if (!found.has(name) || (!found.get(name) && fallback)) found.set(name, fallback || '')
    }
    return [...found].map(([name, fallback]) => ({ name, fallback }))
  }

  function fill(body, values) {
    const defaults = Object.fromEntries(holes(body).map((hole) => [hole.name, hole.fallback]))
    return body.replace(HOLE, (whole, name) => values[name] || defaults[name] || whole)
  }

  const preview = (text) => `Snippets: ${parse(text).map((snippet) => snippet.title).join(', ')}`

  const api = { parse, holes, fill, preview }
  if (typeof module !== 'undefined') module.exports = api
  else root.Snippets = api
})(this)
