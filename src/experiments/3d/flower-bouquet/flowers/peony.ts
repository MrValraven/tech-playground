import { SphereGeometry } from 'three'
import { mixRgb, rgb, varyRgb } from '../engine/colour'
import type { Rgb } from '../engine/colour'
import type { DewDrop, FlowerModel } from '../engine/flowerModel'
import { form, pose, skin } from '../engine/petalSpec'
import type { PetalSpec } from '../engine/petalSpec'
import type { Random } from '../engine/random'
import { spineToward } from '../engine/spine'

export interface PeonyPalette {
  heart: Rgb
  body: Rgb
  guard: Rgb
  edge: Rgb
  base: Rgb
  sepal: Rgb
}

export const BLUSH_PEONY: PeonyPalette = {
  heart: rgb('#dd7f98'),
  body: rgb('#f3a6b8'),
  guard: rgb('#f3bcc6'),
  edge: rgb('#fff4f3'),
  base: rgb('#d4607f'),
  sepal: rgb('#7c9156'),
}

const GOLDEN_ANGLE = 2.399963
const GUARD_COUNT = 9
const RUFFLE_COUNT = 71
const HEART_SHARE = 0.9
const DEW_CLUSTER_SIZES = [3, 2, 2]
const SEPAL_COUNT = 5
const BUD_CENTRE = 0.15
const GUARD_SHELL = 0.18
const GUARD_SHELL_STEP = 0.0055
const SEPAL_SHELL = 0.188
const BEYOND_POLE = 0.55

function blend(from: number, to: number, share: number) {
  return from + (to - from) * share
}

export interface SphereShell {
  shellRadius: number
  centreHeight: number
  baseRadius: number
  length: number
  halfWidth: number
  scale?: number
}

export function poseOnSphere({ shellRadius, centreHeight, baseRadius, length, halfWidth, scale }: SphereShell) {
  const lean = Math.acos(baseRadius / shellRadius)
  const closingSweep = lean + Math.PI / 2 + BEYOND_POLE
  const size = scale ?? (shellRadius * closingSweep) / length
  return pose({
    lean,
    bend: -(length * size) / shellRadius,
    cup: (halfWidth * size) / shellRadius,
    radius: baseRadius,
    height: centreHeight - shellRadius * Math.sin(lean),
    scale: size,
    ruffle: 0,
  })
}

function closedShell(shellRadius: number, length: number, halfWidth: number) {
  return poseOnSphere({
    shellRadius, length, halfWidth, centreHeight: BUD_CENTRE, baseRadius: Math.min(0.03, shellRadius * 0.5),
  })
}

function guardPetals(random: Random, palette: PeonyPalette): PetalSpec[] {
  return Array.from({ length: GUARD_COUNT }, (_, index) => {
    const isLower = index % 2 === 0
    const layer = isLower ? index / 2 : (index + GUARD_COUNT) / 2
    const bend = random.between(-0.95, -0.5)
    const tipCurl = random.between(0, 0.4)
    const baseRadius = 0.05
    const baseHeight = isLower ? -0.025 : -0.008
    const { lean, length } = spineToward({
      tipRadius: random.between(0.51, 0.56) - (isLower ? 0 : 0.03),
      tipHeight: random.between(0.135, 0.2) + (isLower ? 0 : 0.035),
      baseRadius,
      baseHeight,
      bend,
      tipCurl,
    })
    const halfWidth = length * random.between(0.39, 0.44)
    return {
      azimuth: (index / GUARD_COUNT) * Math.PI * 2 + random.around(0, 0.16),
      opensAt: layer * 0.011,
      opensFor: 0.6,
      seed: random.next() * 10,
      bud: closedShell(GUARD_SHELL - layer * GUARD_SHELL_STEP, length, halfWidth),
      open: pose({
        lean,
        bend,
        tipCurl,
        cup: random.between(0.55, 0.85),
        edgeRoll: random.between(0.15, 0.55),
        radius: baseRadius,
        height: baseHeight,
        swirl: random.around(0.05, 0.06),
        twist: random.around(0, 0.14),
      }),
      form: form({
        length,
        halfWidth,
        claw: 0.34,
        widest: random.between(0.6, 0.68),
        taper: random.between(0.955, 0.975),
        tipRound: random.between(0.035, 0.06),
        notch: random.between(0, 0.045),
        ruffleDepth: random.between(0.012, 0.022),
        ruffleCount: random.between(1.8, 3),
        unevenness: random.between(0.02, 0.04),
        skew: random.around(0, 0.1),
      }),
      skin: skin({
        base: varyRgb(mixRgb(palette.base, palette.body, 0.35), random, 0.05),
        body: varyRgb(palette.guard, random, 0.05),
        edge: varyRgb(mixRgb(palette.edge, palette.guard, random.between(0, 0.45)), random, 0.03),
        back: varyRgb(mixRgb(palette.guard, palette.heart, 0.3), random, 0.06),
        baseReach: 0.5,
        edgeWidth: random.between(0.12, 0.28),
        translucency: 0.75,
        gloss: 0.24,
        sheen: 0.6,
        veinStrength: 0.4,
        veinCount: 12,
      }),
      detail: 'broad',
    }
  })
}

