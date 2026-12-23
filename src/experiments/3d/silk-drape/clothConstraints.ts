import { CLOTH_POINTS, CLOTH_SPACING } from './clothGrid'

interface LinkFamily {
  columnStep: number
  rowStep: number
}

export const STRUCTURAL_LINKS: readonly LinkFamily[] = [
  { columnStep: 1, rowStep: 0 },
  { columnStep: 0, rowStep: 1 },
]

export const SHEAR_LINKS: readonly LinkFamily[] = [
  { columnStep: 1, rowStep: 1 },
  { columnStep: -1, rowStep: 1 },
]

export const BEND_LINKS: readonly LinkFamily[] = [
  { columnStep: 2, rowStep: 0 },
  { columnStep: 0, rowStep: 2 },
]

export const BROAD_BEND_LINKS: readonly LinkFamily[] = [
  { columnStep: 5, rowStep: 0 },
  { columnStep: 0, rowStep: 5 },
]

export const STRETCH_LIMIT_LINKS: readonly LinkFamily[] = [
  { columnStep: 12, rowStep: 0 },
  { columnStep: 0, rowStep: 12 },
  { columnStep: 4, rowStep: 0 },
  { columnStep: 0, rowStep: 4 },
]

export function projectLinks(
  positions: Float32Array,
  inverseMasses: Float32Array,
  { columnStep, rowStep }: LinkFamily,
  softness: number,
  isStretchLimit: boolean,
) {
  const restLength = CLOTH_SPACING * Math.hypot(columnStep, rowStep)
  const restSquared = restLength * restLength
  const targetStep = rowStep * CLOTH_POINTS + columnStep
  const firstColumn = Math.max(-columnStep, 0)
  const lastColumn = CLOTH_POINTS - Math.max(columnStep, 0)
  const lastRow = CLOTH_POINTS - rowStep
  const isRowLinked = rowStep > 0
  const stride = isRowLinked ? rowStep : columnStep

  for (let pass = 0; pass < 2; pass++) {
    for (let row = 0; row < lastRow; row++) {
      if (isRowLinked && (Math.floor(row / stride) & 1) !== pass) continue
      const blockLength = isRowLinked ? lastColumn - firstColumn : stride
      const blockAdvance = isRowLinked ? blockLength : stride * 2
      for (
        let blockStart = isRowLinked ? firstColumn : pass * stride;
        blockStart < lastColumn;
        blockStart += blockAdvance
      ) {
        const blockEnd = Math.min(blockStart + blockLength, lastColumn)
        for (let column = blockStart; column < blockEnd; column++) {
          const point = row * CLOTH_POINTS + column
          const other = point + targetStep
          const first = point * 3
          const second = other * 3
          const gapX = positions[second] - positions[first]
          const gapY = positions[second + 1] - positions[first + 1]
          const gapZ = positions[second + 2] - positions[first + 2]
          const lengthSquared = gapX * gapX + gapY * gapY + gapZ * gapZ
          if (isStretchLimit && lengthSquared <= restSquared) continue
          const firstMass = inverseMasses[point]
          const secondMass = inverseMasses[other]
          const totalMass = firstMass + secondMass
          if (totalMass === 0) continue
          const correction = (1 - (2 * restSquared) / (lengthSquared + restSquared)) / (totalMass + softness)
          const firstMove = correction * firstMass
          const secondMove = correction * secondMass
          positions[first] += gapX * firstMove
          positions[first + 1] += gapY * firstMove
          positions[first + 2] += gapZ * firstMove
          positions[second] -= gapX * secondMove
          positions[second + 1] -= gapY * secondMove
          positions[second + 2] -= gapZ * secondMove
        }
      }
    }
  }
}
