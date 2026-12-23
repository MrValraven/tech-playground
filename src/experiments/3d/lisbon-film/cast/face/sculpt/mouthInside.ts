import type { MouthPlan } from '../plans/facePlan'
import { SMILE } from './surfaceCanvas'
import type { SurfaceCanvas } from './surfaceCanvas'

interface MouthInsideOptions {
  canvas: SurfaceCanvas
  upperEdge: (step: number) => number
  lowerEdge: (step: number) => number
  steps: number
  mouth: MouthPlan
  express: (vertex: number, isLowerLip: boolean, lipAcross: number) => void
}

const POCKET: readonly (readonly [depth: number, spread: number, narrowing: number])[] = [
  [0.014, 0.004, 1],
  [0.04, 0.02, 0.97],
  [0.1, 0.045, 0.85],
  [0.19, 0.03, 0.6],
]
const TOOTH_COLUMNS = 40
const TOOTH_ROWS: readonly (readonly [height: number, depth: number])[] = [
  [0.05, 0.016],
  [0.03, 0.009],
  [0.007, 0.007],
  [-0.004, 0.0095],
  [-0.0045, 0.016],
]

export function addMouthInside({ canvas, upperEdge, lowerEdge, steps, mouth, express }: MouthInsideOptions) {
  const added: { vertex: number; isTooth: boolean; isTongue: boolean; openness: number }[] = []
  const { points } = canvas
  const lastRows: ((step: number) => number)[] = []
  for (const isUpper of [true, false]) {
    const edge = isUpper ? upperEdge : lowerEdge
    let previous = edge
    POCKET.forEach(([depth, spread, narrowing], layer) => {
      const start = canvas.count
      for (let step = 0; step <= steps; step++) {
        const source = edge(step) * 3
        const across = (step / steps) * 2 - 1
        const opening = Math.sqrt(Math.max(0, 1 - across * across))
        const vertex = canvas.addPoint(points[source] * narrowing, points[source + 1] + (isUpper ? spread : -spread) * opening, points[source + 2] - depth)
        express(vertex, !isUpper, across)
        added.push({ vertex, isTooth: false, isTongue: !isUpper && layer < 3, openness: [0.6, 0.42, 0.24, 0.14][layer] })
      }
      const next = (step: number) => start + step
      if (isUpper) canvas.stitch(previous, next, steps)
      else canvas.stitch(next, previous, steps)
      previous = next
    })
    lastRows.push(previous)
  }
  canvas.stitch(lastRows[0], lastRows[1], steps)

  const middle = points[upperEdge(Math.round(steps / 2)) * 3 + 2]
  const halfWidth = mouth.halfWidth * 0.84
  const start = canvas.count
  for (const [height, depth] of TOOTH_ROWS) {
    for (let column = 0; column <= TOOTH_COLUMNS; column++) {
      const across = (column / TOOTH_COLUMNS) * 2 - 1
      const gap = Math.abs(Math.sin(across * Math.PI * 4.5 + Math.PI / 2)) < 0.24 ? 1 : 0
      const x = across * halfWidth
      const curve = 0.078 * across * across
      const vertex = canvas.addPoint(x, mouth.y + height + gap * 0.002 * (height < 0.02 ? 1 : 0), middle - 0.015 - depth - curve - gap * 0.002)
      const backward = across * across
      canvas.setMove(SMILE, vertex, 0.006 * across, 0.001 + 0.024 * backward, 0.002 - 0.012 * backward)
      added.push({ vertex, isTooth: true, isTongue: false, openness: 0.95 - 0.25 * Math.abs(across) - gap * 0.2 })
    }
  }
  const width = TOOTH_COLUMNS + 1
  for (let row = 0; row < TOOTH_ROWS.length - 1; row++) {
    canvas.stitch(column => start + row * width + column, column => start + (row + 1) * width + column, TOOTH_COLUMNS)
  }
  return added
}
