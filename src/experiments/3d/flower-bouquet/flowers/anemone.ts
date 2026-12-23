import { CylinderGeometry, Vector3 } from 'three'
import { mixRgb, rgb, varyRgb } from '../engine/colour'
import type { DewDrop, FlowerModel, SolidPart } from '../engine/flowerModel'
import { form, pose, skin } from '../engine/petalSpec'
import type { PetalSpec } from '../engine/petalSpec'
import type { Random } from '../engine/random'
import { FloretMesh, perpendicularTo } from './floretMesh'

const GOLDEN_ANGLE = 2.399963
const FULL_TURN = Math.PI * 2

const WHITE = rgb('#f0e9e1')
const EDGE_WHITE = rgb('#fcf8f0')
const LILAC_FLUSH = rgb('#bdb0cc')
const SHADED_BACK = rgb('#eae1df')
const INK = rgb('#0e0e1d')
const INK_SHEEN = rgb('#2b2b4a')
const FILAMENT_INK = rgb('#17152a')
const ANTHER_INK = rgb('#18182c')
const RUFF_GREEN = rgb('#56763f')
const RUFF_TIP = rgb('#86a05c')

const BUTTON_RADIUS = 0.07
const BUTTON_BASE = 0.03
const BUTTON_RISE = 0.062

const BUD_SPHERE_RADIUS = 0.106
const BUD_BASE_RADIUS = 0.045
const BUD_TIP_OVERLAP = 0.2
const BUD_SHELL_STEP = 0.028
const BUD_BASE_ANGLE = Math.asin(BUD_BASE_RADIUS / BUD_SPHERE_RADIUS)
const BUD_ARC = Math.PI - BUD_BASE_ANGLE + BUD_TIP_OVERLAP
const BUD_LENGTH = BUD_SPHERE_RADIUS * BUD_ARC

function buildTepals(random: Random): PetalSpec[] {
  const tepalCount = random.pick([10, 10, 11])
  const outerCount = Math.ceil(tepalCount / 2)
  const innerCount = tepalCount - outerCount
  return Array.from({ length: tepalCount }, (_, index) => {
    const isOuter = index < outerCount
    const slot = isOuter ? index / outerCount : (index - outerCount + 0.5) / innerCount
    const settle = random.around(0, 0.09)
    const shell = 1 - index * BUD_SHELL_STEP
    const length = (isOuter ? 0.385 : 0.35) * random.around(1, 0.05)
    const halfWidth = (isOuter ? 0.17 : 0.152) * random.around(1, 0.08)
    return {
      azimuth: slot * FULL_TURN + random.around(0, 0.1),
      opensAt: index * 0.018 + random.between(0, 0.012),
      opensFor: random.between(0.72, 0.76),
      seed: random.next() * 10,
      bud: pose({
        lean: Math.PI / 2 - BUD_BASE_ANGLE,
        bend: -BUD_ARC,
        cup: (halfWidth / length) * BUD_ARC,
        radius: BUD_BASE_RADIUS * shell,
        height: -0.012,
        scale: (BUD_LENGTH * shell) / length,
        ruffle: 0.14,
      }),
      open: pose({
        lean: (isOuter ? 1.42 : 1.3) + settle,
        bend: (isOuter ? -0.36 : -0.46) - settle * 0.8 + random.around(0, 0.12),
        tipCurl: random.between(-0.15, 0.3),
        cup: random.between(0.4, 0.72),
        edgeRoll: random.between(0, 0.25),
        radius: 0.028,
        height: isOuter ? -0.006 : 0.012,
        swirl: random.around(0.15, 0.04),
        twist: random.around(0, 0.1),
      }),
      form: form({
        length,
        halfWidth,
        claw: 0.36,
        widest: random.between(0.6, 0.7),
        tipRound: random.between(0.005, 0.025),
        notch: random.between(0, 0.025),
        taper: random.between(0.965, 0.985),
        ruffleDepth: random.between(0.013, 0.021),
        ruffleCount: random.between(2, 3.4),
        unevenness: random.between(0.01, 0.022),
        crease: random.between(0.01, 0.03),
        skew: random.around(0, 0.08),
      }),
      skin: skin({
        base: varyRgb(LILAC_FLUSH, random, 0.05),
        body: varyRgb(WHITE, random, 0.025),
        edge: varyRgb(EDGE_WHITE, random, 0.02),
        back: varyRgb(SHADED_BACK, random, 0.03),
        baseReach: 0.5,
        edgeWidth: 0.22,
        translucency: 0.55,
        gloss: 0.16,
        sheen: 0.35,
        veinStrength: 0.62,
        veinCount: 16,
      }),
      detail: isOuter ? 'broad' : 'fine',
    }
  })
}

