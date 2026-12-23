import { CylinderGeometry, SphereGeometry } from 'three'
import { mixRgb, rgb, varyRgb } from '../engine/colour'
import type { Rgb } from '../engine/colour'
import type { FlowerModel, SolidPart } from '../engine/flowerModel'
import { form, pose, skin } from '../engine/petalSpec'
import type { PetalSpec } from '../engine/petalSpec'
import type { Random } from '../engine/random'
import { spineToward } from '../engine/spine'
import { poseOnSphere } from './peony'

export interface RanunculusPalette {
  heart: Rgb
  body: Rgb
  edge: Rgb
  outerEdge: Rgb
  base: Rgb
  back: Rgb
  button: Rgb
  sepal: Rgb
}

export const CREAM_RANUNCULUS: RanunculusPalette = {
  heart: rgb('#d3d794'),
  body: rgb('#fff0e2'),
  edge: rgb('#fffaf2'),
  outerEdge: rgb('#f3b5aa'),
  base: rgb('#fcdcc2'),
  back: rgb('#fff3e8'),
  button: rgb('#b4c07a'),
  sepal: rgb('#8a9f5c'),
}

export const BURGUNDY_RANUNCULUS: RanunculusPalette = {
  heart: rgb('#4e1020'),
  body: rgb('#5a1327'),
  edge: rgb('#9a434e'),
  outerEdge: rgb('#a14a52'),
  base: rgb('#420d1c'),
  back: rgb('#6c1f33'),
  button: rgb('#47502a'),
  sepal: rgb('#7f9455'),
}

const GOLDEN_ANGLE = 2.399963
const PETAL_COUNT = 74
const FINE_DETAIL_COUNT = 5
const TINY_PETALS_FROM = 51
const SEPAL_COUNT = 5
const BUD_CENTRE = 0.1
const OUTER_SHELL = 0.118
const INNER_SHELL = 0.02
const VISIBLE_SHELL_COUNT = 9
const VISIBLE_SHELL_STEP = 0.0046
const SEPAL_SHELL = 0.1235

function blend(from: number, to: number, share: number) {
  return from + (to - from) * share
}

function budShellRadius(index: number) {
  const visibleDepth = Math.min(index, VISIBLE_SHELL_COUNT) * VISIBLE_SHELL_STEP
  const hiddenShare = Math.max(0, index - VISIBLE_SHELL_COUNT) / (PETAL_COUNT - 1 - VISIBLE_SHELL_COUNT)
  return blend(OUTER_SHELL - visibleDepth, INNER_SHELL, hiddenShare)
}

function cupPetal(random: Random, palette: RanunculusPalette, index: number): PetalSpec {
  const inward = index / (PETAL_COUNT - 1)
  const outward = 1 - inward
  const flare = Math.max(0, 1 - inward / 0.32)
  const tipRadius = blend(0.004, 0.275, Math.pow(outward, 0.95)) + flare * 0.068 + random.around(0, 0.004)
  const tipHeight = blend(0.235, 0.17, Math.pow(outward, 1.5)) - flare * 0.09 + random.around(0, 0.006)
  const bend = blend(-1.95, -1.3, outward) + flare * 0.85 + random.around(0, 0.06)
  const tipCurl = blend(-0.25, 0.05, outward) + flare * random.between(0.1, 0.5)
  const baseRadius = blend(0.012, 0.035, outward)
  const baseHeight = blend(0.05, 0, Math.pow(outward, 0.6))
  const { lean, length } = spineToward({ tipRadius, tipHeight, baseRadius, baseHeight, bend, tipCurl })
  const bellyRadius = Math.max(tipRadius, 0.045)
  const shellRadius = budShellRadius(index)
  const isTiny = index >= TINY_PETALS_FROM
  const isOutermost = index < FINE_DETAIL_COUNT
  const halfWidth = blend(1.85, 0.435, Math.pow(outward, 0.5)) * bellyRadius * random.around(1, 0.06)
  const body = mixRgb(palette.body, palette.heart, Math.pow(inward, 5))
  const greening = Math.pow(inward, 6)
  const back = mixRgb(mixRgb(palette.back, palette.heart, greening * 0.8), palette.outerEdge, isOutermost ? 0.22 : 0)
  const edge = mixRgb(mixRgb(palette.edge, palette.outerEdge, Math.max(0, 1 - inward / 0.5)), palette.heart, greening * 0.6)
  return {
    azimuth: index * GOLDEN_ANGLE + random.around(0, 0.12),
    opensAt: blend(0, 0.36, inward),
    opensFor: 0.62,
    seed: random.next() * 10,
    bud: poseOnSphere({
      shellRadius, length, halfWidth, centreHeight: BUD_CENTRE, baseRadius: Math.min(0.02, shellRadius * 0.5),
    }),
    open: pose({
      lean,
      bend,
      tipCurl,
      cup: blend(1, 0.6, flare),
      edgeRoll: flare ** 3 * random.between(0.2, 0.7),
      radius: baseRadius,
      height: baseHeight,
      wrap: blend(1, 0.82, flare),
      swirl: Math.min(0.1, 0.009 / halfWidth),
      twist: random.around(0, 0.03),
    }),
    form: form({
      length,
      halfWidth,
      claw: 0.27,
      widest: 0.68,
      taper: isTiny ? 0.88 : random.between(0.92, 0.96),
      tipRound: random.between(0.01, 0.035),
      notch: random.between(0, 0.04),
      ruffleDepth: blend(0.002, 0.011, outward),
      ruffleCount: random.between(1.4, 2.4),
      unevenness: 0.0015,
      skew: random.around(0, 0.05),
    }),
    skin: skin({
      base: varyRgb(palette.base, random, 0.04),
      body: varyRgb(body, random, 0.04),
      edge: varyRgb(edge, random, 0.03),
      back: varyRgb(back, random, 0.03),
      baseReach: 0.5,
      edgeWidth: random.between(0.12, 0.28),
      translucency: 0.85,
      gloss: 0.26,
      sheen: 0.4,
      veinStrength: 0.25,
      veinCount: 12,
    }),
    detail: isTiny ? 'small' : isOutermost ? 'fine' : 'medium',
  }
}

