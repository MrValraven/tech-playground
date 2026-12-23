import type { ForgedJewellery } from '../../../components/portrait/jewellery/jewelMeshes'
import type { SculptedHead } from '../../../components/portrait/sculpt/figure'
import { runWorkerTask, shareWork } from '../../../components/portrait/workshop/workerTask'
import type { GroomedHair } from './hair/hairWorker'
import type { TailoredOutfit } from './outfit/cloth/tailoring'
import type { PaintedPrints } from './outfit/printWorker'

export interface PortraitParts {
  head: SculptedHead
  hair: GroomedHair
  outfit: TailoredOutfit
  prints: PaintedPrints
  jewellery: ForgedJewellery
}

async function buildParts(): Promise<PortraitParts> {
  const [head, hair, outfit, prints, jewellery] = await Promise.all([
    runWorkerTask<SculptedHead>(new Worker(new URL('./sculpt/headWorker.ts', import.meta.url), { type: 'module' }), 'sculpting the head'),
    runWorkerTask<GroomedHair>(new Worker(new URL('./hair/hairWorker.ts', import.meta.url), { type: 'module' }), 'growing the hair'),
    runWorkerTask<TailoredOutfit>(new Worker(new URL('./outfit/outfitWorker.ts', import.meta.url), { type: 'module' }), 'sewing the clothes'),
    runWorkerTask<PaintedPrints>(new Worker(new URL('./outfit/printWorker.ts', import.meta.url), { type: 'module' }), 'painting the fabric prints'),
    runWorkerTask<ForgedJewellery>(new Worker(new URL('./jewellery/jewelleryWorker.ts', import.meta.url), { type: 'module' }), 'making the jewellery'),
  ])
  return { head, hair, outfit, prints, jewellery }
}

export const openWorkshop = shareWork(buildParts)
