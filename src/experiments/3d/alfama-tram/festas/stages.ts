import { BoxGeometry, CircleGeometry, CylinderGeometry, PlaneGeometry, RingGeometry, Shape, ShapeGeometry, TorusGeometry, Vector3 } from 'three'
import type { Matrix4 } from 'three'
import { block, latheProfile } from '../geometryKit'
import { pickFrom, randomBetween } from '../random'
import { hangBulb, standAt } from './canopies'
import type { Dressing } from './dressing'
import { rod } from './workshop'

const flatOnGround = (geometry: PlaneGeometry | RingGeometry | CircleGeometry) => geometry.rotateX(-Math.PI / 2)

function placeSpeaker({ addSturdy, addFine }: Dressing, frame: Matrix4) {
  addSturdy(frame, 'rubber', '#23242a', [block(0.42, 0.72, 0.36, 0, 0.4, 0), block(0.34, 0.04, 0.3, 0, 0.02, 0)])
  addFine(frame, 'iron', '#3d4048', [
    new CircleGeometry(0.155, 20).translate(0, 0.27, 0.183),
    new CircleGeometry(0.07, 16).translate(0, 0.58, 0.183),
  ])
  addFine(frame, 'zinc', '#a9afb3', [
    new TorusGeometry(0.16, 0.01, 5, 22).translate(0, 0.27, 0.184),
    new TorusGeometry(0.075, 0.008, 5, 16).translate(0, 0.58, 0.184),
    ...[-1, 1].flatMap(side => [0.05, 0.75].map(height => block(0.05, 0.05, 0.05, side * 0.195, height, 0.165))),
  ])
  addFine(frame, 'rubber', '#16171b', new CircleGeometry(0.05, 14).translate(0, 0.27, 0.186))
}

function placeStool({ addSturdy }: Dressing, frame: Matrix4) {
  addSturdy(frame, 'wood', '#a86b38', [
    latheProfile([[0.001, 0.62], [0.15, 0.62], [0.17, 0.605], [0.165, 0.585], [0.001, 0.585]], 18),
    ...[0, 1, 2, 3].map(leg => {
      const angle = (leg / 4) * Math.PI * 2 + 0.78
      return rod([Math.cos(angle) * 0.19, 0, Math.sin(angle) * 0.19], [Math.cos(angle) * 0.1, 0.6, Math.sin(angle) * 0.1], 0.014, 6)
    }),
    new TorusGeometry(0.155, 0.008, 5, 18).rotateX(Math.PI / 2).translate(0, 0.24, 0),
  ])
}

function openGuitarCase({ addFine }: Dressing, frame: Matrix4) {
  const outline: [number, number][] = [[-0.5, 0.05], [-0.36, 0.17], [-0.2, 0.13], [-0.06, 0.15], [0.05, 0.07], [0.48, 0.055]]
  const bodyHalf = (inset: number, height: number) =>
    outline.slice(1).map(([x, reach], index) => {
      const [previousX, previousReach] = outline[index]
      return new BoxGeometry(x - previousX, 0.012, reach + previousReach - inset * 2).translate((x + previousX) / 2, height, 0)
    })
  addFine(frame, 'rubber', '#1d1a1f', bodyHalf(0, 0.012))
  addFine(frame, 'chalk', '#8f1f33', bodyHalf(0.025, 0.02))
  addFine(frame, 'brass', '#e5b95a', Array.from({ length: 16 }, (_, coin) =>
    new CylinderGeometry(0.012, 0.012, 0.004, 8).translate(Math.sin(coin * 2.4) * 0.028 * Math.sqrt(coin) - 0.25, 0.03, Math.cos(coin * 2.4) * 0.024 * Math.sqrt(coin))
  ))
}

export function raiseBuskerStage(dressing: Dressing, frame: Matrix4) {
  const { addSturdy, addSign, addPool, addFine, paper, random } = dressing
  const boards = 16
  const reach = 1.36
  for (let boardIndex = 0; boardIndex < boards; boardIndex++) {
    const z = ((boardIndex + 0.5) / boards - 0.5) * reach * 2
    const halfLength = Math.sqrt(reach * reach - z * z * 0.94)
    addSturdy(frame, 'wood', pickFrom(random, ['#a66e3c', '#b57a45', '#98622f']), block(halfLength * 2, 0.03, (reach * 2) / boards - 0.008, 0, 0.012, z))
  }
  placeSpeaker(dressing, standAt(frame, -0.98, 0.026, -0.42, 0.3))
  placeSpeaker(dressing, standAt(frame, 0.98, 0.026, -0.42, -0.3))
  placeStool(dressing, standAt(frame, 0.42, 0.026, -0.55))
  openGuitarCase(dressing, standAt(frame, 0, 0.026, 1.05))
  addFine(standAt(frame, -0.42, 0.026, 0.42), 'iron', '#2b2e33', [
    latheProfile([[0.001, 0.025], [0.12, 0.02], [0.13, 0]], 14),
    rod([0, 0.02, 0], [0, 1.32, 0], 0.009, 6),
    rod([0, 1.32, 0], [0.24, 1.42, -0.1], 0.007, 5),
    rod([0.24, 1.42, -0.1], [0.31, 1.45, -0.13], 0.022, 8, 0.028),
  ])
  const backdrop = standAt(frame, 0, 0, -0.98)
  addSturdy(backdrop, 'paintedWood', '#3b2a3a', [
    ...[-1, 1].map(side => rod([side * 1.4, 0, 0], [side * 1.4, 2.75, 0], 0.032, 8)),
    ...[-1, 1].map(side => block(0.42, 0.05, 0.42, side * 1.4, 0.025, 0)),
    rod([-1.4, 2.7, 0], [1.4, 2.7, 0], 0.024, 8),
  ])
  const curtain = ['#a3283d', '#8c1f33']
  paper.addSheet({
    columns: 40,
    rows: 7,
    frame: backdrop,
    swing: { direction: new Vector3(0, 0, 1).transformDirection(backdrop), phase: random() * 6 },
    colorAt: column => curtain[column % 2],
    reachAt: (_, down) => down * down * 0.35,
    hangAt: (_, down) => down * 0.2,
    pointAt: (across, down, target) =>
      target.set((across - 0.5) * 2.7, 2.36 - down * 1.95, Math.sin(across * Math.PI * 26) * 0.035 * (0.4 + down * 0.6)),
  })
  addSturdy(backdrop, 'paintedWood', '#3b2a3a', block(1.72, 0.47, 0.045, 0, 2.6, 0.03))
  addSign('fado', 1.64, 0.41, standAt(backdrop, 0, 2.6, 0.056))
  addSign('fado', 1.64, 0.41, standAt(backdrop, 0, 2.6, 0.005, Math.PI))
  for (const side of [-1, 1]) hangBulb(dressing, standAt(backdrop, side * 1.12, 2.28, 0.12), 0.055, 1.5)
  addPool(new Vector3(0, 0.04, 0.3).applyMatrix4(frame), 2.6)
}