function buildRuff(random: Random): PetalSpec[] {
  const bractCount = 3
  const lobesPerBract = 9
  const heading = random.between(0, FULL_TURN)
  return Array.from({ length: bractCount * lobesPerBract }, (_, index) => {
    const bract = Math.floor(index / lobesPerBract)
    const spread = ((index % lobesPerBract) / (lobesPerBract - 1)) * 2 - 1
    const isRaised = index % 2 === 1
    const green = varyRgb(RUFF_GREEN, random, 0.12)
    return {
      azimuth: heading + (bract / bractCount) * FULL_TURN + spread * 0.92 + random.around(0, 0.07),
      opensAt: random.between(0, 0.1),
      opensFor: 0.62,
      seed: random.next() * 10,
      bud: pose({ lean: 0.72, bend: -0.95, tipCurl: 0.2, cup: 0.5, radius: 0.055, height: -0.05, scale: 0.8, wrap: 0.9 }),
      open: pose({
        lean: (isRaised ? 1.5 : 1.7) + random.around(0, 0.1),
        bend: random.around(0.08, 0.2),
        tipCurl: random.around(0.35, 0.45),
        cup: 0.7,
        radius: isRaised ? 0.055 : 0.03,
        height: -0.05,
        twist: random.around(0, 0.8),
      }),
      form: form({
        length: (0.34 - Math.abs(spread) * 0.07) * random.around(1, 0.12),
        halfWidth: random.between(0.015, 0.026),
        claw: 0.45,
        widest: random.between(0.42, 0.62),
        taper: 1,
        point: 1,
        tipRound: 0,
        ruffleDepth: 0,
        unevenness: 0.02,
        crease: 0.25,
        skew: random.around(0, 0.35),
      }),
      skin: skin({
        base: green,
        body: green,
        edge: varyRgb(RUFF_TIP, random, 0.08),
        back: varyRgb(RUFF_TIP, random, 0.08),
        translucency: 0.45,
        gloss: 0.3,
        leafVeins: 1,
        veinCount: 6,
      }),
      detail: 'small',
    }
  })
}

function buttonPoint(polar: number, around: number, swell: number) {
  const lift = Math.cos(polar)
  const spread = Math.sin(polar)
  return new Vector3(
    Math.cos(around) * spread * (BUTTON_RADIUS + swell),
    BUTTON_BASE + lift * BUTTON_RISE + swell * lift,
    Math.sin(around) * spread * (BUTTON_RADIUS + swell),
  )
}

function buildButton(random: Random): SolidPart {
  const mesh = new FloretMesh()
  const rings = 5
  const sides = 14
  mesh.addGrid(
    rings,
    sides,
    (row, column) => {
      const polar = (1 - row / rings) * 1.75
      const position = buttonPoint(polar, (column / sides) * FULL_TURN, -0.004)
      const normal = buttonPoint(polar, (column / sides) * FULL_TURN, 1).sub(new Vector3(0, BUTTON_BASE, 0)).normalize()
      return { position, normal }
    },
    () => [0, 0],
  )
  const bumpCount = 150
  const bumpSides = 4
  for (let bump = 0; bump < bumpCount; bump++) {
    const polar = Math.acos(1 - ((bump + 0.5) / bumpCount) * 1.08)
    const around = bump * GOLDEN_ANGLE + random.around(0, 0.08)
    const height = random.between(0.0018, 0.0046)
    const tip = buttonPoint(polar, around, height)
    const root = buttonPoint(polar, around, -0.003)
    const outward = tip.clone().sub(root).normalize()
    const crown = perpendicularTo(outward)
    const side = new Vector3().crossVectors(outward, crown)
    const apex = mesh.addVertex({ position: tip, normal: outward }, 1, 1)
    const corners = Array.from({ length: bumpSides }, (_, corner) => {
      const angle = (corner / bumpSides) * FULL_TURN + bump
      const direction = crown.clone().multiplyScalar(Math.cos(angle)).addScaledVector(side, Math.sin(angle))
      return mesh.addVertex(
        { position: root.clone().addScaledVector(direction, 0.0078), normal: direction.clone().addScaledVector(outward, 1.6).normalize() },
        1,
        0,
      )
    })
    corners.forEach((corner, index) => mesh.addTriangle(apex, corners[(index + 1) % bumpSides], corner))
  }
  return {
    geometry: mesh.build(),
    colour: (_position, _normal, _u, v) => mixRgb(INK, INK_SHEEN, v * 0.4),
    budPosition: (position) => position.multiplyScalar(0.62),
    finish: 'plain',
    translucency: 0,
    gloss: 0.12,
    sheen: 0.9,
  }
}

interface Filament {
  azimuth: number
  rootRadius: number
  lean: number
  bend: number
  length: number
  budLean: number
}

