const test = require('node:test')
const assert = require('node:assert')
const T = require('../src/timelog/core.js')

const sum = (text) => T.totals(T.parse(text).entries)[0][1]

test('under 6 h nothing is added', () => {
  assert.equal(sum('2027-01-05 08:00-13:45 A').work, 345)
})
test('from 6 h exactly, 30 minutes are added', () => {
  assert.equal(sum('2027-01-05 08:00-14:00 A').work, 390)
})
test('entries of one day are summed and the break is added once', () => {
  assert.equal(sum('2027-01-05 4h A\n2027-01-05 5h B').work, 570)
})
test('two short days get nothing', () => {
  assert.equal(sum('2027-01-05 4h A\n2027-01-06 4h B').work, 480)
})
test('standby neither counts towards 6 h nor gets the break', () => {
  assert.deepEqual(sum('2027-01-05 4h A\n2027-01-05 8h Bereitschaft'), { work: 240, standby: 480, callout: 0 })
})
test('call-out counts; the break goes to work when the day has work', () => {
  assert.deepEqual(sum('2027-01-05 3h A\n2027-01-05 3h Einsatz'), { work: 210, standby: 0, callout: 180 })
  assert.deepEqual(sum('2027-01-05 6h Einsatz'), { work: 0, standby: 0, callout: 390 })
})
