import type { Physique } from '../../../../alfama-tram/people/physique'
import { SIDES } from '../skeleton'
import type { GarmentMesh } from '../tailoring/garmentMesh'
import { legInfluence } from '../tailoring/influences'
import { createTubeShape, tubeSurface } from '../tailoring/tubes'

const STOCKING = '#b08a70'

export function pullOnStockings(mesh: GarmentMesh, physique: Physique) {
  const shape = createTubeShape(physique.scale, {
    side: [[0.05, 0.0335], [0.085, 0.0325], [0.12, 0.031], [0.19, 0.038], [0.28, 0.0495], [0.34, 0.0505], [0.42, 0.0465], [0.475, 0.0495], [0.53, 0.053], [0.68, 0.071]],
    front: [[0.05, 0.036], [0.085, 0.035], [0.12, 0.033], [0.19, 0.0375], [0.28, 0.0415], [0.34, 0.042], [0.42, 0.0445], [0.475, 0.0525], [0.53, 0.054], [0.68, 0.074]],
    back: [[0.05, 0.041], [0.085, 0.041], [0.12, 0.0375], [0.19, 0.045], [0.28, 0.0605], [0.34, 0.0605], [0.42, 0.0485], [0.475, 0.0465], [0.53, 0.052], [0.68, 0.074]],
  })
  for (const side of SIDES) {
    mesh.sheet({
      joints: legInfluence(physique, side),
      color: STOCKING,
      fabric: 'stocking',
      columns: 18,
      rows: 22,
      isClosed: true,
      surface: tubeSurface(shape, physique.hipSpread, side),
    })
  }
}
