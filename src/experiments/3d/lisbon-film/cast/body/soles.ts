import type { Physique } from '../../../alfama-tram/people/physique'
import { sideSign } from './skeleton'
import type { Side } from './skeleton'
import type { GarmentMesh } from './tailoring/garmentMesh'
import { footInfluence } from './tailoring/influences'
import { limbDistance, softUnion } from './tailoring/surfaceNets'
import { mix, smooth } from './turning'

export const TOE_OUT = 0.07
const TRACES = 26
const BEVEL = 0.0011

export interface SolePlan {
  color: string
  margin: number
  thickness: number
  heelEnd: number
  archLift: number
}

export const soleOutline = (x: number, z: number) => {
  const heel = limbDistance(x, 0, z, [0, 0, -0.03], [0.001, 0, 0.03], 0.0325, 0.0285)
  const ball = limbDistance(x, 0, z, [0.001, 0, 0.03], [0.002, 0, 0.108], 0.0285, 0.0445)
  const toe = limbDistance(x, 0, z, [0.002, 0, 0.108], [-0.001, 0, 0.142], 0.0445, 0.035)
  return softUnion(softUnion(heel, ball, 0.012), toe, 0.012)
}

interface Slab {
  outline: (x: number, z: number) => number
  middle: number
  low: (z: number) => number
  high: number
  columns: number
}

const profile = [
  [0.014, 1],
  [BEVEL, 1],
  [0, 0.93],
  [0, 0.07],
  [BEVEL, 0],
  [0.016, 0],
  [1, 0],
] as const

export function cutSoles(mesh: GarmentMesh, physique: Physique, side: Side, { color, margin, thickness, heelEnd, archLift }: SolePlan) {
  const { scale, hipSpread } = physique
  const sign = sideSign(side)
  const slabs: Slab[] = [
    { outline: (x, z) => soleOutline(x, z) - margin, middle: 0.056, low: z => archLift * smooth(z, 0.06, 0.02), high: thickness, columns: 44 },
    { outline: (x, z) => Math.max(soleOutline(x, z) - margin + 0.0008, z - heelEnd), middle: -0.024, low: () => 0, high: thickness - 0.002, columns: 32 },
  ]
  for (const { outline, middle, low, high, columns } of slabs) {
    mesh.sheet({
      joints: footInfluence(physique, side),
      color,
      fabric: 'rubber',
      columns,
      rows: profile.length - 1,
      isClosed: true,
      isFlipped: side === 'left',
      isOutlined: false,
      weaveSize: [0.5, 0.04],
      shade: (_across, along) => (along > 0.7 ? 0.4 : 1),
      surface: (across, along, target) => {
        const [inset, level] = profile[Math.round(along * (profile.length - 1))]
        const angle = across * Math.PI * 2
        const [directionX, directionZ] = [Math.sin(angle), Math.cos(angle)]
        let reach = 0
        if (inset < 1) for (let trace = 0; trace < TRACES; trace++) reach = Math.max(0, reach - outline(directionX * reach, middle + directionZ * reach) - inset)
        const z = middle + directionZ * reach
        const x = directionX * reach + z * TOE_OUT
        return target.set(sign * (x * scale + hipSpread), mix(low(z), high, level) * scale, z * scale)
      },
    })
  }
}
