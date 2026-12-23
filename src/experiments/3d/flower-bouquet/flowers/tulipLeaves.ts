import { mixRgb, rgb, varyRgb } from '../engine/colour'
import type { FlowerModel } from '../engine/flowerModel'
import { form, pose, skin } from '../engine/petalSpec'
import type { PetalSpec } from '../engine/petalSpec'
import type { Random } from '../engine/random'

const BLUE_GREEN = rgb('#5a7560')
const FRESH_GREEN = rgb('#769263')
const WAXY_BLOOM = rgb('#a3b7a0')
const PALE_SHEATH = rgb('#b3c48f')
const FULL_TURN = Math.PI * 2

function strapBlade(random: Random, heading: number, index: number, bladeCount: number): PetalSpec {
  const reach = random.between(0.86, 0.98) - index * 0.09
  const body = varyRgb(mixRgb(BLUE_GREEN, FRESH_GREEN, random.between(0, 0.35)), random, 0.06)
  const lean = random.between(0.06, 0.16)
  const bend = random.between(0.35, 0.85)
  return {
    azimuth: heading + (index / bladeCount) * FULL_TURN + random.around(0, 0.3),
    opensAt: index * 0.06,
    opensFor: 0.8,
    seed: random.next() * 10,
    bud: pose({ lean: 0.06, bend: 0.05, cup: 1.7, radius: 0.022, height: index * 0.02, scale: 0.86, ruffle: 0.3 }),
    open: pose({
      lean,
      bend,
      tipCurl: random.between(0.4, 1.3),
      cup: random.between(0.75, 1),
      radius: 0.022,
      height: index * 0.02,
      twist: random.around(0, 0.7),
    }),
    form: form({
      length: reach,
      halfWidth: random.between(0.08, 0.1),
      claw: 0.42,
      widest: random.between(0.36, 0.46),
      taper: 0.995,
      point: 0.5,
      tipRound: 0,
      ruffleDepth: random.between(0.006, 0.014),
      ruffleCount: random.between(2, 3),
      unevenness: 0.012,
      crease: 0.22,
      skew: random.around(0, 0.1),
    }),
    skin: skin({
      base: PALE_SHEATH,
      body,
      edge: mixRgb(body, WAXY_BLOOM, 0.5),
      back: varyRgb(WAXY_BLOOM, random, 0.05),
      baseReach: 0.22,
      edgeWidth: 0.1,
      translucency: 0.4,
      gloss: 0.3,
      sheen: 0.6,
      veinStrength: 0.4,
      veinCount: 15,
    }),
    detail: 'fine',
  }
}

export function buildTulipLeaves(random: Random): FlowerModel {
  const bladeCount = random.pick([2, 3, 3])
  const heading = random.between(0, FULL_TURN)
  return {
    petals: Array.from({ length: bladeCount }, (_, index) => strapBlade(random, heading, index, bladeCount)),
    solids: [],
    dew: [],
    touchRadius: 0,
    touchHeight: 0.45,
  }
}