const FLOOR_PAINT = { base: '#b9653f', cream: '#f4e6c6', yellow: '#efb63a', blue: '#2f76b5', green: '#3d8f5c', coral: '#e8705a' } as const

function paintPetalRing({ addFine }: Dressing, frame: Matrix4, count: number, from: number, to: number, fullness: number, color: string, isShifted = false) {
  const petals = Array.from({ length: count }, (_, index) => {
    const angle = ((index + (isShifted ? 0.5 : 0)) / count) * Math.PI * 2
    const steps = 9
    const petal = new Shape()
    const pointAt = (share: number, side: number): [number, number] => {
      const reach = from + (to - from) * share
      const spread = Math.sin(share ** 0.8 * Math.PI) * (Math.PI / count) * fullness * side
      return [Math.cos(angle + spread) * reach, Math.sin(angle + spread) * reach]
    }
    petal.moveTo(...pointAt(0, 1))
    for (let step = 1; step <= steps; step++) petal.lineTo(...pointAt(step / steps, 1))
    for (let step = steps - 1; step > 0; step--) petal.lineTo(...pointAt(step / steps, -1))
    return new ShapeGeometry(petal).rotateX(-Math.PI / 2)
  })
  addFine(frame, 'paintedWood', color, petals)
}

export function paintDanceFloor(dressing: Dressing, frame: Matrix4) {
  const { addFine, addPool } = dressing
  const layer = (height: number) => standAt(frame, 0, 0.018 + height, 0)
  const ring = (height: number, inner: number, outer: number, color: string) =>
    addFine(layer(height), 'paintedWood', color, flatOnGround(new RingGeometry(inner, outer, 56)))
  addFine(layer(0), 'paintedWood', FLOOR_PAINT.base, flatOnGround(new CircleGeometry(2.35, 56)))
  ring(0.004, 2.2, 2.35, FLOOR_PAINT.cream)
  ring(0.004, 2.08, 2.12, FLOOR_PAINT.yellow)
  paintPetalRing(dressing, layer(0.004), 12, 1.05, 2.02, 0.86, FLOOR_PAINT.blue, true)
  paintPetalRing(dressing, layer(0.007), 12, 1.22, 1.9, 0.5, FLOOR_PAINT.cream, true)
  paintPetalRing(dressing, layer(0.01), 12, 0.62, 1.62, 0.8, FLOOR_PAINT.yellow)
  paintPetalRing(dressing, layer(0.013), 12, 0.78, 1.44, 0.46, FLOOR_PAINT.coral)
  addFine(layer(0.015), 'paintedWood', FLOOR_PAINT.cream, flatOnGround(new CircleGeometry(0.7, 40)))
  paintPetalRing(dressing, layer(0.018), 8, 0.06, 0.64, 0.8, FLOOR_PAINT.green)
  addFine(layer(0.021), 'paintedWood', FLOOR_PAINT.yellow, flatOnGround(new CircleGeometry(0.16, 24)))
  addPool(new Vector3(0, 0.055, 0).applyMatrix4(frame), 3.4)
}

export function scatterConfetti({ addFine, random }: Dressing, area: { left: number; right: number; from: number; to: number; level: number }, frame: Matrix4) {
  const colors = ['#e5352b', '#f8bd22', '#2fa05c', '#2b7fd0', '#f0689f', '#fdf6e6'] as const
  for (const color of colors) {
    addFine(
      frame,
      'chalk',
      color,
      Array.from({ length: 95 }, () =>
        flatOnGround(new PlaneGeometry(randomBetween(random, 0.03, 0.065), randomBetween(random, 0.02, 0.045)))
          .rotateY(random() * Math.PI)
          .translate(
            randomBetween(random, area.left, area.right),
            area.level + randomBetween(random, 0.02, 0.028),
            area.from + (area.to - area.from) * random()
          )
      )
    )
  }
}
