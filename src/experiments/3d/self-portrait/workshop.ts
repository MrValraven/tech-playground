import { runWorkerTask, shareWork } from '../../../components/portrait/workshop/workerTask'
import type { MadeAccessories } from './accessories/accessoryWorker'
import type { GroomedTop } from './hair/hairWorker'
import type { TailoredClothes } from './outfit/outfitWorker'
import type { SculptedMan } from './sculpt/headWorker'

export interface SelfPortraitParts {
  head: SculptedMan
  hair: GroomedTop
  outfit: TailoredClothes
  accessories: MadeAccessories
}

async function buildParts(): Promise<SelfPortraitParts> {
  const [head, hair, outfit, accessories] = await Promise.all([
    runWorkerTask<SculptedMan>(new Worker(new URL('./sculpt/headWorker.ts', import.meta.url), { type: 'module' }), 'sculpting the head'),
    runWorkerTask<GroomedTop>(new Worker(new URL('./hair/hairWorker.ts', import.meta.url), { type: 'module' }), 'growing the hair'),
    runWorkerTask<TailoredClothes>(new Worker(new URL('./outfit/outfitWorker.ts', import.meta.url), { type: 'module' }), 'sewing the clothes'),
    runWorkerTask<MadeAccessories>(new Worker(new URL('./accessories/accessoryWorker.ts', import.meta.url), { type: 'module' }), 'making the glasses and jewellery'),
  ])
  return { head, hair, outfit, accessories }
}

export const openWorkshop = shareWork(buildParts)
