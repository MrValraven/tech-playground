import { CatmullRomCurve3, Matrix4, QuadraticBezierCurve3, Vector3 } from 'three'
import { mixRgb, rgb, varyRgb } from '../engine/colour'
import type { Rgb } from '../engine/colour'
import type { FlowerModel } from '../engine/flowerModel'
import { form, pose, skin } from '../engine/petalSpec'
import type { PetalSpec } from '../engine/petalSpec'
import type { Random } from '../engine/random'
import { FloretMesh, standFacing } from './floretMesh'

export interface SweetPeaPalette {
  banner: Rgb
  wing: Rgb
  edge: Rgb
  base: Rgb
  back: Rgb
}

export const LILAC_SWEET_PEA: SweetPeaPalette = {
  banner: rgb('#ba96d8'),
  wing: rgb('#d3bbe6'),
  edge: rgb('#a880cc'),
  base: rgb('#f3eee6'),
  back: rgb('#d2bde2'),
}

export const BLUSH_SWEET_PEA: SweetPeaPalette = {
  banner: rgb('#f2b9ba'),
  wing: rgb('#f6cfcb'),
  edge: rgb('#eb9ca4'),
  base: rgb('#f7f0e2'),
  back: rgb('#f3cdc8'),
}

const STEM_GREEN = rgb('#7c9a58')
const CALYX_GREEN = rgb('#86a35f')
const TENDRIL_GREEN = rgb('#94ad66')
const STEM_LENGTH = 0.72
const CALYX_TAG = 0
const THROAT_TAG = 1
const WORLD_UP = new Vector3(0, 1, 0)

interface FloretSite {
  stand: Matrix4
  opensAt: number
  size: number
}

function buildOpenFloret(random: Random, palette: SweetPeaPalette, { stand, opensAt, size }: FloretSite): PetalSpec[] {
  const banner = varyRgb(palette.banner, random, 0.05)
  const papery = { translucency: 0.95, gloss: 0.14, sheen: 0.45, veinStrength: 0.5, veinCount: 11 }
  const timing = { opensAt, opensFor: 0.52, stand }
  const bannerSpread = random.between(0.7, 0.95)
  const petals: PetalSpec[] = [
    {
      ...timing,
      azimuth: random.around(0, 0.08),
      seed: random.next() * 10,
      bud: pose({ lean: 0.15, bend: -0.25, cup: 1.9, radius: 0.019, height: 0.008, scale: 0.62, wrap: 0.6, ruffle: 0.2 }),
      open: pose({
        lean: random.between(0.55, 0.75),
        bend: bannerSpread,
        tipCurl: random.between(0.1, 0.5),
        cup: random.between(-0.35, 0),
        edgeRoll: random.between(0.1, 0.5),
        radius: 0.017 * size,
        height: 0.01,
        twist: random.around(0, 0.09),
      }),
      form: form({
        length: 0.178 * size * random.around(1, 0.05),
        halfWidth: 0.158 * size * random.around(1, 0.05),
        claw: 0.5,
        widest: 0.55,
        tipRound: random.between(0.06, 0.1),
        notch: random.between(0.02, 0.05),
        taper: 0.96,
        ruffleDepth: random.between(0.015, 0.02),
        ruffleCount: random.between(5.2, 6.4),
        unevenness: 0.012,
        crease: 0.045,
      }),
      skin: skin({
        base: palette.base,
        body: banner,
        edge: varyRgb(palette.edge, random, 0.05),
        back: varyRgb(palette.back, random, 0.04),
        baseReach: 0.62,
        edgeWidth: 0.3,
        ...papery,
      }),
      detail: 'fine',
    },
  ]
  for (const side of [-1, 1]) {
    petals.push({
      ...timing,
      opensAt: opensAt + 0.06,
      azimuth: Math.PI + side * random.between(1.1, 1.25),
      seed: random.next() * 10,
      bud: pose({ lean: 0.1, bend: -0.2, cup: 1.4, radius: 0.006, height: 0.01, scale: 0.6, wrap: 0.4, ruffle: 0.2 }),
      open: pose({
        lean: random.between(0.1, 0.3),
        bend: random.between(0.5, 1),
        tipCurl: random.between(0, 0.4),
        cup: random.between(0.2, 0.45),
        radius: 0.013 * size,
        height: 0.014,
        twist: side * random.between(-0.1, 0.12),
      }),
      form: form({
        length: 0.115 * size * random.around(1, 0.06),
        halfWidth: 0.074 * size * random.around(1, 0.06),
        claw: 0.32,
        widest: 0.6,
        tipRound: 0.03,
        taper: 0.96,
        ruffleDepth: 0.008,
        ruffleCount: random.between(4.5, 5.8),
        unevenness: 0.014,
        skew: side * -0.12,
      }),
      skin: skin({
        base: palette.base,
        body: varyRgb(palette.wing, random, 0.04),
        edge: varyRgb(mixRgb(palette.wing, palette.edge, 0.5), random, 0.04),
        back: varyRgb(palette.back, random, 0.04),
        baseReach: 0.6,
        edgeWidth: 0.24,
        ...papery,
      }),
      detail: 'medium',
    })
  }
  petals.push({
    ...timing,
    azimuth: Math.PI,
    seed: random.next() * 10,
    bud: pose({ lean: 0.1, bend: -0.3, cup: 1.7, radius: 0.004, height: 0.01, scale: 0.6 }),
    open: pose({ lean: 0.85, bend: -1.6, cup: 1.35, radius: 0.007 * size, height: 0.014 }),
    form: form({ length: 0.105 * size, halfWidth: 0.04 * size, claw: 0.55, widest: 0.5, taper: 0.97, point: 0.15, ruffleDepth: 0, unevenness: 0 }),
    skin: skin({
      base: palette.base,
      body: mixRgb(palette.base, palette.wing, 0.35),
      edge: palette.wing,
      back: mixRgb(palette.base, palette.wing, 0.5),
      ...papery,
      veinStrength: 0.2,
    }),
    detail: 'small',
  })
  return petals
}

