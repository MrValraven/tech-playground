import { sewBud, sewCarnation, sewDaisy, sewRose, sewSpray, sewStarflower, silks } from './flowers'
import type { Needle, Spot } from './needle'
import { sewLeaf, sewStem } from './petals'

type Sew = (needle: Needle, place: (x: number, y: number) => Spot, turn: (angle: number) => number) => void

function sewBothSides(needle: Needle, sew: Sew) {
  sew(
    needle,
    (x, y) => [x, y],
    angle => angle
  )
  sew(
    needle,
    (x, y) => [y, x],
    angle => Math.PI / 2 - angle
  )
}

const sewStems: Sew = (needle, place) => {
  sewStem(needle, [place(0.2, 0.17), place(0.3, 0.07), place(0.42, 0.16), place(0.53, 0.1)], silks.leaf[1], 0.0017)
  sewStem(needle, [place(0.53, 0.1), place(0.6, 0.06), place(0.64, 0.12), place(0.675, 0.11)], silks.leaf[1], 0.0015)
  sewStem(needle, [place(0.2, 0.2), place(0.31, 0.19), place(0.36, 0.27), place(0.42, 0.245)], silks.sage[1], 0.0014)
  sewStem(needle, [place(0.42, 0.13), place(0.46, 0.19), place(0.52, 0.17), place(0.545, 0.215)], silks.gold[1], 0.0011)
  sewStem(needle, [place(0.21, 0.21), place(0.27, 0.31), place(0.35, 0.33), place(0.38, 0.38)], silks.leaf[1], 0.0014)
}

const sewFoliage: Sew = (needle, place, turn) => {
  const leaves: [number, number, number, number, number, 'leaf' | 'sage', number][] = [
    [0.225, 0.12, -0.35, 0.075, 0.0165, 'leaf', 0.12],
    [0.245, 0.17, 0.35, 0.07, 0.016, 'sage', -0.15],
    [0.12, 0.09, -2.5, 0.06, 0.0145, 'leaf', 0.16],
    [0.33, 0.09, -0.55, 0.05, 0.011, 'sage', 0.2],
    [0.36, 0.13, 0.85, 0.05, 0.011, 'leaf', -0.2],
    [0.47, 0.13, 0.6, 0.045, 0.0105, 'sage', 0.2],
    [0.5, 0.1, -0.75, 0.04, 0.0095, 'leaf', -0.2],
    [0.585, 0.08, -0.5, 0.04, 0.009, 'sage', 0.2],
    [0.6, 0.1, 0.8, 0.04, 0.009, 'leaf', -0.2],
    [0.315, 0.225, -0.2, 0.05, 0.0105, 'leaf', 0.25],
    [0.34, 0.24, 1.35, 0.042, 0.0095, 'sage', -0.2],
    [0.265, 0.262, 1.15, 0.055, 0.012, 'leaf', 0.18],
  ]
  for (const [x, y, angle, length, width, palette, curl] of leaves) {
    sewLeaf(needle, { base: place(x, y), angle: turn(angle), length, width, silks: silks[palette], curl })
  }
  sewSpray(needle, place(0.23, 0.105), turn(-0.75), 0.06, silks.gold[1], silks.gold[2], 0.3)
  sewSpray(needle, place(0.4, 0.165), turn(1.1), 0.075, silks.sage[1], silks.cream[2], -0.35)
  sewSpray(needle, place(0.3, 0.29), turn(0.35), 0.075, silks.gold[1], silks.gold[2], 0.35)
  sewSpray(needle, place(0.57, 0.115), turn(1.25), 0.06, silks.gold[1], silks.cream[1], 0.3)
}

