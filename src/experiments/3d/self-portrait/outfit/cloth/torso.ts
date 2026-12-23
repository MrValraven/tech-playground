import type { DistanceField } from '../../../../../components/portrait/sculpt/fieldMath'
import { torsoWithoutArms } from '../../sculpt/bodyShape'

export const FIELD_BOUNDS = { low: [0, -9, -1.9], high: [3.1, -0.8, 1.9], cell: 0.1 } as const

export const armlessTorso: DistanceField = (x, y, z) => torsoWithoutArms(Math.abs(x), y, z)