function buildBudFloret(random: Random, palette: SweetPeaPalette, { stand, size }: FloretSite): PetalSpec[] {
  const greened = mixRgb(palette.wing, rgb('#b9cc84'), 0.4)
  return [0, Math.PI].map((azimuth, index) => ({
    azimuth: azimuth + random.around(0, 0.2),
    opensAt: 0.35,
    opensFor: 0.6,
    stand,
    seed: random.next() * 10,
    bud: pose({ lean: 0.5, bend: -1.1, cup: 1.8, radius: 0.004, height: 0.008, scale: 0.8, ruffle: 0 }),
    open: pose({ lean: index === 0 ? 0.62 : 0.4, bend: index === 0 ? -0.75 : -0.95, cup: 1.9, radius: 0.005, height: 0.01, ruffle: 0.5 }),
    form: form({
      length: (index === 0 ? 0.115 : 0.095) * size,
      halfWidth: 0.042 * size,
      claw: 0.3,
      widest: 0.55,
      point: 0.35,
      ruffleDepth: 0.006,
      ruffleCount: 3,
      unevenness: 0.01,
    }),
    skin: skin({
      base: rgb('#c4d19a'),
      body: varyRgb(greened, random, 0.05),
      edge: palette.edge,
      back: mixRgb(palette.back, rgb('#c8d39a'), 0.25),
      baseReach: 0.6,
      translucency: 0.8,
      gloss: 0.2,
      sheen: 0.4,
    }),
    detail: 'medium',
  }))
}

function addCalyx(mesh: FloretMesh, stand: Matrix4, size: number, random: Random) {
  const toothLength = random.between(0.01, 0.014) * size
  mesh.addLathe(
    stand,
    [
      { radius: 0.0045, height: -0.014 * size },
      { radius: 0.013 * size, height: 0.002 * size },
      { radius: 0.0175 * size, height: 0.022 * size },
    ],
    10,
    CALYX_TAG,
    (row, around) => (row === 2 ? toothLength * (Math.cos(around * 5) * 0.5 + 0.5) * (0.12 + 0.88 * Math.max(-Math.cos(around), 0)) : 0),
  )
  mesh.addLathe(
    stand,
    [
      { radius: 0.0182 * size, height: 0.0215 * size },
      { radius: 0, height: 0.03 * size },
    ],
    8,
    THROAT_TAG,
  )
}

function addTendril(mesh: FloretMesh, root: Vector3, heading: number, random: Random) {
  const reach = random.between(0.16, 0.24)
  const coils = random.between(1.6, 2.6)
  const turning = random.pick([-1, 1])
  const forward = new Vector3(Math.cos(heading), 0, Math.sin(heading))
  const sideways = new Vector3(-forward.z, 0, forward.x)
  const ringCount = 34
  const rings = Array.from({ length: ringCount + 1 }, (_, index) => {
    const share = index < 6 ? index * 0.05 : 0.3 + ((index - 6) / (ringCount - 6)) * 0.7
    const curl = Math.max(share - 0.22, 0) / 0.78
    const winding = turning * coils * Math.PI * 2 * Math.pow(curl, 1.25)
    const coilRadius = 0.03 * (1 - curl * 0.62)
    const centre = root
      .clone()
      .addScaledVector(forward, reach * share + Math.sin(Math.abs(winding)) * coilRadius)
      .addScaledVector(sideways, turning * curl * 0.05)
    centre.y += 0.16 * share - 0.1 * share * share + (1 - Math.cos(winding)) * coilRadius
    return { centre, radius: 0.003 - share * 0.0019 }
  })
  mesh.addTube(rings, 3)
}

