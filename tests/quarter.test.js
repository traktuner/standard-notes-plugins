const test = require('node:test')
const assert = require('node:assert')
const TimeLog = require('../src/timelog/core.js')

const counted = (rest) => TimeLog.parse(`2027-01-05 ${rest}`).entries[0].minutes

test('every entry counts in started quarter hours', () => {
  assert.strictEqual(counted('10:00-10:01'), 15)
  assert.strictEqual(counted('10:00-10:15'), 15)
  assert.strictEqual(counted('10:00-10:16'), 30)
  assert.strictEqual(counted('1,1 h'), 75)
  assert.strictEqual(counted('08:00-16:31 pause 30'), 495)
  assert.strictEqual(TimeLog.hours(495), '8,25 h')
  assert.strictEqual(TimeLog.preview('2027-01-05 10:00-10:01'), 'Time log · 2027-01: work 0,25 h, standby 0 h, call-out 0 h')
})

test('stop right after start books one quarter', () => {
  const at = new Date(2027, 0, 5, 23, 59, 10)
  const { text } = TimeLog.stop(TimeLog.start('', at, 'work', 'x'), new Date(2027, 0, 5, 23, 59, 40))
  assert.strictEqual(text, '2027-01-05 23:59-00:00 x')
  assert.strictEqual(TimeLog.parse(text).entries[0].minutes, 15)
})

test('the step is a setting of the note', () => {
  const line = '2027-01-05 10:00-10:01'
  const minutes = (text) => TimeLog.parse(text).entries[0].minutes
  assert.strictEqual(minutes(`# round 30\n${line}`), 30)
  assert.strictEqual(minutes(`# round: 1\n${line}`), 1)
  assert.strictEqual(minutes(`# round 0\n${line}`), 15)
  assert.strictEqual(TimeLog.setStep(line, 15), line)
  assert.strictEqual(TimeLog.setStep(line, 60), `# round 60\n${line}`)
  assert.strictEqual(TimeLog.setStep(`# round 60\n${line}`, 15), `# round 15\n${line}`)
  assert.strictEqual(TimeLog.hours(1), '0,02 h')
})
