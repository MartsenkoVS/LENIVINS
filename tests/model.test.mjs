import test from 'node:test'
import assert from 'node:assert/strict'
import { months, growth, funnels, daily, weekly, staffSix, staffFive, staffPlan, scenario } from '../src/model.ts'

test('Среднесуточный поток, месячная динамика и рост с июня', () => {
  assert.deepEqual(months.map(m => [m.warm, m.hot]), [[92, 9], [127, 14], [176, 18]])
  for (const [segment, expected] of [['warm', [null, 38, 38.6, 91.3]], ['hot', [null, 55.6, 28.6, 100]]]) {
    const values = [growth(segment, 0), growth(segment, 1), growth(segment, 2), growth(segment, 2, 0)]
    assert.deepEqual(values.map(v => v === null ? null : +v.toFixed(1)), expected)
  }
  assert.equal((months[2].warm / months[2].hot).toFixed(2), '9.78')
})

test('У каждой воронки своя база', () => {
  assert.deepEqual(funnels, { warm: [100, 64, 18, 7], hot: [100, 82, 61, 43] })
})

test('Покрытие каждого дня целыми сменами', () => {
  assert.deepEqual([daily, weekly, staffSix, staffFive, staffPlan], [7, 49, 9, 10, 12])
  assert.ok((staffSix - 1) * 6 < weekly && staffSix * 6 >= weekly)
  assert.ok((staffFive - 1) * 5 < weekly && staffFive * 5 >= weekly)
})

for (const [n, hours, capacity, delta, utilization, status] of [
  [4, 12, 28, -20, 171.4, 'Дефицит'],
  [5, 9.6, 35, -13, 137.1, 'Дефицит'],
  [6, 8, 42, -6, 114.3, 'Дефицит'],
  [7, 6.9, 49, 1, 98, 'Баланс'],
  [8, 6, 56, 8, 85.7, 'Резерв'],
  [9, 5.3, 63, 15, 76.2, 'Резерв'],
  [10, 4.8, 70, 22, 68.6, 'Резерв'],
  [11, 4.4, 77, 29, 62.3, 'Резерв'],
  [12, 4, 84, 36, 57.1, 'Резерв'],
]) {
  test(`Сценарий ${n} менеджеров`, () => {
    const actual = scenario(n)
    assert.deepEqual({ ...actual, hours: +actual.hours.toFixed(1), utilization: +actual.utilization.toFixed(1) },
      { hours, capacity, delta, utilization, status })
  })
}

test('Некорректное число менеджеров', () => {
  for (const n of [0, -1, 1.5, NaN, Infinity]) assert.throws(() => scenario(n), RangeError)
})
