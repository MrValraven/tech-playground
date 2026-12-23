import type { Vector3 } from 'three'
import { PINNED_ROWS, SKIRT_COLUMNS, SKIRT_ROWS } from './skirtPlan'

const COUNT = SKIRT_COLUMNS * SKIRT_ROWS

function link(spots: Float32Array, first: number, second: number, length: number, firstShare: number, secondShare: number, slackness: number) {
  const from = first * 3
  const to = second * 3
  const alongX = spots[to] - spots[from]
  const alongY = spots[to + 1] - spots[from + 1]
  const alongZ = spots[to + 2] - spots[from + 2]
  const distance = Math.sqrt(alongX * alongX + alongY * alongY + alongZ * alongZ) + 0.000001
  const excess = ((distance - length) / distance) * (distance < length ? slackness : 1)
  spots[from] += alongX * excess * firstShare
  spots[from + 1] += alongY * excess * firstShare
  spots[from + 2] += alongZ * excess * firstShare
  spots[to] -= alongX * excess * secondShare
  spots[to + 1] -= alongY * excess * secondShare
  spots[to + 2] -= alongZ * excess * secondShare
}

export class SkirtThreads {
  private readonly downLengths = new Float32Array(COUNT)
  private readonly sideLengths = new Float32Array(COUNT)
  private readonly bendLengths = new Float32Array(COUNT)
  private readonly slantLengths = new Float32Array(COUNT * 2)

  constructor(rest: readonly Vector3[]) {
    for (let row = 0; row < SKIRT_ROWS; row++) {
      for (let column = 0; column < SKIRT_COLUMNS; column++) {
        const here = row * SKIRT_COLUMNS + column
        const next = row * SKIRT_COLUMNS + ((column + 1) % SKIRT_COLUMNS)
        const afterNext = row * SKIRT_COLUMNS + ((column + 2) % SKIRT_COLUMNS)
        this.sideLengths[here] = rest[here].distanceTo(rest[next])
        this.bendLengths[here] = rest[here].distanceTo(rest[afterNext])
        if (row === SKIRT_ROWS - 1) continue
        this.downLengths[here] = rest[here].distanceTo(rest[here + SKIRT_COLUMNS])
        this.slantLengths[here * 2] = rest[here].distanceTo(rest[next + SKIRT_COLUMNS])
        this.slantLengths[here * 2 + 1] = rest[next].distanceTo(rest[here + SKIRT_COLUMNS])
      }
    }
  }

  hold(spots: Float32Array, isBracing: boolean) {
    const { sideLengths, downLengths, bendLengths, slantLengths } = this
    for (let row = PINNED_ROWS - 1; row < SKIRT_ROWS; row++) {
      const start = row * SKIRT_COLUMNS
      for (let column = 0; column < SKIRT_COLUMNS; column++) {
        const here = start + column
        const next = start + ((column + 1) % SKIRT_COLUMNS)
        if (row < SKIRT_ROWS - 1) {
          const heldShare = row < PINNED_ROWS ? 0 : 0.28
          link(spots, here, here + SKIRT_COLUMNS, downLengths[here], heldShare, 1 - heldShare, 1)
          if (isBracing) {
            link(spots, here, next + SKIRT_COLUMNS, slantLengths[here * 2], heldShare * 0.48, 0.48, 0.6)
            link(spots, next, here + SKIRT_COLUMNS, slantLengths[here * 2 + 1], heldShare * 0.48, 0.48, 0.6)
          }
        }
        if (row < PINNED_ROWS) continue
        link(spots, here, next, sideLengths[here], 0.44, 0.44, 0.5)
        link(spots, here, start + ((column + 2) % SKIRT_COLUMNS), bendLengths[here], 0.08, 0.08, 1)
      }
    }
  }
}