function filamentPoint({ azimuth, rootRadius, length, bend }: Filament, lean: number, share: number, shrink: number) {
  const angle = lean + bend * share * 0.5
  const outward = rootRadius * shrink + Math.sin(angle) * length * shrink * share
  return new Vector3(
    Math.cos(azimuth) * outward,
    0.026 + Math.cos(angle) * length * shrink * share,
    Math.sin(azimuth) * outward,
  )
}

function buildStamens(random: Random): SolidPart[] {
  const filamentCount = Math.round(random.between(62, 70))
  const filaments = Array.from({ length: filamentCount }, (_, index): Filament => {
    const isOuter = index % 2 === 0
    return {
      azimuth: (index / filamentCount) * FULL_TURN + random.around(0, 0.09),
      rootRadius: BUTTON_RADIUS + random.between(0.002, 0.008),
      lean: isOuter ? random.between(0.72, 1.02) : random.between(0.25, 0.68),
      bend: random.around(0.15, 0.5),
      length: isOuter ? random.between(0.085, 0.125) : random.between(0.07, 0.105),
      budLean: random.between(-0.05, 0.14),
    }
  })
  const threads = new FloretMesh()
  const anthers = new FloretMesh()
  filaments.forEach((filament, index) => {
    const tag = index / filamentCount
    threads.addTube(
      [0, 0.55, 1].map((share) => ({ centre: filamentPoint(filament, filament.lean, share, 1), radius: 0.0017 - share * 0.0005 })),
      3,
      tag,
    )
    const tip = filamentPoint(filament, filament.lean, 1, 1)
    const along = tip.clone().sub(filamentPoint(filament, filament.lean, 0.8, 1)).normalize()
    along.add(new Vector3(random.around(0, 0.7), random.around(0, 0.5), random.around(0, 0.7))).normalize()
    const halfLength = random.between(0.008, 0.012)
    const thickness = random.between(0.0042, 0.0056)
    anthers.addTube(
      [
        { reach: -1, radius: 0 },
        { reach: -0.45, radius: thickness },
        { reach: 0.45, radius: thickness },
        { reach: 1, radius: 0 },
      ].map(({ reach, radius }) => ({ centre: tip.clone().addScaledVector(along, reach * halfLength), radius })),
      4,
      tag,
    )
  })
  const filamentTagged = (u: number) => filaments[Math.round(u * filamentCount) % filamentCount]
  const gatheredInto = (position: Vector3, u: number, share: number) => {
    const filament = filamentTagged(u)
    const offset = position.sub(filamentPoint(filament, filament.lean, share, 1))
    return filamentPoint(filament, filament.budLean, share, 0.62).add(offset.multiplyScalar(0.8))
  }
  return [
    {
      geometry: threads.build(),
      colour: FILAMENT_INK,
      budPosition: (position, u, v) => gatheredInto(position, u, v === 0.5 ? 0.55 : v),
      finish: 'plain',
      translucency: 0.1,
      gloss: 0.3,
      sheen: 0.5,
    },
    {
      geometry: anthers.build(),
      colour: (_position, normal) => mixRgb(ANTHER_INK, INK_SHEEN, Math.max(normal.y, 0) * 0.5),
      budPosition: (position, u) => gatheredInto(position, u, 1),
      finish: 'plain',
      translucency: 0,
      gloss: 0.2,
      sheen: 0.8,
    },
  ]
}

function buildDew(random: Random, tepalCount: number): DewDrop[] {
  const dropCount = random.pick([4, 5, 6])
  const clusters = [0, 1].map(() => ({
    petal: Math.floor(random.between(0, tepalCount)),
    across: random.around(0, 0.4),
    along: random.between(0.62, 0.82),
  }))
  return Array.from({ length: dropCount }, (_, index) => {
    const { petal, across, along } = clusters[index < 3 ? 0 : 1]
    const isLargest = index % 3 === 0
    return {
      petal,
      across: isLargest ? across : across + random.pick([-1, 1]) * random.between(0.1, 0.22),
      along: isLargest ? along : along + random.around(0, 0.09),
      size: isLargest ? random.between(0.008, 0.012) : random.between(0.003, 0.006),
    }
  })
}

export function buildAnemone(random: Random): FlowerModel {
  const tepals = buildTepals(random)
  const receptacle = new CylinderGeometry(0.05, 0.026, 0.16, 10, 3).translate(0, -0.09, 0)
  return {
    petals: [...tepals, ...buildRuff(random)],
    solids: [
      { geometry: receptacle, colour: RUFF_GREEN, finish: 'stem', translucency: 0.1, gloss: 0.3, sheen: 0.3 },
      buildButton(random),
      ...buildStamens(random),
    ],
    dew: buildDew(random, tepals.length),
    touchRadius: 0.4,
    touchHeight: 0.08,
  }
}
