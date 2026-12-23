import { buildBelt, buildBuckle, buildWaistband } from '../../../../../components/portrait/cloth/belt'
import { bakeSymmetricField } from '../../../../../components/portrait/cloth/bodyCollision'
import { createClothSampler } from '../../../../../components/portrait/cloth/clothSampler'
import { relaxTop } from '../../../../../components/portrait/cloth/knitTop'
import { measureLooseness } from '../../../../../components/portrait/cloth/looseness'
import { createOcclusionVolume } from '../../../../../components/portrait/cloth/occlusion'
import { buildShell } from '../../../../../components/portrait/cloth/shell'
import type { GarmentMesh } from '../../../../../components/portrait/cloth/shell'
import { profileTrousers, relaxTrousers } from '../../../../../components/portrait/cloth/trousers'
import { createWaist } from '../../../../../components/portrait/cloth/waist'
import { smoothstep } from '../../../../../components/portrait/sculpt/fieldMath'
import { neckAndTorsoField } from '../../sculpt/bodyShape'
import { placeBrushes } from './brushes'
import { FIELD_BOUNDS, relaxCoat } from './coat'
import { COAT_CELL, COAT_PANELS } from './coatPattern'
import { sewPockets } from './pockets'

export interface TailoredOutfit {
  coat: GarmentMesh
  top: GarmentMesh
  trousers: GarmentMesh
  pockets: GarmentMesh
  waistband: GarmentMesh
  belt: GarmentMesh
  brushes: GarmentMesh
  buckle: GarmentMesh
}

const SCOOP_NECKLINE = { halfWidth: 0.8, shoulderHeight: -1.98, frontHeight: -2.53, backHeight: -2.2 }

const coatFreedomAt = (height: number) => 0.42 * smoothstep(-2.7, -8.4, height)

export function tailorOutfit(): TailoredOutfit {
  const waist = createWaist(neckAndTorsoField)
  const torso = bakeSymmetricField(waist.hipField, FIELD_BOUNDS)
  const top = relaxTop({ torso, neckAndTorsoField, neckline: SCOOP_NECKLINE })
  const trousers = relaxTrousers(torso, waist)
  const { mesh: coat, under } = relaxCoat(torso, profileTrousers(trousers.positions))
  const normal = new Float32Array(3)
  const occlusion = createOcclusionVolume((x, y, z) => torso.sample(x, y, z, normal))
  occlusion.addSurface(coat.positions, COAT_CELL / 4)
  occlusion.addSurface(trousers.positions, 0.05)
  const looseness = measureLooseness(coat, under, coatFreedomAt)
  const loosenessAt = (point: number) => looseness[point]
  const sampleCoat = createClothSampler(coat, COAT_PANELS.body, COAT_CELL / 4)
  return {
    pockets: sewPockets(sampleCoat, loosenessAt),
    brushes: placeBrushes(sampleCoat, loosenessAt),
    waistband: buildWaistband(waist),
    belt: buildBelt(waist),
    buckle: buildBuckle(waist),
    coat: buildShell(coat, {
      halfThicknessAt: (panel, across) => (panel === COAT_PANELS.band ? 0.018 + 0.02 * smoothstep(0, 0.06, across) : 0.018),
      loosenessAt,
      occlusion,
      hasInnerLayer: true,
    }),
    top: buildShell(top, {
      halfThicknessAt: (_panel, _across, along) => 0.008 + 0.012 * smoothstep(0.12, 0.09, along),
      loosenessAt: () => 0,
      occlusion,
      hasInnerLayer: false,
    }),
    trousers: buildShell(trousers, {
      halfThicknessAt: () => 0.012,
      loosenessAt: () => 0,
      occlusion,
      hasInnerLayer: false,
    }),
  }
}