function sepalPetal(random: Random, palette: RanunculusPalette, index: number): PetalSpec {
  const length = random.between(0.12, 0.15)
  const halfWidth = 0.036
  return {
    azimuth: (index / SEPAL_COUNT) * Math.PI * 2 + random.around(0, 0.14),
    opensAt: 0,
    opensFor: 0.5,
    seed: random.next() * 10,
    bud: poseOnSphere({
      shellRadius: SEPAL_SHELL, length, halfWidth, centreHeight: BUD_CENTRE, baseRadius: 0.022, scale: 1,
    }),
    open: pose({
      lean: random.between(1.6, 1.85),
      bend: random.between(0.2, 0.7),
      cup: 0.5,
      radius: 0.022,
      height: -0.012,
      twist: random.around(0, 0.3),
    }),
    form: form({
      length, halfWidth, claw: 0.7, widest: 0.4, taper: 1, point: 0.6,
      tipRound: 0, ruffleDepth: 0.004,
    }),
    skin: skin({
      base: palette.sepal,
      body: varyRgb(palette.sepal, random, 0.08),
      edge: mixRgb(palette.sepal, palette.body, 0.4),
      back: mixRgb(palette.sepal, rgb('#c3cda0'), 0.4),
      translucency: 0.5,
      leafVeins: 1,
      veinCount: 6,
    }),
    detail: 'small',
  }
}

function centreAndNeck(palette: RanunculusPalette): SolidPart[] {
  return [
    {
      geometry: new SphereGeometry(0.022, 10, 6).translate(0, 0.205, 0),
      colour: palette.button,
      budPosition: (position) => position.multiplyScalar(0.5),
      finish: 'stem',
      translucency: 0.2,
      gloss: 0.25,
      sheen: 0.3,
    },
    {
      geometry: new CylinderGeometry(0.034, 0.018, 0.1, 12, 4).translate(0, -0.045, 0),
      colour: palette.sepal,
      finish: 'stem',
      translucency: 0.15,
      gloss: 0.3,
      sheen: 0.2,
    },
  ]
}

export function buildRanunculus(random: Random, palette: RanunculusPalette = CREAM_RANUNCULUS): FlowerModel {
  const petals = [
    ...Array.from({ length: PETAL_COUNT }, (_, index) => cupPetal(random, palette, index)),
    ...Array.from({ length: SEPAL_COUNT }, (_, index) => sepalPetal(random, palette, index)),
  ]
  return {
    petals,
    solids: centreAndNeck(palette),
    dew: [],
    touchRadius: 0.33,
    touchHeight: 0.12,
  }
}
