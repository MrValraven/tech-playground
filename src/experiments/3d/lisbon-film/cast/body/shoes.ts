import type { Physique } from '../../../alfama-tram/people/physique'
import type { LeadName } from '../looks'
import { SIDES } from './skeleton'
import { cutSoles, soleOutline, TOE_OUT } from './soles'
import { curveThrough } from './tailoring/curves'
import type { ClothFinish, GarmentMesh, LayeredShape } from './tailoring/garmentMesh'
import { footInfluence } from './tailoring/influences'
import { buildSurface, eggDistance, limbDistance, softCut, softUnion } from './tailoring/surfaceNets'
import type { Bounds, Field } from './tailoring/surfaceNets'
import { thinOut } from './tailoring/thinning'
import { smooth } from './turning'

const CELL = 0.0024
const BOUNDS: Bounds = [
  [-0.062, -0.006, -0.08],
  [0.072, 0.14, 0.2],
]

const straighten = (field: Field): Field => (x, y, z) => field(x - z * TOE_OUT, y, z)

const foot: Field = (x, y, z) => {
  const heel = limbDistance(x, y, z, [0, 0.036, -0.028], [0, 0.07, -0.02], 0.031, 0.031)
  const instep = limbDistance(x, y, z, [0, 0.062, -0.004], [0.003, 0.034, 0.1], 0.0345, 0.0265)
  const ball = eggDistance(x, y, z, [0.002, 0.029, 0.112], [0.042, 0.0245, 0.046])
  const toes = eggDistance(x, y, z, [-0.001, 0.0235, 0.144], [0.036, 0.0185, 0.034])
  const ankle = limbDistance(x, y, z, [0, 0.07, -0.014], [0, 0.135, -0.008], 0.0335, 0.0315)
  return softUnion(softUnion(softUnion(heel, instep, 0.03), softUnion(ball, toes, 0.02), 0.03), ankle, 0.02)
}

const flatOpening = curveThrough([[-0.07, 0.066], [-0.045, 0.062], [0, 0.047], [0.06, 0.0405], [0.095, 0.041], [0.112, 0.062], [0.125, 0.1]])

const flatShoe: Field = (x, y, z) => {
  const covering = softUnion(foot(x, Math.max(y, 0.02), z) - 0.0042, soleOutline(x, z) + 0.003 + Math.max(0, y - 0.018) * 2, 0.004)
  const opening = y - flatOpening(z + x * x * 14)
  return softCut(Math.max(covering, 0.011 - y), -opening, 0.0055)
}

const workOpening = curveThrough([[-0.07, 0.088], [-0.03, 0.082], [0.01, 0.086], [0.05, 0.12]])

const workShoe: Field = (x, y, z) => {
  const toeBox = eggDistance(x, y, z, [0.001, 0.034, 0.128], [0.0445, 0.0335, 0.054])
  const vamp = limbDistance(x, y, z, [0, 0.06, 0.012], [0.002, 0.04, 0.112], 0.041, 0.034)
  const counter = limbDistance(x, y, z, [0, 0.036, -0.028], [0, 0.085, -0.024], 0.0345, 0.034)
  const covering = softUnion(softUnion(toeBox, vamp, 0.028), counter, 0.026)
  const walls = softUnion(covering, soleOutline(x, z) + 0.0035 + Math.max(0, y - 0.024) * 1.6, 0.008)
  const quarterEdge = 0.052 - Math.max(0, y - 0.035) * 0.35 + Math.abs(x) * 0.32
  const quarters = -0.0015 * smooth(quarterEdge - z, -0.0018, 0.0018) * smooth(Math.abs(x), 0.002, 0.0072)
  const toeCap = -0.0011 * smooth(z - 0.122 - x * x * 5, -0.002, 0.002)
  let shoe = Math.max(walls + quarters + toeCap, 0.012 - y)
  for (let lace = 0; lace < 4; lace++) {
    const along = 0.014 + lace * 0.0115
    const top = 0.1015 - lace * 0.0052
    shoe = softUnion(shoe, limbDistance(x, y, z, [-0.017, top - 0.0052, along], [0, top, along + 0.002], 0.0019, 0.0021), 0.001)
    shoe = softUnion(shoe, limbDistance(x, y, z, [0, top, along + 0.002], [0.017, top - 0.0052, along], 0.0021, 0.0019), 0.001)
  }
  return softCut(shoe, workOpening(z) - y, 0.003)
}

const pairs = {
  celeste: { upper: flatShoe, hasFoot: true, color: '#17171b', sole: { color: '#120f0e', margin: 0.0004, thickness: 0.0135, heelEnd: 0.002, archLift: 0.0062 } },
  graca: { upper: workShoe, hasFoot: false, color: '#15141a', sole: { color: '#1c1a18', margin: 0.0048, thickness: 0.0185, heelEnd: 0.008, archLift: 0.0098 } },
} as const

const STOCKING = '#b08a70'

export function makeShoes(mesh: GarmentMesh, physique: Physique, name: LeadName) {
  const { upper, sole, hasFoot, color } = pairs[name]
  const model = (field: Field, cell: number, triangles: number) => {
    const shape = buildSurface(straighten(field), BOUNDS, cell)
    const [indices, outline] = thinOut(shape, [triangles, triangles / 6])
    return { ...shape, indices, outline }
  }
  const parts: { shape: LayeredShape; finish: Pick<ClothFinish, 'color' | 'fabric'> }[] = [
    { shape: model(upper, CELL, 3200), finish: { color, fabric: 'leather' } },
  ]
  if (hasFoot) parts.push({ shape: model(foot, CELL * 1.8, 500), finish: { color: STOCKING, fabric: 'stocking' } })
  for (const side of SIDES) {
    const joints = footInfluence(physique, side)
    cutSoles(mesh, physique, side, sole)
    for (const { shape, finish } of parts) {
      mesh.solid(
        shape,
        { ...finish, joints },
        ({ place }) => {
          place.multiplyScalar(physique.scale)
          place.x += physique.hipSpread
        },
        side === 'right'
      )
    }
  }
}
