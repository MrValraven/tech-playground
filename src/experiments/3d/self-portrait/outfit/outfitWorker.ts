import { pressCreases } from '../../../../components/portrait/cloth/linenCreases'
import type { GarmentMesh } from '../../../../components/portrait/cloth/shell'
import type { SurfaceMesh } from '../../../../components/portrait/sculpt/surfaceMesh'
import { deliverWork } from '../../../../components/portrait/workshop/workerTask'
import { shapeForearms } from './cloth/arms'
import { tailorOutfits } from './cloth/tailoring'
import type { GarmentName } from './cloth/tailoring'

export interface TailoredClothes {
  garments: Record<GarmentName, GarmentMesh>
  forearms: SurfaceMesh
  creases: Uint8ClampedArray<ArrayBuffer>
}

const finished: TailoredClothes = { garments: tailorOutfits(), forearms: shapeForearms(), creases: pressCreases() }
deliverWork(finished)
