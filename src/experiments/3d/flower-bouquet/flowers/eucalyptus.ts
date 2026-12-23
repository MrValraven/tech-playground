import { Vector3 } from 'three'
import { mixRgb, rgb, varyRgb } from '../engine/colour'
import type { FlowerModel } from '../engine/flowerModel'
import { form, pose, skin } from '../engine/petalSpec'
import type { PetalSpec } from '../engine/petalSpec'
import type { Random } from '../engine/random'
import { curveThrough, leafStand, taperedStem } from './foliage'

const LEAF_PAIRS = 10
const YOUNG_LEAF = rgb('#a6b49b')
const GROWN_LEAF = rgb('#6f8577')
const LEAF_BACK = rgb('#a9b8ac')
const LEAF_EDGE = rgb('#c79f8f')
const TWIG = rgb('#9c7d63')

export function buildEucalyptus(random: Random): FlowerModel {
  const reach = random.between(1.0, 1.25)
  const drift = random.between(0.12, 0.3)
  const heading = random.between(0, Math.PI * 2)
  const sideways = new Vector3(Math.cos(heading), 0, Math.sin(heading))
  const twig = curveThrough([
    new Vector3(),
    new Vector3(0, reach * 0.35, 0).addScaledVector(sideways, drift * 0.1),
    new Vector3(0, reach * 0.7, 0).addScaledVector(sideways, drift * 0.5),
    new Vector3(0, reach, 0).addScaledVector(sideways, drift * 1.3),
  ])
  const petals: PetalSpec[] = []
  for (let pair = 0; pair < LEAF_PAIRS; pair++) {
    const share = pair / (LEAF_PAIRS - 1)
    const along = 0.12 + 0.86 * Math.pow(share, 0.9)
    const origin = twig.getPointAt(along)
    const growth = twig.getTangentAt(along)
    const pairTurn = pair * 1.5708 + random.around(0, 0.35)
    const across = new Vector3(Math.cos(pairTurn), 0, Math.sin(pairTurn))
    across.addScaledVector(growth, -across.dot(growth)).normalize()
    for (const side of [1, -1]) {
      const spread = random.around(1.15 - share * 0.55, 0.22)
      const direction = growth
        .clone()
        .multiplyScalar(Math.cos(spread))
        .addScaledVector(across, side * Math.sin(spread))
      const face = growth.clone().add(new Vector3(random.around(0, 0.45), random.around(0, 0.2), random.around(0, 0.45)))
      const size = (0.27 - share * 0.17) * random.around(1, 0.16)
      const body = varyRgb(mixRgb(GROWN_LEAF, YOUNG_LEAF, share * 0.8 + random.around(0, 0.15)), random, 0.1)
      petals.push({
        azimuth: 0,
        opensAt: share * 0.35,
        opensFor: 0.6,
        seed: random.next() * 10,
        stand: leafStand(origin, direction, face, size),
        bud: pose({ lean: -0.5, bend: 0.2, cup: 1.2, scale: 0.72 }),
        open: pose({
          lean: random.around(0.1, 0.16),
          bend: random.around(0.35, 0.3),
          tipCurl: random.around(0, 0.3),
          cup: random.between(0.1, 0.6),
          twist: random.around(0, 0.35),
        }),
        form: form({
          length: 1,
          halfWidth: random.between(0.44, 0.54),
          claw: 0.12,
          widest: random.between(0.46, 0.56),
          taper: 0.99,
          tipRound: 0.02,
          ruffleDepth: 0.025,
          ruffleCount: random.between(1, 2),
          unevenness: 0.05,
          crease: 0.08,
          skew: random.around(0, 0.1),
        }),
        skin: skin({
          base: varyRgb(mixRgb(body, YOUNG_LEAF, 0.4), random, 0.05),
          body,
          edge: mixRgb(body, LEAF_EDGE, random.between(0.1, 0.45)),
          back: varyRgb(LEAF_BACK, random, 0.06),
          edgeWidth: 0.1,
          baseReach: 0.3,
          translucency: 0.32,
          gloss: 0.26,
          sheen: 0.55,
          veinStrength: 0.32,
          veinCount: 5,
          leafVeins: 1,
        }),
        detail: share < 0.55 ? 'medium' : 'small',
      })
    }
  }
  return {
    petals,
    solids: [taperedStem(twig, 18, 0.014, 0.005, TWIG)],
    dew: [],
    touchRadius: 0,
    touchHeight: reach * 0.6,
  }
}
