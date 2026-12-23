import { CircleGeometry, IcosahedronGeometry, Vector3 } from 'three'
import type { Matrix4 } from 'three'
import { block, latheProfile } from '../geometryKit'
import { pickFrom, randomBetween } from '../random'
import { STRIPES, hangBulb, openParasol, raisePosts, standAt, stretchCanopy } from './canopies'
import type { Dressing } from './dressing'
import { MENU_NAMES } from './signAtlas'
import type { SignName } from './signAtlas'
import { bentTube, rod } from './workshop'

const TABLE_HEIGHT = 0.74
const TABLE_REACH = 1.3
const CHAIR_REACH = 0.75
export const CHAIR_COLORS = ['#c8372c', '#256b4c', '#f1e6cf', '#2c6aa8', '#e8ab30'] as const

export function standChalkboard({ addSturdy, addSign }: Dressing, frame: Matrix4, menu: SignName) {
  addSturdy(frame, 'paintedWood', '#8a5a34', [
    block(0.62, 0.05, 0.045, 0, 1.2, 0),
    block(0.62, 0.05, 0.045, 0, 0.33, 0),
    ...[-1, 1].flatMap(side => [
      block(0.05, 1.2, 0.045, side * 0.3, 0.61, 0),
      block(0.06, 0.035, 0.42, side * 0.3, 0.018, 0),
    ]),
    block(0.56, 0.84, 0.018, 0, 0.765, 0),
  ])
  addSign(menu, 0.55, 0.82, standAt(frame, 0, 0.765, 0.011))
  addSign(menu, 0.55, 0.82, standAt(frame, 0, 0.765, -0.011, Math.PI))
}

function setRoundTable(dressing: Dressing, frame: Matrix4) {
  const { addSturdy, addFine, place, random } = dressing
  addSturdy(
    frame,
    'marble',
    '#f1ede6',
    latheProfile([[0.001, TABLE_HEIGHT], [0.335, TABLE_HEIGHT], [0.35, TABLE_HEIGHT - 0.008], [0.35, TABLE_HEIGHT - 0.022], [0.335, TABLE_HEIGHT - 0.03], [0.001, TABLE_HEIGHT - 0.03]], 28)
  )
  addSturdy(frame, 'iron', '#262c2e', [
    latheProfile([[0.12, TABLE_HEIGHT - 0.03], [0.03, TABLE_HEIGHT - 0.07], [0.024, 0.45], [0.036, 0.42], [0.024, 0.39], [0.024, 0.16], [0.05, 0.1]], 10),
    ...[0, 1, 2, 3].map(foot => {
      const angle = (foot / 4) * Math.PI * 2 + Math.PI / 4
      const reach = (distance: number, height: number): [number, number, number] => [
        Math.cos(angle) * distance,
        height,
        Math.sin(angle) * distance,
      ]
      return bentTube([reach(0.02, 0.15), reach(0.1, 0.13), reach(0.19, 0.05), reach(0.25, 0.014)], 0.013, 8, 5)
    }),
  ])
  const setting = (x: number, z: number) => standAt(frame, x, TABLE_HEIGHT, z, random() * Math.PI * 2)
  place('coffee', setting(-0.11, 0.17))
  place(random() > 0.5 ? 'coffee' : 'tumbler', setting(0.12, -0.18))
  place('tumbler', setting(0.17, 0.12), pickFrom(random, ['#ffffff', '#ffe0d4', '#fff3c4']))
  addFine(standAt(frame, -0.12, TABLE_HEIGHT, -0.14), 'ceramic', pickFrom(random, ['#f7f4ec', '#dfeaf2', '#f6dfc8']), latheProfile([[0.001, 0.006], [0.05, 0.005], [0.085, 0.018], [0.08, 0.021]], 16))
  for (const [x, z] of [[-0.15, -0.13], [-0.09, -0.17], [-0.1, -0.1]]) {
    place('custardTart', standAt(frame, x, TABLE_HEIGHT + 0.008, z))
  }
  addFine(standAt(frame, 0.2, TABLE_HEIGHT, -0.04), 'enamel', '#f3efe6', [
    latheProfile([[0.001, 0], [0.024, 0.002], [0.026, 0.05], [0.012, 0.075], [0.01, 0.1], [0.014, 0.103]], 9),
  ])
  for (let stem = 0; stem < 3; stem++) {
    const angle = (stem / 3) * Math.PI * 2 + random()
    const top = [Math.cos(angle) * 0.035, randomBetween(random, 0.17, 0.22), Math.sin(angle) * 0.035] as const
    addFine(standAt(frame, 0.2, TABLE_HEIGHT, -0.04), 'foliage', '#4d7a35', rod([0, 0.09, 0], [...top], 0.0022, 3))
    place('bloom', standAt(frame, 0.2 + top[0], TABLE_HEIGHT + top[1], -0.04 + top[2]).scale(new Vector3(0.62, 0.62, 0.62)), pickFrom(random, ['#e23a4e', '#ffd04a', '#fff5ea', '#ef7fae']))
  }
}

