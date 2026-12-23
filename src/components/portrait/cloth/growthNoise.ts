import { createRandom } from '../sculpt/random'

const LATTICE = 64

export function createGrowthNoise(seed: number) {
  const random = createRandom(seed)
  const values = Float32Array.from({ length: LATTICE * LATTICE }, () => random() * 2 - 1)
  const valueAt = (column: number, row: number) => values[(row & (LATTICE - 1)) * LATTICE + (column & (LATTICE - 1))]
  return (across: number, along: number) => {
    const column = Math.floor(across)
    const row = Math.floor(along)
    const shareAcross = across - column
    const shareAlong = along - row
    const easedAcross = shareAcross * shareAcross * (3 - 2 * shareAcross)
    const easedAlong = shareAlong * shareAlong * (3 - 2 * shareAlong)
    const top = valueAt(column, row) + (valueAt(column + 1, row) - valueAt(column, row)) * easedAcross
    const bottom = valueAt(column, row + 1) + (valueAt(column + 1, row + 1) - valueAt(column, row + 1)) * easedAcross
    return top + (bottom - top) * easedAlong
  }
}
