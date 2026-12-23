import type { Scalp } from '../hair/scalp'
import type { Skin } from './skinSurface'
import { THROAT_TOP } from './throat'

const HIDDEN_CLIMB = 0.22
const CAP_COVER = { front: 0.92, side: 0.84 }
const FOREHEAD = 0.95
const BEHIND_EARS = 1.75
const SHADOW_STRIDE = 2
const SLIT_MARGIN = 2

export function chooseSkinFaces({ geometry, shape, earFaces }: Skin, scalp: Scalp, isCapped: boolean) {
  const { grid, leftEye, mouthSlit } = shape
  const { rows, width, levels, angles, eyeRow, mouthRow } = grid
  const roots = angles.map(scalp.rootAt)
  const heights = geometry.getAttribute('position').array
  const isUnderHair = (vertex: number) => {
    if (vertex >= rows * width) return false
    const root = roots[vertex % width]
    const climb = (levels[Math.floor(vertex / width)] - root) / (0.99 - root)
    const turn = Math.abs(angles[vertex % width])
    if (!isCapped || turn > BEHIND_EARS) return climb > HIDDEN_CLIMB
    return heights[vertex * 3 + 1] > (turn < FOREHEAD ? CAP_COVER.front : CAP_COVER.side)
  }
  const every = Array.from(geometry.getIndex()?.array ?? [])
  const shown: number[] = []
  for (let face = 0; face < every.length; face += 3) {
    if (isUnderHair(every[face]) && isUnderHair(every[face + 1]) && isUnderHair(every[face + 2])) continue
    shown.push(every[face], every[face + 1], every[face + 2])
  }

  const casting = every.slice(earFaces.from, earFaces.to)
  const slits = [
    { ...leftEye, row: eyeRow },
    { from: width - 1 - leftEye.to, to: width - 1 - leftEye.from, row: eyeRow },
    { ...mouthSlit, row: mouthRow },
  ]
  const addQuad = (row: number, column: number, lowerRow: number, nextColumn: number) => {
    const [topLeft, topRight, lowLeft, lowRight] = [row * width + column, row * width + nextColumn, lowerRow * width + column, lowerRow * width + nextColumn]
    if (isUnderHair(lowLeft) && isUnderHair(lowRight)) return
    casting.push(topLeft, lowLeft, lowRight, topLeft, lowRight, topRight)
  }
  for (let row = 0; row < rows - 1; row += SHADOW_STRIDE) {
    if (isCapped && levels[row] < THROAT_TOP - 0.13) break
    const lowerRow = Math.min(rows - 1, row + SHADOW_STRIDE)
    for (let column = 0; column < width - 1; column += SHADOW_STRIDE) {
      const nextColumn = Math.min(width - 1, column + SHADOW_STRIDE)
      const isBesideSlit = slits.some(slit => Math.abs(row - slit.row) <= SLIT_MARGIN && nextColumn >= slit.from && column <= slit.to)
      if (!isBesideSlit) {
        addQuad(row, column, lowerRow, nextColumn)
        continue
      }
      for (let fineRow = row; fineRow < lowerRow; fineRow++) {
        if (fineRow === eyeRow || fineRow === mouthRow) continue
        for (let fineColumn = column; fineColumn < nextColumn; fineColumn++) addQuad(fineRow, fineColumn, fineRow + 1, fineColumn + 1)
      }
    }
  }
  return { shown, casting }
}
