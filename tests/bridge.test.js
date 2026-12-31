const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

// Runs bridge.js with a stand-in for the Standard Notes relay.
function open(options = {}) {
  const saves = []
  const renders = []
  const host = { saves, renders }
  const context = {
    window: {},
    document: { activeElement: null, querySelector: () => null },
    ComponentRelay: class {
      constructor(config) { host.options = config.options }
      streamContextItem(callback) { host.send = callback }
      saveItemWithPresave(item, presave) { presave(); saves.push({ ...item.content }) }
    },
  }
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/shared/bridge.js'), 'utf8'), context)
  host.note = context.connectNote({ preview: (text) => `safe ${text.length}`, render: (api) => renders.push([api.text, api.locked]), ...options })
  host.item = (content, extra = {}) => ({ uuid: 'a', content: { text: 'x', preview_plain: 'x', ...content }, ...extra })
  return host
}

test('saves are not delayed', () => {
  assert.strictEqual(open().options.coallesedSaving, false)
})

test('opening writes nothing unless the preview must be replaced', () => {
  const plain = open()
  plain.send(plain.item({}))
  assert.strictEqual(plain.saves.length, 0)
  const guarded = open({ protectPreview: true })
  guarded.send(guarded.item({ text: 'secret', preview_plain: 'secret' }))
  assert.deepStrictEqual(guarded.saves.map((s) => [s.text, s.preview_plain]), [['secret', 'safe 6']])
})

test('a locked note is not written, is reported, and redraws when the lock changes', () => {
  const host = open({ protectPreview: true })
  const locked = { appData: { 'org.standardnotes.sn': { locked: true } } }
  host.send(host.item(locked))
  assert.strictEqual(host.saves.length, 0)
  assert.strictEqual(host.note.stalePreview, true)
  host.note.save('changed')
  assert.strictEqual(host.saves.length, 0)
  host.send(host.item({}, { isMetadataUpdate: true }))
  assert.deepStrictEqual(host.renders.map((r) => r[1]), [true, false])
})

test('a synced change is shown and the next save builds on it', () => {
  const host = open()
  host.send(host.item({ text: 'one' }))
  host.note.save('one two')
  host.send(host.item({ text: 'from the phone', title: 'new title' }))
  host.note.save('from the phone!')
  assert.strictEqual(host.saves.at(-1).title, 'new title')
  assert.strictEqual(host.renders.at(-1)[0], 'from the phone')
})

test('a history revision is not written and is reported', () => {
  const host = open({ protectPreview: true })
  host.send(host.item({ text: 'secret', preview_plain: 'secret' }, { updated_at: new Date(0).toISOString() }))
  assert.strictEqual(host.saves.length, 0)
  assert.strictEqual(host.note.stalePreview, true)
})

test('a late echo of own typing does not replace newer text', () => {
  const host = open()
  host.send(host.item({ text: '' }))
  host.note.save('a')
  host.note.save('ab')
  host.send(host.item({ text: 'a', title: 't' }))
  assert.strictEqual(host.note.text, 'ab')
})
