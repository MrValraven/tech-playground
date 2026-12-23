import { IcosahedronGeometry, Vector3 } from 'three'
import type { Matrix4 } from 'three'
import { latheProfile, placeAt, within } from '../geometryKit'
import type { Dressing } from './dressing'
import { rod } from './workshop'

export type StripePair = readonly [string, string]

export const STRIPES: readonly StripePair[] = [
  ['#d6402f', '#fbf5e6'],
  ['#2c7d56', '#fbf5e6'],
  ['#2a66ab', '#fbf5e6'],
  ['#f0ae2c', '#fbf5e6'],
  ['#d8588a', '#fbf5e6'],
  ['#e36f2a', '#fbf5e6'],
]

const scallopAt = (share: number, count: number) => {
  const fromMiddle = ((share * count) % 1) * 2 - 1
  return Math.sqrt(Math.max(0, 1 - fromMiddle * fromMiddle))
}

interface CanopyOptions {
  width: number
  back: number
  front: number
  backHeight: number
  frontHeight: number
  stripes: StripePair
  stripeCount: number
}

const VALANCE_DROP = 0.24
const COLUMNS_PER_STRIPE = 4

export function stretchCanopy({ paper, random }: Dressing, frame: Matrix4, options: CanopyOptions) {
  const { width, back, front, backHeight, frontHeight, stripes, stripeCount } = options
  const swing = { direction: new Vector3(0, 0, 1).transformDirection(frame), phase: random() * 6 }
  const stripeColor = (column: number) => stripes[column % 2]
  paper.addSheet({
    columns: stripeCount,
    rows: 5,
    frame,
    swing,
    colorAt: stripeColor,
    hangAt: (_, down) => Math.sin(down * Math.PI) * 0.07,
    pointAt: (across, down, target) =>
      target.set(
        (across - 0.5) * width,
        backHeight + (frontHeight - backHeight) * down - Math.sin(down * Math.PI) * 0.07,
        back + (front - back) * down
      ),
  })
  const valance = (edgeHeight: number, edge: number, facing: number) =>
    paper.addSheet({
      columns: stripeCount * COLUMNS_PER_STRIPE,
      rows: 2,
      frame,
      swing,
      colorAt: column => stripeColor(Math.floor(column / COLUMNS_PER_STRIPE)),
      hangAt: (_, down) => down * 0.26,
      pointAt: (across, down, target) =>
        target.set(
          (across - 0.5) * width,
          edgeHeight - down * VALANCE_DROP * (0.62 + 0.38 * scallopAt(across, stripeCount)),
          edge + facing * down * 0.03
        ),
    })
  valance(frontHeight, front, 1)
  valance(backHeight, back, -1)
  const sideStripes = 6
  for (const side of [-1, 1]) {
    paper.addSheet({
      columns: sideStripes * COLUMNS_PER_STRIPE,
      rows: 2,
      frame,
      swing: { direction: new Vector3(1, 0, 0).transformDirection(frame), phase: swing.phase + side },
      colorAt: () => stripes[0],
      hangAt: (_, down) => down * 0.2,
      pointAt: (across, down, target) =>
        target.set(
          (side * width) / 2,
          backHeight + (frontHeight - backHeight) * across - down * VALANCE_DROP * 0.7 * (0.7 + 0.3 * scallopAt(across, sideStripes)),
          back + (front - back) * across
        ),
    })
  }
}

const PANELS = 8
const PANEL_COLUMNS = 3

export function openParasol(dressing: Dressing, frame: Matrix4, stripes: StripePair, radius = 1.32, height = 2.5) {
  const { paper, random, addSturdy } = dressing
  const swing = { direction: new Vector3(0, 0, 1), phase: random() * 6 }
  const drop = 0.42
  const rimAt = (across: number) => {
    const withinPanel = (across * PANELS) % 1
    return 1 - Math.sin(withinPanel * Math.PI) * 0.055
  }
  const panelColor = (column: number) => stripes[Math.floor(column / PANEL_COLUMNS) % 2]
  const around = (across: number, reach: number, y: number, target: Vector3) =>
    target.set(Math.sin(across * Math.PI * 2) * reach, y, Math.cos(across * Math.PI * 2) * reach)
  paper.addSheet({
    columns: PANELS * PANEL_COLUMNS,
    rows: 4,
    frame,
    swing,
    colorAt: panelColor,
    hangAt: (_, down) => down * 0.04,
    pointAt: (across, down, target) =>
      around(across, (0.02 + down * (radius - 0.02)) * (1 - (1 - rimAt(across)) * down), height - down ** 1.25 * drop, target),
  })
  paper.addSheet({
    columns: PANELS * PANEL_COLUMNS,
    rows: 1,
    frame,
    swing,
    colorAt: panelColor,
    hangAt: (_, down) => down * 0.2,
    pointAt: (across, down, target) => around(across, radius * rimAt(across), height - drop - down * 0.16, target),
  })
  addSturdy(frame, 'paintedWood', '#c99b62', [
    rod([0, 0.04, 0], [0, height + 0.06, 0], 0.021, 8),
    latheProfile([[0.001, height + 0.16], [0.03, height + 0.12], [0.016, height + 0.08], [0.028, height + 0.02]], 8),
  ])
  addSturdy(
    frame,
    'paintedWood',
    '#c99b62',
    Array.from({ length: PANELS }, (_, rib) => {
      const angle = (rib / PANELS) * Math.PI * 2
      const reach = radius * 0.55
      return rod(
        [0, height - 0.62, 0],
        [Math.sin(angle) * reach, height - 0.55 ** 1.25 * drop - 0.015, Math.cos(angle) * reach],
        0.007,
        3
      )
    })
  )
  addSturdy(frame, 'iron', '#3a4043', latheProfile([[0.001, 0.07], [0.05, 0.07], [0.2, 0.045], [0.25, 0.02], [0.25, 0]], 16))
}

export function hangBulb({ lightStrings, addGlow, addLamp, random }: Dressing, frame: Matrix4, size = 0.05, glowSize = 1.1) {
  const swing = { direction: new Vector3(0, 0, 1).transformDirection(frame), phase: random() * 6 }
  lightStrings.addForm(new IcosahedronGeometry(size, 1), { color: '#ffd591', frame, swing, shine: 1 })
  lightStrings.addForm(latheProfile([[size * 0.55, size * 0.7], [size * 0.55, size * 1.7], [0.001, size * 1.75]], 6), {
    color: '#20262a',
    frame,
    swing,
  })
  lightStrings.addForm(rod([0, size * 1.6, 0], [0, 0.36, 0], 0.005, 3), { color: '#20262a', frame, swing })
  addGlow(new Vector3().applyMatrix4(frame), glowSize, { swing })
  addLamp(new Vector3().applyMatrix4(frame), 1, 3.6)
}

export function raisePosts({ addSturdy }: Dressing, frame: Matrix4, corners: [number, number, number][], color: string, radius = 0.028) {
  addSturdy(
    frame,
    'paintedWood',
    color,
    corners.map(([x, height, z]) => rod([x, 0, z], [x, height, z], radius, 8))
  )
}

export function standAt(frame: Matrix4, x: number, y: number, z: number, turn = 0) {
  return within(frame, placeAt(x, y, z, turn))
}
