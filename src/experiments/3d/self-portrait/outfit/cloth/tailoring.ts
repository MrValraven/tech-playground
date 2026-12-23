import { buildBelt, buildBuckle, buildWaistband } from '../../../../../components/portrait/cloth/belt'
import { bakeSymmetricField } from '../../../../../components/portrait/cloth/bodyCollision'
import { createClothSampler } from '../../../../../components/portrait/cloth/clothSampler'
import { measureLooseness } from '../../../../../components/portrait/cloth/looseness'
import { createOcclusionVolume } from '../../../../../components/portrait/cloth/occlusion'
import { buildShell } from '../../../../../components/portrait/cloth/shell'
import type { GarmentMesh } from '../../../../../components/portrait/cloth/shell'
import { profileTrousers, relaxTrousers } from '../../../../../components/portrait/cloth/trousers'
import { smoothstep } from '../../../../../components/portrait/sculpt/fieldMath'
import { neckAndTorsoField } from '../../sculpt/bodyShape'
import { drapeCollar } from './collar'
import { sewButtons, sewPlacket } from './placket'
import { relaxShirt } from './shirt'
import { SHIRT_CELL, SHIRT_PANELS } from './shirtPattern'
import { bindEdges, relaxTank } from './tank'
import { FIELD_BOUNDS } from './torso'
import { BELT_DROP, TROUSER_PLAN, WAIST_HEIGHT, waist } from './waistline'

const STILL = () => 0
const BODY_RECESS = 0.07
const shirtFreedomAt = (height: number) => 0.3 * smoothstep(-3.1, -7, height)

export type GarmentName = 'shirt' | 'collar' | 'placket' | 'buttons' | 'tank' | 'binding' | 'trousers' | 'waistband' | 'belt' | 'buckle'

export function tailorOutfits(): Record<GarmentName, GarmentMesh> {
  const hips = bakeSymmetricField(waist.hipField, FIELD_BOUNDS)
  const body = bakeSymmetricField((x, y, z, index) => Math.min(hips.values[index], neckAndTorsoField(x, y, z)), FIELD_BOUNDS)
  const trousers = relaxTrousers(hips, waist, TROUSER_PLAN)
  const { mesh: shirt, nape, opening, under } = relaxShirt(hips, body, profileTrousers(trousers.positions, WAIST_HEIGHT))
  const collar = drapeCollar({ shirt, nape, opening, body })
  const tank = relaxTank()

  const normal = new Float32Array(3)
  const solid = (x: number, y: number, z: number) => body.sample(x, y, z, normal) + BODY_RECESS
  const shirtOcclusion = createOcclusionVolume(solid)
  shirtOcclusion.addSurface(shirt.positions, SHIRT_CELL / 4)
  shirtOcclusion.addSurface(collar.positions, 0.035)
  const tankOcclusion = createOcclusionVolume(solid)
  tankOcclusion.addSurface(trousers.positions, 0.05)

  const looseness = measureLooseness(shirt, under, shirtFreedomAt)
  const loosenessAt = (particle: number) => looseness[particle]
  const sampleShirt = createClothSampler(shirt, SHIRT_PANELS.body, SHIRT_CELL / 4)
  return {
    shirt: buildShell(shirt, { halfThicknessAt: () => 0.013, loosenessAt, occlusion: shirtOcclusion, hasInnerLayer: false }),
    collar: buildShell(collar, { halfThicknessAt: () => 0.015, loosenessAt: STILL, occlusion: shirtOcclusion, hasInnerLayer: true }),
    placket: sewPlacket(sampleShirt, loosenessAt),
    buttons: sewButtons(sampleShirt, loosenessAt),
    tank: buildShell(tank, { halfThicknessAt: () => 0.009, loosenessAt: STILL, occlusion: tankOcclusion, hasInnerLayer: false }),
    binding: bindEdges(tank),
    trousers: buildShell(trousers, { halfThicknessAt: () => 0.012, loosenessAt: STILL, occlusion: tankOcclusion, hasInnerLayer: false }),
    waistband: buildWaistband(waist, BELT_DROP),
    belt: buildBelt(waist, BELT_DROP),
    buckle: buildBuckle(waist, BELT_DROP),
  }
}
