export const months = [
  { name: 'Июнь', warm: 92, hot: 9 },
  { name: 'Июль', warm: 127, hot: 14 },
  { name: 'Август', warm: 176, hot: 18 },
] as const

export const funnels = {
  warm: [100, 64, 18, 7],
  hot: [100, 82, 61, 43],
} as const

export type Segment = keyof typeof funnels

export function growth(segment: Segment, index: number, from = index - 1) {
  const prior = months[from]
  return prior ? (months[index][segment] / prior[segment] - 1) * 100 : null
}

export const hoursNeeded = 48
export const shiftHours = 7
export const daily = Math.ceil(hoursNeeded / shiftHours)
export const weekly = daily * 7
export const staffSix = Math.ceil(weekly / 6)
export const staffFive = Math.ceil(weekly / 5)
export const bufferPercent = 20
export const staffPlan = Math.ceil(staffFive * (1 + bufferPercent / 100))

export function scenario(count: number) {
  if (!Number.isInteger(count) || count <= 0) throw new RangeError('Требуется целое число менеджеров больше нуля')
  const capacity = count * shiftHours
  return {
    hours: hoursNeeded / count,
    capacity,
    delta: capacity - hoursNeeded,
    utilization: 100 * hoursNeeded / capacity,
    status: count < daily ? 'Дефицит' : count === daily ? 'Баланс' : 'Резерв',
  }
}