function plantTub({ addSturdy, place, random }: Dressing, frame: Matrix4) {
  addSturdy(frame, 'paintedWood', '#2c5a45', [block(0.95, 0.42, 0.32, 0, 0.23, 0), block(1, 0.04, 0.37, 0, 0.45, 0), block(1, 0.05, 0.36, 0, 0.03, 0)])
  addSturdy(frame, 'foliage', '#2c4a20', block(0.86, 0.04, 0.24, 0, 0.47, 0))
  for (let sprig = 0; sprig < 8; sprig++) {
    const x = -0.38 + (sprig / 7) * 0.76
    const z = randomBetween(random, -0.07, 0.07)
    place('sprig', standAt(frame, x, 0.47, z, random() * 6), pickFrom(random, ['#4d8a37', '#62a045', '#3d7030']))
    const bloomColor = pickFrom(random, ['#e2324a', '#f06a92', '#fff2ea', '#e2324a'])
    for (let bloom = 0; bloom < 3; bloom++) {
      place('bloom', standAt(frame, x + randomBetween(random, -0.08, 0.08), 0.47 + randomBetween(random, 0.2, 0.36), z + randomBetween(random, -0.1, 0.1), random() * 6), bloomColor)
    }
  }
}

export function layCafe(dressing: Dressing, frame: Matrix4, index: number) {
  const { place, addSturdy, addSign, addPool } = dressing
  const stripes = STRIPES[(index * 2 + 1) % STRIPES.length]
  const chairColor = CHAIR_COLORS[index % CHAIR_COLORS.length]
  const hasAwning = index % 2 === 0
  for (const side of [-1, 1]) {
    const tableFrame = standAt(frame, side * TABLE_REACH, 0, 0)
    setRoundTable(dressing, tableFrame)
    for (const end of [-1, 1]) {
      const isTurned = end === 1
      place('chair', standAt(tableFrame, 0, 0, end * CHAIR_REACH, isTurned ? Math.PI : 0), chairColor)
    }
    if (!hasAwning) openParasol(dressing, tableFrame, stripes)
  }
  if (hasAwning) {
    const canopy = { width: 4.3, back: -1.2, front: 1.35, backHeight: 2.85, frontHeight: 2.4 }
    stretchCanopy(dressing, frame, { ...canopy, stripes, stripeCount: 16 })
    raisePosts(dressing, frame, [-1, 1].flatMap(side => [[side * 2.08, 2.84, -1.17], [side * 2.08, 2.4, 1.3]] as [number, number, number][]), '#f1e8d6', 0.03)
    addSturdy(frame, 'paintedWood', '#f1e8d6', [rod([-2.1, 2.83, -1.17], [2.1, 2.83, -1.17], 0.022, 6), rod([-2.1, 2.385, 1.3], [2.1, 2.385, 1.3], 0.022, 6)])
    const board = standAt(frame, 0, 3.02, -1.17)
    addSturdy(board, 'paintedWood', '#3b2a20', block(1.72, 0.46, 0.05))
    addSign('tasca', 1.64, 0.4, standAt(board, 0, 0, 0.027))
    addSign('tasca', 1.64, 0.4, standAt(board, 0, 0, -0.027, Math.PI))
  }
  for (const side of [-1, 1]) {
    hangBulb(dressing, standAt(frame, side * TABLE_REACH, hasAwning ? 2.16 : 1.98, hasAwning ? 0 : 0.12), 0.055, 1.5)
    addPool(new Vector3(side * TABLE_REACH, 0.035, 0).applyMatrix4(frame), 2.1)
  }
  for (const side of [-1, 1]) plantTub(dressing, standAt(frame, side * 2.38, 0, -0.35, Math.PI / 2))
  standChalkboard(dressing, standAt(frame, 0, 0, 1.12), MENU_NAMES[index % MENU_NAMES.length])
}

export function stackChairs({ place }: Dressing, frame: Matrix4, count: number, color: string) {
  for (let layer = 0; layer < count; layer++) place('chair', standAt(frame, 0, layer * 0.13, 0), color)
}

export function serveOlives({ addFine }: Dressing, frame: Matrix4) {
  addFine(frame, 'ceramic', '#b8653a', latheProfile([[0.001, 0.005], [0.03, 0.005], [0.052, 0.035], [0.047, 0.035]], 12))
  addFine(frame, 'skin', '#3b3f22', [
    new CircleGeometry(0.044, 10).rotateX(-Math.PI / 2).translate(0, 0.024, 0),
    ...[0, 1, 2, 3, 4, 5].map(olive =>
      new IcosahedronGeometry(0.012, 0).translate(Math.cos(olive * 1.05) * 0.026, 0.032, Math.sin(olive * 1.05) * 0.026)
    ),
  ])
}
