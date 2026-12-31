const test = require('node:test')
const assert = require('node:assert')
const KeyCard = require('../src/keycard/core.js')
const Snippets = require('../src/snippets/core.js')
const TimeLog = require('../src/timelog/core.js')

const today = new Date(2027, 0, 10)
const fields = (text) => KeyCard.parse(text, today).flatMap((entry) => entry.fields)

test('key card masks every value except user, plain address and date', () => {
  for (const line of ['API_KEY=fakevalue', 'DB_PASSWORD=letmein', 'PIN:1234', 'Pass: abc123', 'pwd: x1', 'CVV: 123',
    'WLAN PW: hallo', 'TAN: 1', '**Password:** x', 'a very long label that goes on and on for ever: x',
    'https://example.org/?token=abc', 'Link: https://me:pw@example.org', 'YWJjZGVmZ2hpamsxMjM=',
    'Token (expires): sk-2027-01-20-abcdef', 'hunter2', 'Notes: anything at all']) {
    const [field] = fields(line)
    assert.strictEqual(field.secret, true, line)
    assert.ok(!field.label.includes('YWJj'), line)
  }
  for (const line of ['User: me', 'Benutzer: me@example.org', 'URL: https://example.org/a', 'https://example.org', 'Expires: 2027-03-01']) {
    assert.strictEqual(fields(line)[0].secret, false, line)
  }
})

test('key card preview never takes a token from the name', () => {
  assert.strictEqual(KeyCard.preview('Name: ghp_abcdefgh12345678\nPIN:1'), 'Key card · 1 entry')
})

test('key card expiry dates', () => {
  assert.strictEqual(fields('Expires: 2027-02-30')[0].badDate, true)
  assert.strictEqual(fields('Expires: 2027-02-30')[0].daysLeft, undefined)
  assert.strictEqual(fields('gültig bis 20.01.2027')[0].daysLeft, 10)
  assert.strictEqual(fields('Ablauf: 20.1.27')[0].daysLeft, 10)
  assert.strictEqual(fields('Valid until: 01/2027')[0].daysLeft, 21)
  assert.strictEqual(fields('Expires: soon')[0].badDate, true)
})

test('snippets keep text outside fences, nested fences, empty defaults and odd names', () => {
  const list = Snippets.parse('# One\nls {{dir}}\n```\nb\n```\n````\n```\ninner\n```\n````\ntail')
  assert.deepStrictEqual(list.map((s) => s.body), ['ls {{dir}}', 'b', '```\ninner\n```', 'tail'])
  assert.strictEqual(list[0].title, 'One')
  assert.strictEqual(Snippets.fill('a{{x|}}b', {}), 'ab')
  assert.strictEqual(Snippets.fill('{{x|def}}', { x: '' }), '')
  assert.strictEqual(Snippets.fill('{{x}} {{x}}', { x: "$& $1 '" }), "$& $1 ' $& $1 '")
  assert.strictEqual(Snippets.fill('{{constructor}}', {}), '{{constructor}}')
  assert.strictEqual(Snippets.parse('a\n---\n# Two\nb').length, 2)
})

test('snippets do not freeze on many spaces', () => {
  const started = Date.now()
  Snippets.holes('{{' + ' '.repeat(20000))
  assert.ok(Date.now() - started < 500)
})

const minutes = (line) => {
  const [entry] = TimeLog.parse(`2027-01-05 ${line}`).entries
  return entry ? entry.minutes : null
}

test('time log break notations', () => {
  for (const line of ['08:00-16:30 pause 30', '08:00-16:30 pause 30min', '08:00-16:30 Pause: 30', '08:00-16:30 pause 0:30', '8,5 h pause 30', '08:00-16:30 Web break 0.5h']) {
    assert.strictEqual(minutes(line), 480, line)
  }
  assert.strictEqual(minutes('08:00-16:30 pause 1h'), 450)
  assert.strictEqual(minutes('2h 30m'), 150)
  assert.strictEqual(minutes('08:00-16:30 pause'), 510)
})

test('time log lists doubtful lines and does not count them', () => {
  for (const line of ['08:00-08:00', '08:00-16.30', '08:00-16:30 30 min pause', '08:00-16:30 pause 30 pause 15', '08:00-16:30 pause 1:5']) {
    assert.strictEqual(minutes(line), null, line)
  }
})

test('time log entry types', () => {
  const type = (text) => TimeLog.parse(`2027-01-05 1 h ${text}`).entries[0].type
  assert.strictEqual(type('Rufbereitschaft'), 'standby')
  assert.strictEqual(type('Bereitschaftsdienst'), 'standby')
  assert.strictEqual(type('stand-by'), 'standby')
  assert.strictEqual(type('Einsatz in Bereitschaft'), 'callout')
  assert.strictEqual(type('Einsatzplanung'), 'work')
})

test('start keeps a description from being read as time or type', () => {
  const at = new Date(2027, 0, 5, 10, 0)
  for (const description of ['16:30 Meeting', 'Bereitschaft planen']) {
    const [entry] = TimeLog.parse(TimeLog.start('', at, 'work', description)).entries
    assert.deepStrictEqual([entry.open, entry.type, entry.text], [true, 'work', description])
  }
  assert.strictEqual(TimeLog.parse(TimeLog.start('', at, 'callout', 'Bereitschaft')).entries[0].type, 'callout')
})

test('stop says why it cannot close an entry, also across clock changes', () => {
  assert.deepStrictEqual(TimeLog.stop('2027-01-05 10:00- pause', new Date(2027, 0, 5, 10, 0, 40)), { text: '2027-01-05 10:00-10:01 pause' })
  assert.deepStrictEqual(TimeLog.stop('2027-01-05 10:00- pause', new Date(2027, 0, 5, 10, 1)), { text: '2027-01-05 10:00-10:01 pause' })
  assert.deepStrictEqual(TimeLog.stop('2027-01-05 10:00- pause 30', new Date(2027, 0, 5, 10, 5)), { error: 'pause' })
  assert.deepStrictEqual(TimeLog.stop('2027-03-27 03:00- x', new Date(2027, 2, 28, 3, 30)), { error: 'clock' })
  assert.deepStrictEqual(TimeLog.stop('2027-10-31 01:00- x', new Date(Date.parse('2027-10-31T02:30:00+01:00'))), { error: 'clock' })
})
