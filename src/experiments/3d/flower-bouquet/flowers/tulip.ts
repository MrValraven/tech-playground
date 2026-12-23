import { LatheGeometry, Matrix4, Vector2, Vector3 } from 'three'
import { mixRgb, rgb, varyRgb } from '../engine/colour'
import type { Rgb } from '../engine/colour'
import type { FlowerModel, SolidPart } from '../engine/flowerModel'
import { form, pose, skin } from '../engine/petalSpec'
import type { PetalPose, PetalSkin, PetalSpec } from '../engine/petalSpec'
import type { Random } from '../engine/random'
import { spineToward } from '../engine/spine'
import type { SpineTarget } from '../engine/spine'
import { FloretMesh } from './floretMesh'

export interface TulipPalette {
  base: Rgb
  outerBase: Rgb
  body: Rgb
  flush: Rgb
  margin: Rgb
  back: Rgb
}

export const PINK_TULIP: TulipPalette = {
  base: rgb('#f1ecc4'),
  outerBase: rgb('#b7c284'),
  body: rgb('#d04a68'),
  flush: rgb('#bd3657'),
  margin: rgb('#f5c3c2'),
  back: rgb('#d65573'),
}

export const BUTTER_TULIP: TulipPalette = {
  base: rgb('#e9e6a4'),
  outerBase: rgb('#bac87e'),
  body: rgb('#fae39c'),
  flush: rgb('#f5bd82'),
  margin: rgb('#fdf2cf'),
  back: rgb('#fbe6ae'),
}

const FULL_TURN = Math.PI * 2
const WHORL_SIZE = 3
const STAMEN_COUNT = 6
const BASE_RADIUS = 0.033
const BASE_LAYER_GAP = 0.004
const OPEN_LAYER_GAP = 0.004
const TEPAL_DELAY = 0.012
const INNER_WHORL_DELAY = 0.12
const OPENING_SPAN = 0.82
const BUD_HEART = 0.17
const WORKING_SCALE = 4
const INSIDE_FACING_STAND = new Matrix4().makeScale(1 / WORKING_SCALE, 1 / WORKING_SCALE, 1 / WORKING_SCALE)
const OUTSIDE_FACING_STAND = new Matrix4().makeScale(1 / WORKING_SCALE, 1 / WORKING_SCALE, -1 / WORKING_SCALE)

const NECK_GREEN = rgb('#a3b679')
const STEM_GREEN = rgb('#86a062')
const PISTIL_GREEN = rgb('#a9bd6a')
const STIGMA_CREAM = rgb('#e6e0a0')
const FILAMENT_PLUM = rgb('#3d2438')
const ANTHER_INK = rgb('#2b1d35')

interface CupCharacter {
  height: number
  tipRadius: number
  bend: number
  heading: number
  pointiness: number
  looseness: number
}

interface TepalPlacement {
  azimuth: number
  layer: number
  openness: number
  halfWidth: number
  crease: number
}

function chooseCharacter(random: Random): CupCharacter {
  return {
    height: random.between(0.53, 0.6),
    tipRadius: random.between(0.145, 0.195),
    bend: random.between(-2.6, -2.35),
    heading: random.between(0, FULL_TURN),
    pointiness: random.between(0.36, 0.52),
    looseness: random.between(0.75, 1.35),
  }
}

function placeTepals(random: Random, { heading, looseness }: CupCharacter): TepalPlacement[] {
  const opennessOf = (low: number, high: number) =>
    Array.from({ length: WHORL_SIZE }, () => random.between(low, high)).sort((first, second) => second - first)
  const opennesses = [...opennessOf(0.45 * looseness, 1.2 * looseness), ...opennessOf(-0.1, 0.25)]
  const direction = random.pick([-1, 1])
  return opennesses.map((openness, layer) => {
    const isOuter = layer < WHORL_SIZE
    const slot = (layer % WHORL_SIZE) + (isOuter ? 0 : 0.5)
    return {
      azimuth: heading + direction * (slot / WHORL_SIZE) * FULL_TURN + random.around(0, 0.06),
      layer,
      openness,
      halfWidth: (isOuter ? 0.24 : 0.23) * random.around(1, 0.04),
      crease: isOuter ? random.between(-0.016, -0.008) : random.between(0.015, 0.03),
    }
  })
}

function openCurve({ height, tipRadius, bend }: CupCharacter, { layer, openness }: TepalPlacement): SpineTarget {
  return {
    tipRadius: tipRadius + openness * 0.06 - layer * OPEN_LAYER_GAP,
    tipHeight: height - openness * 0.03,
    baseRadius: BASE_RADIUS,
    baseHeight: layer * BASE_LAYER_GAP,
    bend,
    tipCurl: 1 + openness * 0.32,
  }
}

