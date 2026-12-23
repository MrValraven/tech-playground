import { smoothstep } from '../../../../../components/portrait/sculpt/fieldMath'
import { createAxis, meshSurface, mirrorAxis } from '../../../../../components/portrait/sculpt/surfaceMesh'
import { armField } from '../../sculpt/bodyShape'

const SKIN_END = -4.6
const TUCK = 0.006

export function shapeForearms() {
  return meshSurface(
    (x, y, z) => armField(Math.abs(x), y, z) + TUCK * smoothstep(SKIN_END + 0.05, SKIN_END + 0.13, y),
    mirrorAxis([{ from: 0, to: 1.5, cell: 0.5 }, { from: 1.5, to: 2.8, cell: 0.05 }]),
    createAxis([{ from: -8.75, to: -5.2, cell: 0.09 }, { from: -5.2, to: SKIN_END + 0.2, cell: 0.05 }]),
    createAxis([{ from: -1.2, to: 1, cell: 0.05 }]),
    (side, y) => side > 1.5 && y > -8.7,
  )
}
