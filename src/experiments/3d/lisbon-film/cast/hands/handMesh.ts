import { Color } from 'three'
import type { Physique } from '../../../alfama-tram/people/physique'
import { handScale, SIDES, sideSign } from '../body/skeleton'
import type { GarmentMesh } from '../body/tailoring/garmentMesh'
import { armInfluence, onlyBone } from '../body/tailoring/influences'
import { buildSurface } from '../body/tailoring/surfaceNets'
import { thinOut } from '../body/tailoring/thinning'
import { smooth } from '../body/turning'
import { describeHandSpot, handInfluence } from './handLines'
import { createHandField, HAND_BOUNDS } from './handShape'
import { layNails } from './nails'

const CELL = 0.0016
const CLOSE_TRIANGLES = 9000
const FAR_TRIANGLES = 2300
const OUTLINE_TRIANGLES = 700

export interface HandTones {
  skin: string
  palm: string
  warm: string
  nail: string
  boniness: number
}

export function modelHands(mesh: GarmentMesh, physique: Physique, tones: HandTones) {
  const field = createHandField(tones.boniness)
  const shape = buildSurface(field, HAND_BOUNDS, CELL)
  const size = handScale(physique)
  const wrist = physique.shoulder - physique.upperArm - physique.forearm
  const [skin, palm, warm] = [tones.skin, tones.palm, tones.warm].map(tone => new Color(tone))
  const spots = Array.from({ length: shape.positions.length / 3 }, (_, vertex) => {
    const [x, y, z] = [0, 1, 2].map(axis => shape.positions[vertex * 3 + axis])
    const [facingX, facingY, facingZ] = [0, 1, 2].map(axis => shape.normals[vertex * 3 + axis])
    const spot = describeHandSpot(x, y, z, facingX, facingZ)
    const openness = field(x + facingX * 0.005, y + facingY * 0.005, z + facingZ * 0.005) / 0.005
    const color = palm.clone().lerp(skin, spot.isDorsal).lerp(warm, spot.blush * 0.42)
    return { ...spot, shade: 0.45 + 0.55 * smooth(openness, 0.05, 0.95), color }
  })
  const [closeIndices, indices, outline] = thinOut(shape, [CLOSE_TRIANGLES, FAR_TRIANGLES, OUTLINE_TRIANGLES], vertex => {
    const { creaseShare, shares } = spots[vertex]
    return 1 + 14 * creaseShare + 5 * (1 - Math.max(...shares))
  })
  for (const side of SIDES) {
    const sign = sideSign(side)
    const alongArm = armInfluence(physique, side)
    let vertex = 0
    mesh.solid(
      { ...shape, closeIndices, indices, outline },
      { joints: onlyBone(0), color: skin, fabric: 'skin' },
      detail => {
        const spot = spots[vertex++]
        detail.weaveX = spot.crease
        detail.weaveY = spot.isDorsal
        detail.crease = spot.creaseShare
        detail.drape = spot.blush
        detail.shade = spot.shade
        detail.color = spot.color
        detail.place.multiplyScalar(size)
        detail.place.x += physique.shoulderSpread
        detail.place.y += wrist
        detail.joints = handInfluence(side, spot, alongArm(detail.place.x, detail.place.y, detail.place.z))
      },
      side === 'right'
    )
    layNails(mesh, side, tones.nail, point => {
      point.multiplyScalar(size)
      point.x = sign * (point.x + physique.shoulderSpread)
      point.y += wrist
      return point
    })
  }
}
