import { CylinderGeometry } from 'three'
import { mixRgb, rgb, varyRgb } from '../engine/colour'
import type { Rgb } from '../engine/colour'
import type { FlowerModel } from '../engine/flowerModel'
import { form, pose, skin } from '../engine/petalSpec'
import type { PetalSpec } from '../engine/petalSpec'
import type { Random } from '../engine/random'

const GOLDEN_ANGLE = 2.399963
const HEART_START = 0.6

export interface RosePalette {
  heart: Rgb
  body: Rgb
  edge: Rgb
  base: Rgb
}

export const APRICOT_ROSE: RosePalette = {
  heart: rgb('#e4835a'),
  body: rgb('#f2b193'),
  edge: rgb('#f9d9c8'),
  base: rgb('#edb873'),
}

function blend(from: number, to: number, share: number) {
  return from + (to - from) * share
}

export function buildRose(random: Random, palette: RosePalette = APRICOT_ROSE): FlowerModel {
  const petalCount = 44
  const petals: PetalSpec[] = []
  for (let index = 0; index < petalCount; index++) {
    const inward = index / (petalCount - 1)
    const depth = Math.pow(inward, 0.8)
    const isGuard = index < 6
    const isHeart = inward > HEART_START
    const middleShare = Math.min(1, Math.max(0, (inward - 0.24) / (HEART_START - 0.24)))
    const heartShare = Math.max(0, (inward - HEART_START) / (1 - HEART_START))
    const body = mixRgb(palette.body, palette.heart, Math.pow(inward, 1.4) * 0.9)
    petals.push({
      azimuth: index * GOLDEN_ANGLE + random.around(0, 0.16),
      opensAt: blend(0, 0.42, inward),
      opensFor: blend(0.55, 0.5, inward),
      seed: random.next() * 10,
      bud: pose({
        lean: blend(0.32, 0.08, depth),
        bend: blend(-0.5, -0.3, depth),
        tipCurl: blend(-0.1, -0.1, depth),
        cup: 1.6,
        edgeRoll: isGuard ? 0.5 : 0.15,
        radius: blend(0.1, 0.01, Math.pow(inward, 0.9)),
        height: blend(0, 0.05, depth),
        scale: blend(0.84, 0.74, depth),
        wrap: 1,
        swirl: 0.12,
        ruffle: 0.3,
      }),
      open: isHeart ? pose({
        lean: blend(0.3, 0.02, heartShare) + random.around(0, 0.04),
        bend: blend(-0.75, -0.35, heartShare),
        tipCurl: blend(0.35, 0.1, heartShare),
        edgeRoll: random.between(0.2, 0.5),
        radius: blend(0.1, 0.012, heartShare),
        height: blend(0.03, 0.07, heartShare),
        wrap: 1,
        swirl: random.between(0.22, 0.34),
        ruffle: blend(0.7, 0.3, heartShare),
      }) : pose({
        lean: blend(1.28, 0.02, Math.pow(depth, 0.72)) + random.around(0, 0.1),
        bend: blend(-0.35, -0.42, depth) + random.around(0, 0.12),
        tipCurl: isGuard ? random.between(0.45, 0.85) : blend(0.5, 0.05, depth) + random.around(0, 0.12),
        cup: blend(0.62, 1.35, depth) + random.around(0, 0.12),
        edgeRoll: isGuard ? random.between(0.8, 1.3) : blend(0.95, 0.35, middleShare),
        radius: blend(0.085, 0.1, middleShare) * random.around(1, 0.14),
        height: blend(-0.03, 0.05, depth),
        scale: 1,
        wrap: blend(0.08, 0.85, middleShare),
        swirl: random.around(blend(0.1, 0.24, middleShare), 0.05),
        twist: random.around(0, 0.18),
      }),
      form: form({
        length: blend(0.5, 0.27, depth) * random.around(1, 0.06),
        halfWidth: blend(0.29, 0.165, depth) * random.around(1, 0.08) * (1 - heartShare * 0.4),
        claw: 0.32,
        widest: 0.64,
        taper: random.between(0.985, 1),
        tipRound: random.between(0.06, 0.12),
        notch: random.between(0, 0.09),
        ruffleDepth: blend(0.032, 0.028, depth),
        ruffleCount: random.between(1.6, 2.8),
        unevenness: random.between(0.02, 0.05),
        crease: random.around(0, 0.05),
        skew: random.around(0, 0.08),
      }),
      skin: skin({
        base: varyRgb(palette.base, random, 0.05),
        body: varyRgb(body, random, 0.06),
        edge: varyRgb(mixRgb(palette.edge, body, inward * 0.45), random, 0.04),
        back: varyRgb(mixRgb(palette.edge, palette.body, 0.35), random, 0.05),
        baseReach: 0.42,
        edgeWidth: random.between(0.16, 0.42),
        translucency: 0.75,
        gloss: 0.22,
        sheen: 0.5,
        veinStrength: 0.4,
        veinCount: 10,
      }),
      detail: isGuard ? 'broad' : depth < 0.6 ? 'fine' : 'medium',
    })
  }
  const sepalGreen = rgb('#6d8a4a')
  for (let index = 0; index < 5; index++) {
    petals.push({
      azimuth: (index / 5) * Math.PI * 2 + random.around(0, 0.1),
      opensAt: 0,
      opensFor: 0.5,
      seed: random.next() * 10,
      bud: pose({ lean: 0.62, bend: -0.7, cup: 0.7, radius: 0.075, height: -0.05, wrap: 0.8 }),
      open: pose({ lean: 1.9, bend: 0.5, tipCurl: 0.4, cup: 0.4, radius: 0.05, height: -0.04, twist: random.around(0, 0.4) }),
      form: form({ length: 0.25, halfWidth: 0.045, claw: 0.7, widest: 0.25, taper: 1, point: 1, tipRound: 0, ruffleDepth: 0 }),
      skin: skin({
        base: sepalGreen, body: sepalGreen, edge: rgb('#8fa866'), back: rgb('#9db080'),
        translucency: 0.4, leafVeins: 1, veinCount: 7,
      }),
      detail: 'medium',
    })
  }
  const receptacle = new CylinderGeometry(0.082, 0.03, 0.12, 14, 3).translate(0, -0.09, 0)
  const dew = [0, 1].flatMap((cluster) => {
    const petal = random.pick([0, 1, 2, 3, 4, 5, 7, 8])
    const across = random.around(0, 0.45)
    const along = random.between(0.55, 0.82)
    return Array.from({ length: 3 + cluster }, (_, index) => ({
      petal,
      across: across + random.around(0, 0.2),
      along: along + random.around(0, 0.1),
      size: index === 0 ? random.between(0.012, 0.016) : random.between(0.004, 0.009),
    }))
  })
  return {
    petals,
    solids: [
      { geometry: receptacle, colour: sepalGreen, finish: 'stem', translucency: 0.1, gloss: 0.3, sheen: 0.2 },
    ],
    dew,
    touchRadius: 0.42,
    touchHeight: 0.18,
  }
}
