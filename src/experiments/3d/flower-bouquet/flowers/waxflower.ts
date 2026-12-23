import { CatmullRomCurve3, QuadraticBezierCurve3, Vector3 } from 'three'
import type { Matrix4 } from 'three'
import { mixRgb, rgb, varyRgb } from '../engine/colour'
import type { FlowerModel } from '../engine/flowerModel'
import { form, pose, skin } from '../engine/petalSpec'
import type { PetalSpec } from '../engine/petalSpec'
import type { Random } from '../engine/random'
import { FloretMesh, perpendicularTo, standFacing } from './floretMesh'

const WAX_WHITE = rgb('#f4e3e2')
const WAX_EDGE = rgb('#f7eae7')
const WAX_BLUSH = rgb('#e6a9b8')
const WAX_BACK = rgb('#eec6cd')
const CUP_PINK = rgb('#9d2b52')
const CUP_RIM = rgb('#d77f98')
const CUP_OUTSIDE = rgb('#b9a26c')
const STAMEN_CREAM = rgb('#f6e3dc')
const BUD_PINK = rgb('#dd8ba0')
const BUD_BASE = rgb('#a7a765')
const WOOD = rgb('#7d6e4b')
const TWIG_GREEN = rgb('#83924f')
const NEEDLE_GREEN = rgb('#6d8a4c')
const NEEDLE_TIP = rgb('#9aaf6c')
const WORLD_UP = new Vector3(0, 1, 0)
const GOLDEN_ANGLE = 2.399963

const CUP_PROFILE = [
  { radius: 0.0035, height: -0.024 },
  { radius: 0.0105, height: -0.01 },
  { radius: 0.0145, height: 0.003 },
  { radius: 0.0085, height: -0.001 },
  { radius: 0, height: -0.003 },
]
const CUP_SIDES = 9

interface Twig {
  tip: Vector3
  facing: Vector3
}

function buildFloret(random: Random, stand: Matrix4, opensAt: number): PetalSpec[] {
  const lean = random.between(1.12, 1.4)
  const blush = random.between(0, 0.35)
  const petalLength = random.between(0.038, 0.045)
  return Array.from({ length: 5 }, (_, index) => ({
    azimuth: (index / 5) * Math.PI * 2 + random.around(0, 0.08),
    opensAt: opensAt + random.between(0, 0.05),
    opensFor: 0.42,
    seed: random.next() * 10,
    stand,
    bud: pose({ lean: 0.95, bend: -2.2, cup: 0.9, radius: 0.012, height: 0.001, scale: 0.72, wrap: 0.5, swirl: 0.12, ruffle: 0 }),
    open: pose({
      lean: lean + random.around(0, 0.12),
      bend: random.around(-0.45, 0.2),
      cup: random.between(0.45, 0.8),
      radius: 0.0125,
      height: 0.002,
      swirl: 0.08,
      twist: random.around(0, 0.2),
    }),
    form: form({
      length: petalLength * random.around(1, 0.05),
      halfWidth: petalLength * random.between(0.5, 0.57),
      claw: 0.54,
      widest: 0.55,
      tipRound: 0.04,
      taper: 0.94,
      ruffleDepth: 0.0008,
      ruffleCount: 2,
      unevenness: 0.0022,
      crease: 0.05,
    }),
    skin: skin({
      base: varyRgb(WAX_BLUSH, random, 0.06),
      body: varyRgb(mixRgb(WAX_WHITE, WAX_BLUSH, blush), random, 0.03),
      edge: varyRgb(WAX_EDGE, random, 0.02),
      back: varyRgb(WAX_BACK, random, 0.05),
      baseReach: 0.5,
      edgeWidth: 0.3,
      translucency: 0.5,
      gloss: 0.55,
      sheen: 0.25,
      veinStrength: 0.15,
      veinCount: 5,
    }),
    detail: 'small',
  }))
}

