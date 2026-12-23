import { CylinderGeometry, Vector3 } from 'three'
import type { Matrix4 } from 'three'
import { block, latheProfile } from '../geometryKit'
import { pickFrom, randomBetween } from '../random'
import { serveOlives, standChalkboard } from './cafe'
import { hangBulb, standAt } from './canopies'
import type { Dressing } from './dressing'
import { rod } from './workshop'

const GRILL_HEIGHT = 0.82
const GRILL_LENGTH = 1.3
const GRILL_RADIUS = 0.31

function lightCoals({ paper, addGlow, addLamp, smokes, random }: Dressing, frame: Matrix4) {
  paper.addSheet({
    columns: 26,
    rows: 10,
    frame,
    shine: -1,
    colorAt: () => pickFrom(random, ['#1d1715', '#2b211d', '#3a302b', '#151110']),
    pointAt: (across, down, target) =>
      target.set(
        (across - 0.5) * (GRILL_LENGTH - 0.05),
        GRILL_HEIGHT - 0.085 + Math.sin(across * 71) * Math.sin(down * 23) * 0.018,
        (down - 0.5) * (GRILL_RADIUS * 2 - 0.05)
      ),
  })
  addLamp(new Vector3(0, GRILL_HEIGHT + 0.25, 0).applyMatrix4(frame), 0.5, 2)
  for (const x of [-0.38, 0, 0.38]) {
    const center = new Vector3(x, GRILL_HEIGHT + 0.04, 0).applyMatrix4(frame)
    addGlow(center, 0.95, { color: '#ff5a1c', isEmber: true })
    smokes.push(new Vector3(x, GRILL_HEIGHT + 0.12, 0).applyMatrix4(frame))
  }
}

function buildDrumGrill(dressing: Dressing, frame: Matrix4) {
  const { addSturdy, addFine, place, random } = dressing
  const halfDrum = new CylinderGeometry(GRILL_RADIUS, GRILL_RADIUS, GRILL_LENGTH, 18, 1, true, Math.PI / 2, Math.PI)
    .rotateX(Math.PI / 2)
    .rotateY(Math.PI / 2)
  halfDrum.computeBoundingBox()
  const isInverted = (halfDrum.boundingBox?.max.y ?? 0) > 0.1
  if (isInverted) halfDrum.rotateX(Math.PI)
  addSturdy(standAt(frame, 0, GRILL_HEIGHT, 0), 'iron', '#2b2826', halfDrum)
  addSturdy(standAt(frame, 0, GRILL_HEIGHT, 0), 'iron', '#34302d', [
    ...[-1, 1].map(side =>
      new CylinderGeometry(GRILL_RADIUS, GRILL_RADIUS, 0.012, 18, 1, false, 0, Math.PI)
        .rotateX(Math.PI / 2)
        .rotateZ(-Math.PI / 2)
        .rotateY(Math.PI / 2)
        .translate((side * GRILL_LENGTH) / 2, 0, 0)
    ),
    ...[-1, 1].map(side => block(GRILL_LENGTH + 0.05, 0.03, 0.03, 0, 0, side * GRILL_RADIUS)),
    ...[-1, 1].flatMap(side => [-1, 1].map(end => rod([side * 0.55, -0.2, end * 0.2], [side * 0.6, -GRILL_HEIGHT, end * 0.3], 0.018, 6))),
    ...[-1, 1].map(side => rod([side * 0.585, -0.58, -0.26], [side * 0.585, -0.58, 0.26], 0.012, 5)),
  ])
  const rackHeight = GRILL_HEIGHT + 0.035
  addFine(frame, 'zinc', '#8f9698', [
    ...Array.from({ length: 27 }, (_, bar) => rod([-0.62 + bar * 0.0477, rackHeight, -0.3], [-0.62 + bar * 0.0477, rackHeight, 0.3], 0.004, 3)),
    ...[-0.29, 0, 0.29].map(z => rod([-0.65, rackHeight - 0.006, z], [0.65, rackHeight - 0.006, z], 0.007, 4)),
    ...[-1, 1].map(side => rod([side * 0.65, rackHeight, -0.1], [side * 0.82, rackHeight + 0.02, 0], 0.008, 4)),
    ...[-1, 1].map(side => rod([side * 0.65, rackHeight, 0.1], [side * 0.82, rackHeight + 0.02, 0], 0.008, 4)),
  ])
  for (let row = 0; row < 2; row++) {
    for (let fish = 0; fish < 16; fish++) {
      const isPepper = row === 1 && fish > 13
      const x = -0.57 + fish * 0.0755
      const z = -0.135 + row * 0.25
      if (isPepper) {
        place('fruit', standAt(frame, x, rackHeight + 0.03, z, 0).scale(new Vector3(0.027, 0.024, 0.085)), pickFrom(random, ['#4f8a34', '#c7331f', '#6b9a3a']))
        continue
      }
      const turn = Math.PI / 2 + (row === 0 ? 0 : Math.PI) + randomBetween(random, -0.1, 0.1)
      const size = randomBetween(random, 1.32, 1.46)
      place('sardine', standAt(frame, x, rackHeight + 0.018, z, turn).scale(new Vector3(size, size * 1.15, size)), pickFrom(random, ['#f2dcb8', '#d9b27c', '#c4935c', '#efe6d6']))
    }
  }
}

