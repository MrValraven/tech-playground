import { Group } from 'three'
import type { Vector3 } from 'three'
import type { Physique } from '../../../alfama-tram/people/physique'
import type { LeadName } from '../looks'
import type { Bones } from './bones'
import { knitCardigan } from './celeste/cardigan'
import { createCelesteShapes } from './celeste/celesteShapes'
import { DRESS, sewBodice } from './celeste/bodice'
import { pullOnStockings } from './celeste/stockings'
import { createSkirt } from './cloth/skirt'
import type { Skirt } from './cloth/skirt'
import type { Seat } from './cloth/skirtMotion'
import { celestePlan } from '../face/plans/celeste'
import { gracaPlan } from '../face/plans/graca'
import { modelHands } from '../hands/handMesh'
import type { HandTones } from '../hands/handMesh'
import { createGracaShapes } from './graca/gracaShapes'
import { tailorJacket } from './graca/jacket'
import { sewBlouse } from './graca/blouse'
import { tailorTrousers } from './graca/trousers'
import { measureNeck } from './neckFit'
import { makeShoes } from './shoes'
import { GarmentMesh } from './tailoring/garmentMesh'
import type { TorsoShape } from './tailoring/torsoShape'
import { createTouchable } from './touchable'
import { createWornMesh } from './wornMesh'

const HAND_TONES: Record<LeadName, HandTones> = {
  celeste: { skin: celestePlan.tones.skin, palm: '#dda98a', warm: celestePlan.tones.warm, nail: '#dba088', boniness: 1 },
  graca: { skin: gracaPlan.tones.skin, palm: '#b98a72', warm: gracaPlan.tones.warm, nail: '#a97762', boniness: 0.35 },
}

export function createWardrobe(name: LeadName, physique: Physique, bones: Bones) {
  const garments = new GarmentMesh()
  let skirt: Skirt | null = null
  let outermost: TorsoShape
  const tones = HAND_TONES[name]
  modelHands(garments, physique, tones)
  if (name === 'celeste') {
    const shapes = createCelesteShapes(physique, measureNeck(physique, celestePlan))
    sewBodice(garments, physique, shapes)
    knitCardigan(garments, physique, shapes)
    pullOnStockings(garments, physique)
    outermost = shapes.cardigan
    skirt = createSkirt(physique, shapes.bodice, DRESS)
  } else {
    const shapes = createGracaShapes(physique, measureNeck(physique, gracaPlan))
    sewBlouse(garments, physique, shapes)
    tailorJacket(garments, physique, shapes)
    tailorTrousers(garments, physique)
    outermost = shapes.jacket
  }
  makeShoes(garments, physique, name)
  const worn = createWornMesh(garments, physique, bones, tones.boniness)
  const group = new Group()
  group.add(worn.mesh)
  if (skirt) {
    skirt.mesh.geometry.boundingSphere = worn.surrounding
    group.add(skirt.mesh)
  }

  return {
    group,
    surface: createTouchable(physique, outermost, bones),
    motion: skirt?.motion ?? null,
    reset: () => skirt?.motion.reset(),
    replace: () => skirt?.motion.replace(),
    carry: (offset: Vector3) => skirt?.motion.carry(offset),
    setWind: (wind: Vector3) => skirt?.motion.wind.copy(wind),
    advance: (seat: Seat | null, frameTime: number) => skirt?.motion.advance(bones, seat, frameTime),
    show() {
      worn.show()
      skirt?.show()
    },
    dispose() {
      worn.dispose()
      skirt?.dispose()
    },
  }
}