function addStamens(mesh: FloretMesh, stand: Matrix4, random: Random) {
  const stamenCount = 8
  for (let index = 0; index <= stamenCount; index++) {
    const isStyle = index === stamenCount
    const around = (index / stamenCount) * Math.PI * 2 + random.around(0, 0.15)
    const radius = isStyle ? 0 : 0.0118
    const height = isStyle ? 0.017 : random.between(0.009, 0.013)
    const thickness = isStyle ? 0.0013 : 0.0017
    const root = new Vector3(Math.cos(around) * radius, 0, Math.sin(around) * radius).applyMatrix4(stand)
    const head = new Vector3(Math.cos(around) * radius * 0.78, height, Math.sin(around) * radius * 0.78)
    const foot = mesh.addVertex({ position: root, normal: new Vector3(0, 1, 0).transformDirection(stand) }, 0, 0)
    const corners = [0, 1, 2].map((corner) => {
      const angle = (corner / 3) * Math.PI * 2 + around
      const direction = new Vector3(Math.cos(angle), 0, Math.sin(angle))
      const position = head.clone().addScaledVector(direction, thickness).applyMatrix4(stand)
      return mesh.addVertex({ position, normal: direction.setY(0.8).transformDirection(stand) }, 0, 1)
    })
    corners.forEach((corner, side) => mesh.addTriangle(foot, corners[(side + 1) % 3], corner))
    mesh.addTriangle(corners[0], corners[2], corners[1])
  }
}

function addNeedle(mesh: FloretMesh, root: Vector3, direction: Vector3, length: number, random: Random) {
  const width = random.between(0.0024, 0.0036)
  const crown = perpendicularTo(direction)
  const side = new Vector3().crossVectors(direction, crown)
  const sag = random.around(0.12, 0.2) * length
  mesh.addGrid(
    2,
    2,
    (row, column) => {
      const share = row / 2
      const across = column - 1
      const spread = width * Math.sin(Math.PI * (0.18 + 0.82 * share))
      const position = root
        .clone()
        .addScaledVector(direction, share * length)
        .addScaledVector(side, across * spread)
        .addScaledVector(crown, Math.abs(across) * spread * 0.5 + share * share * sag)
      return { position, normal: crown.clone().addScaledVector(side, -across * 0.6).normalize() }
    },
    (row, column) => [column / 2, row / 2],
  )
}

function curvedRings(points: Vector3[], ringCount: number, thickness: number, thinning: number) {
  const curve = new CatmullRomCurve3(points)
  return Array.from({ length: ringCount }, (_, index) => {
    const share = index / (ringCount - 1)
    return { centre: curve.getPoint(share), radius: thickness * (1 - share * thinning) }
  })
}

function pedicelRings(root: Vector3, seat: Vector3, facing: Vector3) {
  const bow = seat.clone().addScaledVector(facing, -seat.distanceTo(root) * 0.55)
  const curve = new QuadraticBezierCurve3(root, bow, seat)
  return [0, 0.35, 0.7, 1].map((share) => ({ centre: curve.getPoint(share), radius: 0.0026 - share * 0.0004 }))
}

