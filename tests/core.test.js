const test = require('node:test')
const assert = require('node:assert')
const KeyCard = require('../src/keycard/core.js')
const Snippets = require('../src/snippets/core.js')
const TimeLog = require('../src/timelog/core.js')

const note = 'Name: GitHub\nUser: me\nToken: ghp_abc123def456ghi789\nExpires: 2027-01-20\n\nName: Router\nPassword: hunter2\n\nsk-live-9f8e7d6c5b4a3210'

test('key card masks secrets and reports expiry', () => {
  const [github, router, loose] = KeyCard.parse(note, new Date(2027, 0, 10))
  assert.deepStrictEqual(github.fields.map((f) => [f.label, f.secret]), [['User', false], ['Token', true], ['Expires', false]])
  assert.strictEqual(github.fields[2].daysLeft, 10)
  assert.strictEqual(router.fields[0].secret, true)
  assert.strictEqual(loose.fields[0].secret, true)
})

test('key card preview never contains a value', () => {
  const preview = KeyCard.preview(note)
  assert.strictEqual(preview, 'Key card · 3 entries: GitHub, Router')
  for (const secret of ['ghp_', 'hunter2', 'sk-live']) assert.ok(!preview.includes(secret))
})

test('snippets fill gaps, keep defaults and leave docker formats alone', () => {
  const [ssh, fmt] = Snippets.parse('# Logs\n```\nssh {{user}}@{{server}} tail {{lines|100}}\n```\n# Fmt\n```\ndocker ps --format {{.Names}}\n```')
  assert.strictEqual(ssh.title, 'Logs')
  assert.deepStrictEqual(Snippets.holes(ssh.body).map((h) => h.name), ['user', 'server', 'lines'])
  assert.strictEqual(Snippets.fill(ssh.body, { user: 'admin' }), 'ssh admin@{{server}} tail 100')
  assert.deepStrictEqual(Snippets.holes(fmt.body), [])
})

test('time log sums ranges, hours, types, midnight and skips unknown lines', () => {
  const { entries, skipped } = TimeLog.parse('2027-01-05 08:00-16:30 pause 30 Web\n14.02.2027 0,5 Stunden Server\n2027-01-06 22:00-02:00 Einsatz\n2027-01-07 17:00-07:00 Bereitschaft\nDO 15.01. 2,7 old\n2027-02-30 1 h bad date')
  assert.deepStrictEqual(TimeLog.totals(entries), [
    ['2027-02', { work: 30, standby: 0, callout: 0 }],
    ['2027-01', { work: 510, standby: 840, callout: 240 }],
  ])
  assert.strictEqual(skipped.length, 2)
})

test('time log counts real time across a clock change', () => {
  const [entry] = TimeLog.parse('2027-03-27 22:00-06:00 Einsatz').entries
  assert.strictEqual(entry.minutes, 7 * 60)
})

test('start and stop only touch the running line', () => {
  const started = TimeLog.start('2027-01-04 2 h x', new Date(2027, 0, 5, 8, 0), 'work', 'Web')
  assert.strictEqual(started, '2027-01-04 2 h x\n2027-01-05 08:00- Web')
  assert.deepStrictEqual(TimeLog.stop(started, new Date(2027, 0, 5, 9, 15)), { text: '2027-01-04 2 h x\n2027-01-05 08:00-09:15 Web' })
  assert.deepStrictEqual(TimeLog.stop(started, new Date(2027, 0, 6, 9, 0)), { error: 'old' })
  assert.deepStrictEqual(TimeLog.stop('2027-01-04 2 h x', new Date()), { error: 'none' })
})

test('key card keeps the label of an empty field', () => {
  const [entry] = KeyCard.parse('Name: \nUser: \nSecret: \nhttps://example.org/a', new Date())
  assert.deepStrictEqual(entry.fields.map((f) => [f.label, f.value, f.secret]),
    [['User', '', false], ['Secret', '', false], ['', 'https://example.org/a', false]])
})