function budCurve({ height }: CupCharacter): SpineTarget {
  return {
    tipRadius: 0.003,
    tipHeight: height * 0.8,
    baseRadius: BASE_RADIUS,
    baseHeight: 0,
    bend: -1.4,
    tipCurl: -0.35,
  }
}

function budLayerScale(layer: number) {
  return 1 - layer * 0.036 - (layer < WHORL_SIZE ? 0 : 0.015)
}

function closedPose(target: SpineTarget, layerScale: number, openLength: number): PetalPose {
  const { lean, length } = spineToward(target)
  return pose({
    lean,
    bend: target.bend,
    tipCurl: target.tipCurl,
    radius: target.baseRadius * layerScale * WORKING_SCALE,
    height: (BUD_HEART + (target.baseHeight - BUD_HEART) * layerScale) * WORKING_SCALE,
    scale: (length * layerScale) / openLength,
    wrap: 1,
    ruffle: 0,
  })
}

function openedPose(target: SpineTarget, edgeRoll: number): PetalPose {
  return pose({
    lean: spineToward(target).lean,
    bend: target.bend,
    tipCurl: target.tipCurl,
    edgeRoll,
    radius: target.baseRadius * WORKING_SCALE,
    height: target.baseHeight * WORKING_SCALE,
    wrap: 1,
  })
}

function tepalSkin(random: Random, palette: TulipPalette, isOuter: boolean): PetalSkin {
  const inside = varyRgb(mixRgb(palette.body, palette.flush, random.between(0, 0.45)), random, 0.04)
  const outside = varyRgb(mixRgb(palette.back, palette.flush, random.between(0, 0.35)), random, 0.04)
  return skin({
    base: varyRgb(isOuter ? palette.outerBase : palette.base, random, 0.03),
    body: isOuter ? mixRgb(inside, outside, 0.6) : inside,
    edge: varyRgb(isOuter ? mixRgb(palette.margin, outside, 0.28) : palette.margin, random, 0.03),
    back: isOuter ? inside : outside,
    baseReach: isOuter ? random.between(0.34, 0.46) : random.between(0.26, 0.36),
    edgeWidth: random.between(0.24, 0.42),
    translucency: 0.95,
    gloss: 0.42,
    sheen: 0.55,
    veinStrength: 0.36,
    veinCount: 16,
  })
}

function cupTepal(random: Random, palette: TulipPalette, character: CupCharacter, placement: TepalPlacement): PetalSpec {
  const { azimuth, layer, openness, halfWidth, crease } = placement
  const isOuter = layer < WHORL_SIZE
  const openTarget = openCurve(character, placement)
  const { length } = spineToward(openTarget)
  return {
    azimuth: isOuter ? -azimuth : azimuth,
    opensAt: layer * TEPAL_DELAY + (isOuter ? 0 : INNER_WHORL_DELAY),
    opensFor: OPENING_SPAN,
    seed: random.next() * 10,
    stand: isOuter ? OUTSIDE_FACING_STAND : INSIDE_FACING_STAND,
    bud: closedPose(budCurve(character), budLayerScale(layer), length),
    open: openedPose(openTarget, Math.max(0, openness - 0.4) * 0.5),
    form: form({
      length: length * WORKING_SCALE,
      halfWidth: halfWidth * WORKING_SCALE,
      claw: isOuter ? 0.35 : 0.42,
      widest: random.between(0.54, 0.6),
      taper: 0.965,
      point: character.pointiness + random.around(0, 0.06),
      tipRound: 0.01,
      notch: random.between(-0.014, 0.004),
      ruffleDepth: random.between(0.003, 0.006) * WORKING_SCALE,
      ruffleCount: random.between(1.2, 2.2),
      unevenness: 0.002 * WORKING_SCALE,
      crease,
      skew: random.around(0, 0.05),
    }),
    skin: tepalSkin(random, palette, isOuter),
    detail: 'broad',
  }
}

