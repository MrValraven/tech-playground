import { Vector3 } from 'three'
import { arrangeBouquet, BLOOM_KINDS } from '../arranging/arrangement'
import { createCardFace } from '../arranging/cardFace'
import { BouquetLife } from '../arranging/life'
import { createLoosePetals } from '../arranging/loosePetals'
import { Stage } from '../engine/stage'

export function createBouquetStage(shadowSize: number) {
  const arranged = arrangeBouquet()
  const flowers = [...arranged, ...createLoosePetals(arranged, BLOOM_KINDS)]
  const stage = new Stage({
    flowers,
    centre: new Vector3(0, 2, 0),
    reach: 2.75,
    shadowSize,
    cardFace: createCardFace(),
    hasGround: true,
  })
  return { stage, life: new BouquetLife(flowers, stage.blooms) }
}