function rufflePetal(random: Random, palette: PeonyPalette, index: number): PetalSpec {
  const inward = (index + 0.5) / RUFFLE_COUNT
  const isHeart = inward > HEART_SHARE
  const polar = isHeart
    ? random.between(0.02, 0.26)
    : Math.acos(blend(0.2, 0.98, Math.pow(inward / HEART_SHARE, 0.85))) + random.around(0, 0.08)
  const isBroad = !isHeart && random.next() < 0.13
  const isFoldingOver = random.next() < 0.35
  const bend = (isFoldingOver ? random.between(-0.9, -0.4) : random.between(-1.55, -0.9)) * (isHeart ? 0.5 : 1)
  const tipCurl = isFoldingOver ? random.between(0.8, 1.5) : random.between(-0.5, 0.3)
  const domeRadius = isHeart
    ? random.between(0.29, 0.38)
    : isFoldingOver ? random.between(0.4, 0.45) : random.between(0.32, 0.42)
  const baseRadius = blend(0.06, 0.02, inward)
  const baseHeight = blend(0.025, 0.06, inward)
  const { lean, length } = spineToward({
    tipRadius: Math.sin(polar) * domeRadius * 0.95,
    tipHeight: 0.095 + Math.cos(polar) * domeRadius,
    baseRadius,
    baseHeight,
    bend,
    tipCurl,
  })
  const body = mixRgb(palette.body, palette.heart, inward * 0.55)
  const halfWidth = isBroad ? random.between(0.13, 0.155) : random.between(0.08, 0.12)
  return {
    azimuth: index * GOLDEN_ANGLE + random.around(0, 0.4),
    opensAt: blend(0.08, 0.36, inward),
    opensFor: 0.6,
    seed: random.next() * 10,
    bud: closedShell(blend(0.13, 0.03, inward), length, halfWidth),
    open: pose({
      lean,
      bend,
      tipCurl,
      cup: random.between(0.45, 0.8),
      edgeRoll: random.between(0, 0.5),
      radius: baseRadius,
      height: baseHeight,
      swirl: random.around(0, 0.1),
      twist: random.around(0, 0.25),
    }),
    form: form({
      length,
      halfWidth,
      claw: random.between(0.22, 0.34),
      widest: random.between(0.72, 0.8),
      taper: random.between(0.94, 0.97),
      tipRound: random.between(0.02, 0.06),
      notch: random.between(0, 0.14),
      ruffleDepth: random.between(0.012, 0.022),
      ruffleCount: random.between(3.6, 6.2),
      unevenness: random.between(0.02, 0.05),
      crease: random.around(0.03, 0.08),
      skew: random.around(0, 0.25),
    }),
    skin: skin({
      base: varyRgb(palette.base, random, 0.06),
      body: varyRgb(body, random, 0.07),
      edge: varyRgb(mixRgb(palette.edge, body, inward * 0.15 + random.between(0, 0.4)), random, 0.03),
      back: varyRgb(mixRgb(palette.edge, body, 0.5), random, 0.05),
      baseReach: 0.62,
      edgeWidth: random.between(0.12, 0.28),
      translucency: 0.8,
      gloss: 0.2,
      sheen: 0.6,
      veinStrength: 0.4,
      veinCount: 9,
    }),
    detail: 'medium',
  }
}

function sepalPetal(random: Random, palette: PeonyPalette, index: number): PetalSpec {
  const length = random.between(0.17, 0.24)
  const halfWidth = random.between(0.065, 0.1)
  return {
    azimuth: (index / SEPAL_COUNT) * Math.PI * 2 + random.around(0, 0.2),
    opensAt: 0,
    opensFor: 0.55,
    seed: random.next() * 10,
    bud: poseOnSphere({
      shellRadius: SEPAL_SHELL + index * 0.002,
      centreHeight: BUD_CENTRE,
      baseRadius: 0.03,
      length,
      halfWidth,
      scale: 1.4,
    }),
    open: pose({
      lean: random.between(1.66, 1.86),
      bend: random.between(-0.2, 0.3),
      cup: 0.6,
      radius: 0.045,
      height: -0.035,
      twist: random.around(0, 0.2),
    }),
    form: form({
      length, halfWidth, claw: 0.6, widest: 0.5, taper: 0.96, point: 0.25,
      tipRound: 0.08, ruffleDepth: 0.006, ruffleCount: 1.6,
    }),
    skin: skin({
      base: palette.sepal,
      body: varyRgb(palette.sepal, random, 0.08),
      edge: varyRgb(mixRgb(palette.sepal, palette.heart, 0.35), random, 0.05),
      back: mixRgb(palette.sepal, rgb('#b9c79a'), 0.35),
      translucency: 0.4,
      leafVeins: 0.6,
      veinCount: 6,
    }),
    detail: 'medium',
  }
}

function clusteredDew(random: Random): DewDrop[] {
  return DEW_CLUSTER_SIZES.flatMap((clusterSize) => {
    const petal = Math.floor(random.between(0, GUARD_COUNT))
    const across = random.around(0, 0.5)
    const along = random.between(0.76, 0.88)
    return Array.from({ length: clusterSize }, (_, index) => ({
      petal,
      across: across + random.around(0, 0.14),
      along: along + random.around(0, 0.05),
      size: index === 0 ? random.between(0.01, 0.014) : random.between(0.004, 0.008),
    }))
  })
}

export function buildPeony(random: Random, palette: PeonyPalette = BLUSH_PEONY): FlowerModel {
  const petals: PetalSpec[] = [
    ...guardPetals(random, palette),
    ...Array.from({ length: RUFFLE_COUNT }, (_, index) => rufflePetal(random, palette, index)),
    ...Array.from({ length: SEPAL_COUNT }, (_, index) => sepalPetal(random, palette, index)),
  ]
  return {
    petals,
    solids: [
      {
        geometry: new SphereGeometry(0.075, 12, 8).scale(1, 0.55, 1).translate(0, -0.02, 0),
        colour: palette.sepal,
        finish: 'stem',
        translucency: 0.1,
        gloss: 0.3,
        sheen: 0.2,
      },
    ],
    dew: clusteredDew(random),
    touchRadius: 0.52,
    touchHeight: 0.24,
  }
}