function buildPistil(): SolidPart {
  const mesh = new FloretMesh()
  const profile = [
    { height: 0.01, radius: 0.02, lobes: 0 },
    { height: 0.05, radius: 0.026, lobes: 0.12 },
    { height: 0.12, radius: 0.024, lobes: 0.16 },
    { height: 0.165, radius: 0.019, lobes: 0.16 },
    { height: 0.178, radius: 0.03, lobes: 0.42 },
    { height: 0.19, radius: 0.036, lobes: 0.5 },
    { height: 0.2, radius: 0.026, lobes: 0.5 },
    { height: 0.196, radius: 0, lobes: 0 },
  ]
  const sides = 24
  const lastRow = profile.length - 1
  const pointAt = (row: number, column: number) => {
    const { height, radius, lobes } = profile[Math.min(Math.max(row, 0), lastRow)]
    const around = (column / sides) * FULL_TURN
    const reach = radius * (1 + lobes * Math.cos(around * WHORL_SIZE))
    return new Vector3(Math.cos(around) * reach, height, Math.sin(around) * reach)
  }
  mesh.addGrid(
    lastRow,
    sides,
    (row, column) => {
      const upward = pointAt(row + 1, column).sub(pointAt(row - 1, column))
      const sideways = pointAt(row, column + 1).sub(pointAt(row, column - 1))
      const normal = row === lastRow ? new Vector3(0, 1, 0) : upward.cross(sideways).normalize()
      return { position: pointAt(row, column), normal }
    },
    (row, column) => [column / sides, row / lastRow],
  )
  return {
    geometry: mesh.build(),
    colour: (position) => mixRgb(PISTIL_GREEN, STIGMA_CREAM, position.y > 0.17 ? 0.85 : 0),
    budPosition: (position) => position.multiplyScalar(0.6),
    finish: 'plain',
    translucency: 0.3,
    gloss: 0.3,
    sheen: 0.4,
  }
}

function buildStamens(random: Random, heading: number): SolidPart[] {
  const filaments = new FloretMesh()
  const anthers = new FloretMesh()
  for (let index = 0; index < STAMEN_COUNT; index++) {
    const azimuth = heading + (index / STAMEN_COUNT) * FULL_TURN + random.around(0, 0.12)
    const lean = random.between(0.28, 0.5)
    const reach = random.between(0.1, 0.12)
    const pointAt = (along: number, extraLean = 0) => {
      const angle = lean + extraLean
      const outward = 0.028 + Math.sin(angle) * along
      return new Vector3(Math.cos(azimuth) * outward, 0.02 + Math.cos(angle) * along, Math.sin(azimuth) * outward)
    }
    filaments.addTube(
      [0, 0.5, 1].map((share) => ({ centre: pointAt(reach * share), radius: 0.0065 - share * 0.0035 })),
      6,
    )
    const antherLength = random.between(0.075, 0.09)
    const antherProfile = [
      { share: 0, radius: 0.002 },
      { share: 0.12, radius: 0.009 },
      { share: 0.5, radius: 0.0105 },
      { share: 0.85, radius: 0.008 },
      { share: 1, radius: 0.001 },
    ]
    anthers.addTube(
      antherProfile.map(({ share, radius }) => ({ centre: pointAt(reach - 0.006 + antherLength * share), radius })),
      8,
    )
  }
  const gather = (position: Vector3) => new Vector3(position.x * 0.5, position.y * 0.62, position.z * 0.5)
  return [
    { geometry: filaments.build(), colour: FILAMENT_PLUM, budPosition: gather, finish: 'plain', translucency: 0.1, gloss: 0.3, sheen: 0.4 },
    { geometry: anthers.build(), colour: ANTHER_INK, budPosition: gather, finish: 'plain', translucency: 0, gloss: 0.2, sheen: 0.8 },
  ]
}

function buildNeck(): SolidPart {
  const profile = [
    new Vector2(0.0225, -0.14),
    new Vector2(0.0225, -0.08),
    new Vector2(0.0235, -0.045),
    new Vector2(0.027, -0.02),
    new Vector2(0.0325, -0.003),
    new Vector2(0.03, 0.006),
    new Vector2(0, 0.01),
  ]
  return {
    geometry: new LatheGeometry(profile, 16),
    colour: (position) => mixRgb(STEM_GREEN, NECK_GREEN, Math.min(Math.max((position.y + 0.14) / 0.14, 0), 1)),
    finish: 'stem',
    translucency: 0.2,
    gloss: 0.35,
    sheen: 0.3,
  }
}

export function buildTulip(random: Random, palette: TulipPalette = PINK_TULIP): FlowerModel {
  const character = chooseCharacter(random)
  const placements = placeTepals(random, character)
  return {
    petals: placements.map((placement) => cupTepal(random, palette, character, placement)),
    solids: [buildNeck(), buildPistil(), ...buildStamens(random, character.heading)],
    dew: [],
    touchRadius: 0.3,
    touchHeight: 0.28,
  }
}