function layServingTable(dressing: Dressing, frame: Matrix4) {
  const { addSturdy, addFine, place, random, paper } = dressing
  const top = 0.86
  const width = 1.05
  const depth = 0.62
  addSturdy(frame, 'wood', '#a06a3a', [
    block(width, 0.04, depth, 0, top - 0.02, 0),
    ...[-1, 1].flatMap(side => [-1, 1].map(end => block(0.05, top - 0.04, 0.05, side * (width / 2 - 0.05), (top - 0.04) / 2, end * (depth / 2 - 0.05)))),
    block(width - 0.1, 0.03, depth - 0.1, 0, 0.3, 0),
  ])
  const checks = 14
  const swing = { direction: new Vector3(0, 0, 1).transformDirection(frame), phase: random() * 6 }
  const checkColor = (column: number, row: number) => ((column + row) % 2 === 0 ? '#d3392c' : '#fbf5e6')
  paper.addSheet({
    columns: checks,
    rows: 8,
    frame,
    colorAt: checkColor,
    pointAt: (across, down, target) => target.set((across - 0.5) * (width + 0.02), top + 0.004, (down - 0.5) * (depth + 0.02)),
  })
  paper.addSheet({
    columns: checks,
    rows: 3,
    frame,
    swing,
    colorAt: checkColor,
    hangAt: (_, down) => down * 0.22,
    pointAt: (across, down, target) => target.set((across - 0.5) * (width + 0.02), top + 0.004 - down * 0.24, depth / 2 + 0.012 + Math.sin(across * 26) * 0.01 * down),
  })
  const basket = standAt(frame, -0.3, top, 0.08)
  addFine(basket, 'wood', '#b98448', [
    latheProfile([[0.001, 0.012], [0.13, 0.012], [0.175, 0.09], [0.183, 0.1], [0.17, 0.1]], 16),
    latheProfile([[0.158, 0.045], [0.164, 0.053], [0.166, 0.061]], 16),
  ])
  for (let loaf = 0; loaf < 9; loaf++) {
    const angle = loaf * 2.39996
    const reach = loaf < 6 ? 0.085 : 0.03
    place('loaf', standAt(basket, Math.cos(angle) * reach, loaf < 6 ? 0.085 : 0.145, Math.sin(angle) * reach, angle), pickFrom(random, ['#ffffff', '#efd6b4']))
  }
  for (const [x, z] of [[0.12, -0.14], [0.36, -0.1], [0.24, 0.17]]) {
    const plate = standAt(frame, x, top + 0.005, z)
    addFine(plate, 'ceramic', '#f7f4ec', latheProfile([[0.001, 0.007], [0.07, 0.006], [0.115, 0.022], [0.11, 0.026]], 18))
    for (let fish = 0; fish < 3; fish++) {
      place('sardine', standAt(plate, 0, 0.022, -0.04 + fish * 0.036, randomBetween(random, -0.15, 0.15)), pickFrom(random, ['#e6c593', '#cfa26a']))
    }
    place('fruit', standAt(plate, 0.02, 0.026, 0.075).scale(new Vector3(0.028, 0.012, 0.016)), '#f7d32e')
  }
  serveOlives(dressing, standAt(frame, -0.02, top + 0.005, 0.22))
  for (const [x, z] of [[-0.45, -0.2], [-0.37, -0.23], [-0.29, -0.2]]) place('tumbler', standAt(frame, x, top, z))
  place('bottle', standAt(frame, -0.18, top, -0.22), '#7c9a3a')
  place('bottle', standAt(frame, -0.09, top, -0.24), '#dfe6cf')
}

export function fireUpGrill(dressing: Dressing, frame: Matrix4) {
  const { addSturdy, addSign, addPool } = dressing
  const grillFrame = standAt(frame, -0.35, 0, 0)
  buildDrumGrill(dressing, grillFrame)
  lightCoals(dressing, grillFrame)
  layServingTable(dressing, standAt(frame, 1.12, 0, 0))
  addSturdy(frame, 'paintedWood', '#2d4a63', [
    rod([1.78, 0, -0.42], [1.78, 2.75, -0.42], 0.03, 8),
    rod([-1.32, 0, -0.42], [-1.32, 2.75, -0.42], 0.03, 8),
    rod([-1.32, 2.72, -0.42], [1.78, 2.72, -0.42], 0.022, 6),
  ])
  const board = standAt(frame, 0.23, 2.46, -0.42)
  addSturdy(board, 'paintedWood', '#2d4a63', block(1.72, 0.47, 0.045))
  addSign('sardinhas', 1.64, 0.41, standAt(board, 0, 0, 0.024))
  addSign('sardinhas', 1.64, 0.41, standAt(board, 0, 0, -0.024, Math.PI))
  hangBulb(dressing, standAt(frame, -1.0, 2.34, -0.42), 0.055, 1.4)
  hangBulb(dressing, standAt(frame, 1.45, 2.34, -0.42), 0.055, 1.4)
  addPool(new Vector3(0.2, 0.035, 0.5).applyMatrix4(frame), 2.6)
  standChalkboard(dressing, standAt(frame, -1.45, 0, 0.55), 'menuGrill')
  addSturdy(standAt(frame, -1.25, 0, -0.75), 'chalk', '#2a2523', [
    latheProfile([[0.001, 0.02], [0.16, 0.02], [0.2, 0.2], [0.17, 0.42], [0.1, 0.47], [0.001, 0.48]], 12),
  ])
}
