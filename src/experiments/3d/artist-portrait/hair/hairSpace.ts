import type { HairGrid } from '../../../../components/portrait/hair/restField'
import { ellipsoid, smoothUnion } from '../../../../components/portrait/sculpt/fieldMath'
import { dressedBodyField } from '../sculpt/bodyShape'
import { headField } from './scalp'

export const REST_GRID: HairGrid = { low: [-2.1, -5.4, -1.8], cell: 0.07, columns: 61, rows: 104, depths: 50 }
export const OCCLUSION_GRID: HairGrid = { low: [-1.9, -5.0, -1.7], cell: 0.075, columns: 52, rows: 90, depths: 44 }

function coveredEarField(x: number, y: number, z: number) {
  return ellipsoid(x + 0.64, y + 0.17, z + 0.17, 0.17, 0.4, 0.3)
}

export function figureDistance(x: number, y: number, z: number) {
  const bareHead = y < -2.4 ? Infinity : headField(x, y, z)
  const isBesideCoveredEar = x < -0.3 && y > -1 && y < 0.7
  const head = isBesideCoveredEar ? smoothUnion(bareHead, coveredEarField(x, y, z), 0.12) : bareHead
  return y < -1.1 ? Math.min(head, dressedBodyField(x, y, z)) : head
}