export function buildWaxflower(random: Random): FlowerModel {
  const woody = new FloretMesh()
  const twigs = new FloretMesh()
  const cups = new FloretMesh()
  const stamens = new FloretMesh()
  const buds = new FloretMesh()
  const needles = new FloretMesh()
  const petals: PetalSpec[] = []
  const heading = random.between(0, Math.PI * 2)
  const spine = [0, 0.2, 0.42, 0.6].map(
    (height, index) => new Vector3(random.around(0, 0.012 * index), height, random.around(0, 0.012 * index)),
  )
  const spineCurve = new CatmullRomCurve3(spine)
  woody.addTube(curvedRings(spine, 8, 0.0085, 0.6), 5)

  const branchCount = 6
  const ends: Twig[] = []
  for (let index = 0; index < branchCount; index++) {
    const climb = index / (branchCount - 1)
    const root = spineCurve.getPoint(0.36 + climb * 0.64)
    const around = heading + index * GOLDEN_ANGLE + random.around(0, 0.25)
    const outward = new Vector3(Math.cos(around), 0, Math.sin(around))
    const reach = (0.2 - climb * 0.1) * random.around(1, 0.18)
    const rise = random.between(0.17, 0.25) - climb * 0.07
    const middle = root.clone().addScaledVector(outward, reach * 0.62).addScaledVector(WORLD_UP, rise * 0.42)
    const tip = root.clone().addScaledVector(outward, reach).addScaledVector(WORLD_UP, rise)
    woody.addTube(curvedRings([root, middle, tip], 7, 0.0046, 0.4), 4)
    ends.push({ tip, facing: outward.multiplyScalar(0.7).addScaledVector(WORLD_UP, 0.8).normalize() })
    const branch = new CatmullRomCurve3([root, middle, tip])
    for (let leaf = 0; leaf < 6; leaf++) {
      const share = 0.16 + leaf * 0.15
      const along = branch.getTangent(share)
      const crown = perpendicularTo(along)
      const side = new Vector3().crossVectors(along, crown)
      const angle = leaf * 1.9 + random.around(0, 0.5)
      const direction = along
        .clone()
        .multiplyScalar(0.8)
        .addScaledVector(crown, Math.cos(angle) * 0.75)
        .addScaledVector(side, Math.sin(angle) * 0.75)
        .normalize()
      addNeedle(needles, branch.getPoint(share), direction, random.between(0.045, 0.1), random)
    }
  }

  const flowerCount = random.pick([13, 14, 14])
  const budCount = random.pick([6, 7, 7])
  const total = flowerCount + budCount
  for (let index = 0; index < total; index++) {
    const { tip, facing } = ends[index % branchCount]
    const crown = perpendicularTo(facing)
    const side = new Vector3().crossVectors(facing, crown)
    const layer = Math.floor(index / branchCount)
    const angle = layer * 2.1 + index + random.around(0, 0.4)
    const spread = random.between(0.55, 1.05)
    const direction = facing
      .clone()
      .addScaledVector(crown, Math.cos(angle) * spread)
      .addScaledVector(side, Math.sin(angle) * spread)
      .normalize()
    const isBud = index >= flowerCount
    const length = isBud ? random.between(0.035, 0.07) : random.between(0.06, 0.1)
    const seat = tip.clone().addScaledVector(direction, length)
    const facingOut = direction.clone().addScaledVector(WORLD_UP, 0.25).normalize()
    const stand = standFacing(seat, facingOut, new Vector3(random.around(0, 1), 1, random.around(0, 1)).normalize())
    if (isBud) {
      const size = random.between(0.75, 1.1)
      twigs.addTube(pedicelRings(tip, seat, facingOut), 3)
      buds.addLathe(
        stand,
        [
          { radius: 0.003, height: -0.004 },
          { radius: 0.0105 * size, height: 0.009 * size },
          { radius: 0.0135 * size, height: 0.02 * size },
          { radius: 0.0095 * size, height: 0.031 * size },
          { radius: 0, height: 0.035 * size },
        ],
        6,
        0,
      )
      continue
    }
    const neck = seat.clone().addScaledVector(facingOut, -0.022)
    twigs.addTube(pedicelRings(tip, neck, facingOut), 3)
    petals.push(...buildFloret(random, stand, random.between(0, 0.5)))
    cups.addLathe(stand, CUP_PROFILE, CUP_SIDES, 0)
    addStamens(stamens, stand, random)
  }

  const cupColours = [CUP_OUTSIDE, mixRgb(CUP_OUTSIDE, CUP_RIM, 0.6), CUP_RIM, CUP_PINK, CUP_PINK]
  return {
    petals,
    solids: [
      {
        geometry: woody.build(),
        colour: ({ y }) => mixRgb(WOOD, TWIG_GREEN, Math.min(Math.max((y - 0.15) / 0.5, 0), 1)),
        finish: 'stem', translucency: 0.05, gloss: 0.2, sheen: 0.2,
      },
      { geometry: twigs.build(), colour: TWIG_GREEN, finish: 'plain', translucency: 0.2, gloss: 0.2, sheen: 0.2 },
      {
        geometry: cups.build(),
        colour: (_position, _normal, _u, v) => cupColours[Math.round(v * (cupColours.length - 1))],
        finish: 'plain', translucency: 0.3, gloss: 0.55, sheen: 0.2,
      },
      {
        geometry: stamens.build(),
        colour: (_position, _normal, _u, v) => mixRgb(CUP_PINK, STAMEN_CREAM, v),
        finish: 'plain', translucency: 0.4, gloss: 0.2, sheen: 0.2,
      },
      {
        geometry: buds.build(),
        colour: (_position, _normal, _u, v) => mixRgb(BUD_BASE, BUD_PINK, Math.min(v * 2, 1)),
        finish: 'plain', translucency: 0.35, gloss: 0.6, sheen: 0.3,
      },
      {
        geometry: needles.build(),
        colour: (_position, _normal, _u, v) => mixRgb(NEEDLE_GREEN, NEEDLE_TIP, v),
        finish: 'plain', translucency: 0.4, gloss: 0.4, sheen: 0.2,
      },
    ],
    dew: [],
    touchRadius: 0.3,
    touchHeight: 0.58,
  }
}