const sewBlooms: Sew = (needle, place, turn) => {
  sewCarnation(needle, place(0.312, 0.118), 0.046, turn(-0.12))
  sewDaisy(needle, place(0.287, 0.205), 0.034, 0.2)
  sewRose(needle, place(0.44, 0.112), 0.04, 0.5, silks.cream, silks.blush)
  sewBud(needle, place(0.422, 0.245), turn(0.15), 0.036, silks.blush)
  sewStarflower(needle, place(0.376, 0.176), 0.018, 0.3, silks.gold)
  sewStarflower(needle, place(0.545, 0.215), 0.017, 1.1, silks.blush)
  sewStarflower(needle, place(0.53, 0.088), 0.022, 0.7, silks.rose)
  sewStarflower(needle, place(0.227, 0.077), 0.018, 0.1, silks.cream)
  sewStarflower(needle, place(0.6, 0.135), 0.013, 0.9, silks.gold)
}

const sewBorder: Sew = (needle, place, turn) => {
  const scallop = 0.675 / 15
  for (let index = 0; index < 15; index++) {
    const from = index * scallop
    const middle = from + scallop / 2
    if (index > 0) {
      sewStem(needle, [place(from, 0.026), place(middle, 0.052), place(from + scallop, 0.026)], silks.gold[1], 0.0016)
      sewStem(needle, [place(from, 0.0215), place(middle, 0.0465), place(from + scallop, 0.0215)], silks.gold[2], 0.0009)
      needle.knot(place(from, 0.0325), 0.0024, silks.cream[2])
      sewStarflower(needle, place(middle, 0.022), 0.0088, index, index % 2 === 0 ? silks.cream : silks.blush)
    }
    for (const side of [-1, 1]) {
      if (index === 0) continue
      sewLeaf(needle, { base: place(middle + side * 0.008, 0.021), angle: turn(side > 0 ? -0.3 : Math.PI + 0.3), length: 0.0125, width: 0.0028, silks: silks.sage })
    }
  }
  sewStem(needle, [place(0.012, 0.0095), place(0.68, 0.0095)], silks.gold[1], 0.0014)
  sewStem(needle, [place(0.008, 0.006), place(0.68, 0.006)], silks.gold[2], 0.0008)
}

const sewField: Sew = (needle, place, turn) => {
  const sprigs: [number, number, number][] = [
    [0.61, 0.3, 0.6],
    [0.5, 0.35, 1.2],
    [0.62, 0.45, 0.3],
  ]
  for (const [x, y, angle] of sprigs) {
    const root = place(x, y)
    sewSpray(needle, root, turn(angle), 0.034, silks.gold[1], silks.gold[2], 0.2)
    sewLeaf(needle, { base: root, angle: turn(angle + 1.5), length: 0.02, width: 0.0045, silks: silks.sage, curl: 0.2 })
    sewStarflower(needle, root, 0.0125, angle, silks.cream)
  }
}

export function sewShawl(needle: Needle) {
  sewBothSides(needle, sewBorder)
  sewBothSides(needle, sewField)
  sewBothSides(needle, sewStems)
  sewBothSides(needle, sewFoliage)
  sewBothSides(needle, sewBlooms)
  sewRose(needle, [0.675, 0.118], 0.036, 0.2, silks.blush, silks.rose)
  sewRose(needle, [0.118, 0.675], 0.036, 0.2, silks.blush, silks.rose)
  sewStem(needle, [[0.2, 0.2], [0.29, 0.25], [0.35, 0.33], [0.415, 0.415]], silks.leaf[1], 0.0016)
  for (const [x, y, angle] of [
    [0.31, 0.295, 0.1],
    [0.295, 0.31, 1.47],
    [0.36, 0.352, 0.2],
    [0.352, 0.36, 1.37],
  ]) {
    sewLeaf(needle, { base: [x, y], angle, length: 0.044, width: 0.0095, silks: silks.leaf, curl: angle < 0.5 ? 0.2 : -0.2 })
  }
  sewCarnation(needle, [0.42, 0.42], 0.036, Math.PI / 4, silks.rose)
  sewStarflower(needle, [0.525, 0.525], 0.014, 0.5, silks.cream)
  sewDaisy(needle, [0.075, 0.075], 0.026, 0.3)
  sewRose(needle, [0.178, 0.178], 0.066, 0.3)
  sewLeaf(needle, { base: [0.054, 0.054], angle: Math.PI * 1.25, length: 0.034, width: 0.0075, silks: silks.leaf })
}
