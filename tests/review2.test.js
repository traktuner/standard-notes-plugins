const test = require('node:test')
const assert = require('node:assert')
const KeyCard = require('../src/keycard/core.js')
const Snippets = require('../src/snippets/core.js')
const TimeLog = require('../src/timelog/core.js')

const fields = (text) => KeyCard.parse(text, new Date(2027, 0, 10)).flatMap((entry) => entry.fields)

test('key card: user lines, names, labels and addresses hide what could be a secret', () => {
  for (const line of ['User: admin Passwort: hunter2', 'User: admin, PW: geheim', 'User: admin / hunter2', 'User: admin:secret',
    'aHVudGVyMg==', 'Pa55:w0rd', 'PIN 1234: Haustür', 'hunter2:', 'https://example.org/pw=hunter2', 'Ablauf PIN: 12/34']) {
    const [field] = fields(line)
    assert.strictEqual(field.secret, true, line)
    assert.strictEqual(field.label.match(/aHV|Pa55|1234|hunter/), null, line)
  }
  for (const line of ['Name: ghp_abcdefgh12345678 prod', 'Name: Router PW: geheim123', 'Name: P@ssw0rd12345', 'Service: token abc']) {
    assert.strictEqual(KeyCard.preview(line), 'Key card · 1 entry', line)
  }
  assert.strictEqual(KeyCard.preview('Name: GitHub Actions\nName: hunter two'), 'Key card · 1 entry: GitHub Actions')
  assert.strictEqual(fields('Name: a\nName: hunter two')[0].secret, true)
  assert.strictEqual(fields('Password: ab**cd')[0].value, 'ab**cd')
  assert.deepStrictEqual(fields('**Password:** x').map((f) => [f.label, f.value]), [['Password', 'x']])
  assert.strictEqual(fields('PIN2: 1234')[0].label, 'PIN2')
})

const minutes = (rest) => {
  const [entry] = TimeLog.parse(`2027-01-05 ${rest}`).entries
  return entry ? entry.minutes : null
}

test('time log: every break form is counted correctly or the line is listed', () => {
  for (const form of ['pause 1 Std.', 'pause 1 Stunde', 'pause 1 h.', 'pause 1 hour']) assert.strictEqual(minutes(`08:00-16:30 ${form}`), 450, form)
  assert.strictEqual(minutes('08:00-16:30 pause 0,5 Stunden'), 480)
  for (const form of ['Mittagspause 30', 'Pausen 30', 'Pause von 30 min', 'Pause (30)', '30 Min. Pause', '30 Minuten Pause', '1 Stunde Pause', 'pause 1:00-1:30', 'pause 30+15']) {
    assert.strictEqual(minutes(`08:00-16:30 ${form}`), null, form)
  }
  for (const line of ['08:00-12:00 13:00-17:00 Web', '08:00-12:00 + 2h', '8h 2h Einsatz', '8h 45']) assert.strictEqual(minutes(line), null, line)
  assert.strictEqual(minutes('08:00-16:30 pause'), 510)
  assert.strictEqual(minutes('08:00-16:30 Version 2.15 Raum 3'), 510)
})

test('time log: Start always writes a line that Stop finds', () => {
  const at = new Date(2027, 0, 5, 10, 0)
  for (const description of ['Fix 2h break', '30 min pause', 'Break 2 builds', 'pause', 'say "hi" 9:00', 'Web']) {
    const line = TimeLog.start('', at, 'work', description)
    const result = TimeLog.stop(line, new Date(2027, 0, 5, 11, 0))
    assert.ok(result.text, `${description}: ${JSON.stringify(result)}`)
    assert.deepStrictEqual(TimeLog.parse(result.text).entries.map((e) => [e.minutes, e.type]), [[60, 'work']], description)
  }
  assert.strictEqual(TimeLog.parse('2027-01-05 1 h call out').entries[0].type, 'callout')
  assert.strictEqual(TimeLog.parse('2027-01-05 1 h stand by').entries[0].type, 'standby')
})

test('snippets: one-line fences stay and template filters are untouched', () => {
  assert.deepStrictEqual(Snippets.parse('```ls -la```\nnext').map((s) => s.body), ['ls -la', 'next'])
  assert.strictEqual(Snippets.fill('{{ x | default(1) }}', {}), '{{ x | default(1) }}')
  assert.strictEqual(Snippets.fill('{{lines|100}}', {}), '100')
})

test('many spaces do not freeze any editor', () => {
  const text = 'a' + ' '.repeat(50000) + 'b'
  const started = Date.now()
  KeyCard.preview(text)
  Snippets.parse(text)
  TimeLog.parse(`2027-01-05 1 h ${text}`)
  assert.ok(Date.now() - started < 500, `${Date.now() - started} ms`)
})
