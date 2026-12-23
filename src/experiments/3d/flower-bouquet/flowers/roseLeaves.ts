import { Vector3 } from 'three'
import { mixRgb, rgb, varyRgb } from '../engine/colour'
import type { FlowerModel } from '../engine/flowerModel'
import { form, pose, skin } from '../engine/petalSpec'
import type { PetalSpec } from '../engine/petalSpec'
import type { Random } from '../engine/random'
import { curveThrough, leafStand, taperedStem } from './foliage'

const DEEP_LEAF = rgb('#344a2d')
const FRESH_LEAF = rgb('#5d7342')
const LEAF_BACK = rgb('#8ea27a')
const RED_EDGE = rgb('#7c4a3a')
const STALK = rgb('#6f7f48')

export function buildRoseLeaves(random: Random): FlowerModel {
  const reach = random.between(0.55, 0.7)
  const bow = random.around(0, 0.12)
  const stalk = curveThrough([
    new Vector3(),
    new Vector3(bow * 0.4, reach * 0.5, 0.03),
    new Vector3(bow, reach, -0.06),
  ])
  const leaflets = [
    { along: 0.99, side: 0, size: 0.44 },
    { along: 0.68, side: 1, size: 0.37 },
    { along: 0.66, side: -1, size: 0.37 },
    { along: 0.36, side: 1, size: 0.29 },
    { along: 0.33, side: -1, size: 0.29 },
  ]
  const petals: PetalSpec[] = leaflets.map(({ along, side, size }, index) => {
    const growth = stalk.getTangentAt(along)
    const direction = growth.clone().add(new Vector3(side * random.between(0.9, 1.3), 0, random.around(0, 0.2)))
    const face = new Vector3(random.around(0, 0.25), random.around(0, 0.15), 1)
    const body = varyRgb(mixRgb(DEEP_LEAF, FRESH_LEAF, random.between(0, 0.5)), random, 0.1)
    return {
      azimuth: 0,
      opensAt: 0.05 * index,
      opensFor: 0.6,
      seed: random.next() * 10,
      stand: leafStand(stalk.getPointAt(along), direction, face, size * random.around(1, 0.1)),
      bud: pose({ lean: 0, bend: -0.2, cup: 1.4, scale: 0.8 }),
      open: pose({
        lean: random.around(0.1, 0.1),
        bend: random.between(0.2, 0.7),
        tipCurl: random.between(0, 0.5),
        cup: random.between(0.2, 0.5),
        twist: random.around(0, 0.3),
      }),
      form: form({
        length: 1,
        halfWidth: random.between(0.29, 0.34),
        claw: 0.2,
        widest: 0.42,
        taper: 1,
        point: 0.62,
        tipRound: 0,
        ruffleDepth: 0.035,
        ruffleCount: random.between(3, 5),
        unevenness: 0.05,
        crease: 0.22,
      }),
      skin: skin({
        base: mixRgb(body, FRESH_LEAF, 0.5),
        body,
        edge: mixRgb(body, RED_EDGE, random.between(0.1, 0.4)),
        back: varyRgb(LEAF_BACK, random, 0.06),
        edgeWidth: 0.08,
        translucency: 0.42,
        gloss: 0.38,
        sheen: 0.25,
        veinStrength: 0.34,
        veinCount: 9,
        leafVeins: 1,
      }),
      detail: 'fine',
    }
  })
  return {
    petals,
    solids: [taperedStem(stalk, 10, 0.013, 0.006, STALK)],
    dew: [],
    touchRadius: 0,
    touchHeight: reach * 0.6,
  }
}
