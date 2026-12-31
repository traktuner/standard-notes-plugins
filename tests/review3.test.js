const test = require('node:test')
const assert = require('node:assert')
const KeyCard = require('../src/keycard/core.js')
const TimeLog = require('../src/timelog/core.js')

const field = (line) => KeyCard.parse(line, new Date(2027, 0, 10))[0].fields[0]

test('key card: labels with digits, expiry dates, product names and bold text', () => {
  for (const line of ['2FA: 123456', 'Office 365: abc', 'WLAN 5GHz: abc', 'Passwort 2024: abc']) assert.strictEqual(field(line).label, line.split(':')[0], line)
  for (const line of ['Token expires: 2027-01-20', 'API key expires: 2027-01-20', 'Passwort gültig bis: 20.1.2027']) assert.strictEqual(field(line).daysLeft, 10, line)
  for (const name of ['Keycloak', 'Standard Notes', 'VS Code', 'Proton Pass']) assert.strictEqual(KeyCard.preview(`Name: ${name}`), `Key card · 1 entry: ${name}`)
  for (const line of ['https://keycloak.example.org', 'https://standardnotes.com', 'User: me@example.org']) assert.strictEqual(field(line).secret, false, line)
  assert.deepStrictEqual([field('Ab$x:9kL').label, field('Ab$x:9kL').value], ['', 'Ab$x:9kL'])
  assert.strictEqual(field('User: P@ssw0rd12345').secret, true)
  assert.strictEqual(field('**Passwort:** **geheim**').value, '**geheim**')
  assert.strictEqual(field('Server:').secret, false)
})

const entry = (rest) => TimeLog.parse(`# round 1\n2027-01-05 ${rest}`).entries[0]

test('time log: unclear breaks are listed, normal descriptions are counted', () => {
  for (const rest of ['08:00-16:30 Pause 0,5', '08:00-16:30 Pause 1,5', '08:00-16:30 Pause 1', '08:00-12:00 und 13-17 Uhr', '08:00-12:00 und 13.00 bis 17.00 Uhr',
    '08:00-16:30 Mittag 30', '08:00-16:30 -30', '08:00-16:30 minus 30', '08:00-16:30 abzgl. 30', '08:00-16:30 Pause ½ Std', '8h 45']) {
    assert.strictEqual(entry(rest), undefined, rest)
  }
  assert.strictEqual(entry('08:00-16:30 Web Pause 1h 15').minutes, 435)
  assert.strictEqual(entry('08:00-10:00 3 Server gepatcht').minutes, 120)
  assert.strictEqual(entry('2 Stunden 30 Minuten').minutes, 150)
  assert.strictEqual(entry('08:00 bis 16:30').minutes, 510)
  assert.strictEqual(entry('1 h Noteinsatz').type, 'callout')
  assert.strictEqual(entry('1 h Bereitschaftseinsatz').type, 'callout')
  assert.strictEqual(entry('1 h Bereitschaftsdienst').type, 'standby')
})
