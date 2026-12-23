import { NECK_END } from './skull'

export const COLUMNS = 106

const FRONT_SHARE = 0.4

export function createSkinGrid(eyeLevel: number, mouthLevel: number) {
  const levels: number[] = []
  const addSpan = (from: number, to: number, count: number) => {
    for (let index = 0; index < count; index++) levels.push(from + ((to - from) * index) / count)
  }
  addSpan(1, 0.8, 5)
  addSpan(0.8, 0.62, 8)
  addSpan(0.62, eyeLevel + 0.03, 10)
  addSpan(eyeLevel + 0.03, eyeLevel, 7)
  levels.push(eyeLevel)
  const eyeRow = levels.length - 1
  addSpan(eyeLevel, eyeLevel - 0.024, 5)
  addSpan(eyeLevel - 0.024, 0.4, 6)
  addSpan(0.4, mouthLevel + 0.034, 22)
  addSpan(mouthLevel + 0.034, mouthLevel, 8)
  levels.push(mouthLevel)
  const mouthRow = levels.length - 1
  addSpan(mouthLevel, mouthLevel - 0.034, 8)
  addSpan(mouthLevel - 0.034, 0.06, 9)
  addSpan(0.06, -0.06, 10)
  addSpan(-0.06, NECK_END, 10)
  levels.push(NECK_END)
  const angles = Array.from({ length: COLUMNS + 1 }, (_, column) => {
    const share = (column / COLUMNS) * 2 - 1
    return Math.PI * (FRONT_SHARE * share + (1 - FRONT_SHARE) * share ** 3)
  })
  return { levels, angles, eyeRow, mouthRow, rows: levels.length, width: COLUMNS + 1 }
}

export type SkinGrid = ReturnType<typeof createSkinGrid>

export interface Slit {
  from: number
  to: number
  across: (column: number) => number
}

export function findSlit(sides: readonly number[], inner: number, outer: number): Slit {
  const firstFront = Math.floor(sides.length * 0.2)
  const lastFront = Math.ceil(sides.length * 0.8)
  const nearestTo = (target: number) => sides.reduce((best, side, column) => (column > firstFront && column < lastFront && Math.abs(side - target) < Math.abs(sides[best] - target) ? column : best), Math.floor(sides.length / 2))
  const from = nearestTo(inner)
  const to = nearestTo(outer)
  return { from, to, across: column => -1 + (2 * (column - from)) / (to - from) }
}