export function buildSweetPea(random: Random, palette: SweetPeaPalette = LILAC_SWEET_PEA): FlowerModel {
  const sway = random.between(0, Math.PI * 2)
  const swayAt = (height: number, amount: number) =>
    new Vector3(Math.cos(sway) * amount, height * STEM_LENGTH, Math.sin(sway) * amount)
  const spine = new CatmullRomCurve3([
    swayAt(0, 0),
    swayAt(0.3, random.around(0.01, 0.01)),
    swayAt(0.6, random.around(-0.008, 0.01)),
    swayAt(0.85, random.around(0.012, 0.012)),
    swayAt(1, random.around(0.03, 0.02)),
  ])
  const stems = new FloretMesh()
  stems.addTube(
    Array.from({ length: 13 }, (_, index) => ({ centre: spine.getPoint(index / 12), radius: 0.0092 - index * 0.0003 })),
    6,
  )
  const openCount = 5
  const budCount = random.pick([1, 2])
  const floretCount = openCount + budCount
  const petals: PetalSpec[] = []
  const heading = random.between(0, Math.PI * 2)
  const calyxes = new FloretMesh()
  for (let index = 0; index < floretCount; index++) {
    const climb = index / (floretCount - 1)
    const isBud = index >= openCount
    const azimuth = heading + index * Math.PI + index * 0.8 + random.around(0, 0.15)
    const outward = new Vector3(Math.cos(azimuth), 0, Math.sin(azimuth))
    const root = spine.getPoint(0.38 + climb * 0.62)
    const size = isBud ? 0.86 - (index - openCount) * 0.16 : random.between(0.94, 1.06) - climb * 0.08
    const reach = isBud ? 0.045 : random.between(0.07, 0.095)
    const elevation = isBud ? random.between(0.95, 1.25) : random.between(0.1, 0.4) + climb * 0.25
    const facing = outward.clone().multiplyScalar(Math.cos(elevation)).addScaledVector(WORLD_UP, Math.sin(elevation))
    const seat = root.clone().addScaledVector(outward, reach).addScaledVector(WORLD_UP, reach * 0.55)
    const pedicel = new QuadraticBezierCurve3(root, seat.clone().addScaledVector(facing, -reach * 0.8), seat)
    stems.addTube(
      Array.from({ length: 5 }, (_, ring) => ({ centre: pedicel.getPoint(ring / 4), radius: 0.0046 - ring * 0.0001 })),
      4,
    )
    const tiltedUp = WORLD_UP.clone().addScaledVector(new Vector3(-outward.z, 0, outward.x), random.around(0, 0.25))
    const stand = standFacing(seat, facing, tiltedUp)
    const site = { stand, opensAt: 0.02 + climb * 0.36, size }
    petals.push(...(isBud ? buildBudFloret(random, palette, site) : buildOpenFloret(random, palette, site)))
    addCalyx(calyxes, stand, size, random)
  }
  const tendrils = new FloretMesh()
  const tendrilCount = random.pick([1, 2])
  for (let index = 0; index < tendrilCount; index++) {
    addTendril(tendrils, spine.getPoint(0.22 + index * 0.1), heading + 1.4 + index * 2.6 + random.around(0, 0.4), random)
  }
  return {
    petals,
    solids: [
      { geometry: stems.build(), colour: STEM_GREEN, finish: 'stem', translucency: 0.2, gloss: 0.3, sheen: 0.3 },
      {
        geometry: calyxes.build(),
        colour: (_position, _normal, tag) => (tag === THROAT_TAG ? mixRgb(palette.base, palette.wing, 0.6) : CALYX_GREEN),
        finish: 'plain', translucency: 0.4, gloss: 0.25, sheen: 0.3,
      },
      { geometry: tendrils.build(), colour: TENDRIL_GREEN, finish: 'plain', translucency: 0.3, gloss: 0.35, sheen: 0.3 },
    ],
    dew: [],
    touchRadius: 0.3,
    touchHeight: 0.62,
  }
}
