import { CylinderGeometry, IcosahedronGeometry, SphereGeometry, TorusGeometry, Vector3 } from 'three'
import type { BufferGeometry, Matrix4 } from 'three'
import { block, framedPanel, latheProfile, merge } from '../geometryKit'
import { pickFrom } from '../random'
import { hangBulb, standAt } from './canopies'
import type { Dressing } from './dressing'
import type { SignName } from './signAtlas'
import { rod } from './workshop'

const SIDES = 8
const RADIUS = 1.2
const FACE_REACH = RADIUS * Math.cos(Math.PI / SIDES)
const FACE_WIDTH = 2 * RADIUS * Math.sin(Math.PI / SIDES)
const GREEN = '#1d5a43'
const DEEP_GREEN = '#154534'
const GOLD = '#d9a94a'
const CREAM = '#f3e8cf'

const eightSided = (geometry: BufferGeometry) => {
  const faceted = merge([geometry])
  faceted.rotateY(Math.PI / SIDES)
  faceted.computeVertexNormals()
  return faceted
}
const slab = (top: number, bottom: number, height: number, y: number) =>
  eightSided(new CylinderGeometry(top, bottom, height, SIDES).translate(0, y + height / 2, 0))

const sideNames: Partial<Record<number, SignName>> = { 0: 'quiosque', 1: 'ginjinha', 7: 'esplanada', 4: 'quiosque', 2: 'petiscos', 6: 'petiscos' }
const CLOSED_SIDES = new Set([3, 4, 5])

function brewCoffee({ addFine, place, random }: Dressing, frame: Matrix4) {
  addFine(frame, 'paint', '#a3283d', [block(0.44, 0.2, 0.2, 0, 0.3, -0.03), block(0.44, 0.07, 0.3, 0, 0.055, 0)])
  addFine(frame, 'zinc', '#d3d8da', [
    block(0.46, 0.018, 0.23, 0, 0.408, -0.03),
    block(0.46, 0.014, 0.32, 0, 0.097, 0),
    block(0.4, 0.18, 0.03, 0, 0.19, -0.1),
    ...[-0.21, 0.21].map(x => rod([x, 0, -0.1], [x, 0.4, -0.1], 0.012, 8)),
    ...[-0.11, 0.11].flatMap(x => [
      rod([x, 0.21, 0.03], [x, 0.16, 0.03], 0.034, 12),
      rod([x - 0.012, 0.165, 0.03], [x - 0.012, 0.14, 0.03], 0.005, 5),
      rod([x + 0.012, 0.165, 0.03], [x + 0.012, 0.14, 0.03], 0.005, 5),
    ]),
    rod([0.235, 0.33, 0.04], [0.25, 0.14, 0.09], 0.006, 5),
  ])
  addFine(frame, 'rubber', '#1b1c1f', [-0.11, 0.11].map(x => rod([x, 0.178, 0.05], [x, 0.17, 0.17], 0.011, 7)))
  addFine(frame, 'ceramic', '#fbf7ec', new CylinderGeometry(0.03, 0.03, 0.01, 14).rotateX(Math.PI / 2).translate(0, 0.32, 0.074))
  addFine(frame, 'brass', '#e2b04c', [
    new TorusGeometry(0.031, 0.005, 5, 16).translate(0, 0.32, 0.076),
    new SphereGeometry(0.07, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.417, -0.03),
    rod([0, 0.48, -0.03], [0, 0.52, -0.03], 0.008, 6),
  ])
  for (const x of [-0.17, 0.17]) {
    for (const lift of [0, 0.036]) place('coffee', standAt(frame, x, 0.415 + lift, -0.03, random() * 6))
  }
}

export function buildKiosk(dressing: Dressing, frame: Matrix4) {
  const { addSturdy, addFine, addSign, addPool, addGlow, place, paper, random } = dressing
  addSturdy(frame, 'stone', '#d9cfbc', [slab(1.36, 1.38, 0.14, 0), slab(1.28, 1.3, 0.06, 0.14)])
  addSturdy(frame, 'marble', '#efe7da', eightSided(latheProfile([[0.92, 1.06], [1.44, 1.06], [1.44, 1.105], [0.92, 1.105], [0.92, 1.06]], SIDES)))
  addSturdy(frame, 'paint', GOLD, [slab(1.4, 1.3, 0.04, 1.02), slab(1.34, 1.34, 0.035, 2.32), slab(1.44, 1.36, 0.05, 2.7)])
  addSturdy(frame, 'paint', GREEN, [slab(1.3, 1.3, 0.36, 2.35), slab(1.5, 1.46, 0.05, 2.75)])
  addSturdy(frame, 'paintedWood', '#8a5a34', slab(1.12, 1.12, 0.04, 0.2))

  for (let side = 0; side < SIDES; side++) {
    const angle = (side / SIDES) * Math.PI * 2
    const face = standAt(frame, Math.sin(angle) * FACE_REACH, 0, Math.cos(angle) * FACE_REACH, angle)
    addSturdy(face, 'paint', GREEN, block(FACE_WIDTH, 0.84, 0.05, 0, 0.61, 0))
    addSturdy(face, 'paint', DEEP_GREEN, framedPanel(FACE_WIDTH - 0.12, 0.74, 0.05, 0.03, 0, 0.24, 0.03))
    addFine(face, 'paint', GOLD, [
      framedPanel(FACE_WIDTH - 0.26, 0.6, 0.014, 0.012, 0, 0.31, 0.032),
      new TorusGeometry(0.15, 0.011, 4, 20).translate(0, 0.61, 0.032),
      new TorusGeometry(0.07, 0.009, 4, 14).translate(0, 0.61, 0.034),
      ...[0, 1, 2, 3].map(petal =>
        new TorusGeometry(0.042, 0.008, 4, 10).translate(Math.cos((petal * Math.PI) / 2) * 0.108, 0.61 + Math.sin((petal * Math.PI) / 2) * 0.108, 0.034)
      ),
    ])
    const cornerAngle = angle + Math.PI / SIDES
    const corner = standAt(frame, Math.sin(cornerAngle) * (RADIUS + 0.02), 0, Math.cos(cornerAngle) * (RADIUS + 0.02), cornerAngle)
    addSturdy(corner, 'paint', DEEP_GREEN, [
      latheProfile([[0.06, 0.18], [0.06, 0.28], [0.042, 0.32], [0.042, 0.98], [0.055, 1.02]], 8),
      latheProfile([[0.05, 1.1], [0.05, 1.16], [0.028, 1.2], [0.034, 1.5], [0.026, 1.95], [0.045, 2.02], [0.028, 2.07], [0.06, 2.3]], 8),
    ])
    addFine(corner, 'paint', GOLD, latheProfile([[0.044, 1.99], [0.053, 2.02], [0.044, 2.05]], 8))
    addFine(face, 'paint', DEEP_GREEN, [
      ...[-1, 1].flatMap(edge => [
        new TorusGeometry(0.22, 0.011, 4, 10, Math.PI / 2).rotateZ(edge === 1 ? 0 : Math.PI / 2).translate(edge * (FACE_WIDTH / 2 - 0.25), 2.08, 0.03),
        new TorusGeometry(0.055, 0.009, 4, 12).translate(edge * (FACE_WIDTH / 2 - 0.09), 2.24, 0.03),
      ]),
    ])
    if (CLOSED_SIDES.has(side)) {
      addSturdy(face, 'paint', GREEN, block(FACE_WIDTH, 1.22, 0.04, 0, 1.71, 0))
      addSturdy(face, 'paint', DEEP_GREEN, framedPanel(FACE_WIDTH - 0.14, 1.08, 0.05, 0.03, 0, 1.16, 0.025))
      for (const [shelf, height] of [1.3, 1.62, 1.94].entries()) {
        addFine(face, 'wood', '#b98148', block(FACE_WIDTH - 0.06, 0.022, 0.17, 0, height, -0.12))
        for (let bottle = 0; bottle < 8; bottle++) {
          const x = -0.35 + bottle * 0.1
          const glassColor = pickFrom(random, ['#8f1f2c', '#a92a35', '#c98a2b', '#2f6b45', '#e6dcc2', '#7a1626'])
          if (shelf === 1 && bottle % 3 === 1) place('tumbler', standAt(face, x, height + 0.012, -0.12))
          else place('bottle', standAt(face, x, height + 0.012, -0.12).scale(new Vector3(1, 0.86, 1)), glassColor)
        }
      }
    }
    const name = sideNames[side]
    if (name) addSign(name, FACE_WIDTH - 0.02, 0.24, standAt(frame, Math.sin(angle) * 1.215, 2.53, Math.cos(angle) * 1.215, angle))
    const eaveFace = standAt(frame, Math.sin(angle) * 1.375, 2.8, Math.cos(angle) * 1.375, angle)
    const eaveWidth = 2 * 1.375 * Math.tan(Math.PI / SIDES)
    addFine(
      eaveFace,
      'paint',
      CREAM,
      Array.from({ length: 7 }, (_, ring) => {
        const x = ((ring + 0.5) / 7 - 0.5) * eaveWidth
        return merge([
          new TorusGeometry(0.058, 0.01, 4, 12).translate(x, -0.1, 0.02),
          new CylinderGeometry(0.001, 0.02, 0.07, 5).rotateX(Math.PI).translate(x, -0.19, 0.02),
        ])
      })
    )
    addFine(eaveFace, 'paint', GOLD, [
      block(eaveWidth, 0.02, 0.02, 0, -0.03, 0.02),
      ...Array.from({ length: 5 }, (_, spike) => {
        const x = ((spike + 0.5) / 5 - 0.5) * eaveWidth
        return merge([
          new CylinderGeometry(0.001, 0.018, 0.13, 5).translate(x, 0.075, 0.02),
          new SphereGeometry(0.018, 6, 4).translate(x, 0.02, 0.02),
        ])
      }),
    ])
    if ([7, 0, 1].includes(side)) {
      const stripes = [CREAM, '#b3283a']
      const awning = standAt(frame, Math.sin(angle) * FACE_REACH, 0, Math.cos(angle) * FACE_REACH, angle)
      const spread = 1.24
      paper.addSheet({
        columns: 8,
        rows: 3,
        frame: awning,
        colorAt: column => stripes[column % 2],
        pointAt: (across, down, target) =>
          target.set((across - 0.5) * FACE_WIDTH * (1 + down * (spread - 1) * 1.7), 2.33 - down * 0.24 + down * down * 0.03, 0.09 + down * 0.52),
      })
      paper.addSheet({
        columns: 32,
        rows: 1,
        frame: awning,
        swing: { direction: new Vector3(0, 0, 1).transformDirection(awning), phase: side },
        colorAt: column => stripes[Math.floor(column / 4) % 2],
        hangAt: (_, down) => down * 0.15,
        pointAt: (across, down, target) =>
          target.set((across - 0.5) * FACE_WIDTH * (1 + (spread - 1) * 1.7), 2.12 - down * (0.09 + 0.05 * Math.abs(Math.sin(across * Math.PI * 8))), 0.61),
      })
    }
    const bulbSpot = new Vector3(Math.sin(cornerAngle) * 1.52, 2.7, Math.cos(cornerAngle) * 1.52).applyMatrix4(frame)
    paper.addForm(new IcosahedronGeometry(0.04, 1), { color: '#ffd38a', frame: standAt(frame, Math.sin(cornerAngle) * 1.52, 2.7, Math.cos(cornerAngle) * 1.52), shine: 1 })
    addGlow(bulbSpot, 0.7)
  }

  const dome: [number, number][] = [[1.44, 2.8], [1.34, 2.86], [1.24, 2.95], [1.16, 3.1], [1.02, 3.3], [0.8, 3.48], [0.52, 3.62], [0.3, 3.7], [0.2, 3.78]]
  addSturdy(frame, 'paint', GREEN, eightSided(latheProfile([...dome].reverse(), SIDES)))
  addFine(
    frame,
    'paint',
    GOLD,
    Array.from({ length: SIDES }, (_, rib) => {
      const angle = ((rib + 0.5) / SIDES) * Math.PI * 2
      return merge(
        dome.slice(1).map(([reach, height], step) => {
          const [previousReach, previousHeight] = dome[step]
          return rod(
            [Math.sin(angle) * previousReach, previousHeight, Math.cos(angle) * previousReach],
            [Math.sin(angle) * reach, height, Math.cos(angle) * reach],
            0.017,
            5
          )
        })
      )
    })
  )
  addSturdy(frame, 'brass', '#e2b04c', latheProfile([[0.001, 4.3], [0.012, 4.2], [0.02, 4.1], [0.055, 4.04], [0.06, 3.99], [0.03, 3.93], [0.05, 3.88], [0.1, 3.84], [0.11, 3.79], [0.2, 3.76]], 14))

  for (const [x, z] of [[-0.45, 1.2], [0.1, 1.24], [0.52, 1.16]]) place('coffee', standAt(frame, x, 1.105, z, random() * 6))
  for (let glass = 0; glass < 5; glass++) place('tumbler', standAt(frame, -0.2 + glass * 0.085, 1.105, 1.16).scale(new Vector3(0.7, 0.55, 0.7)), '#ff8a80')
  place('bottle', standAt(frame, 0.32, 1.105, 1.14), '#8f1f2c')
  for (let tart = 0; tart < 6; tart++) {
    const angle = tart * 1.05
    place('custardTart', standAt(frame, -0.72 + Math.cos(angle) * 0.05, 1.12, 1.03 + Math.sin(angle) * 0.05))
  }
  addFine(standAt(frame, -0.72, 1.105, 1.03), 'ceramic', '#f7f3ea', latheProfile([[0.001, 0.012], [0.1, 0.012], [0.115, 0.02]], 16))
  brewCoffee(dressing, standAt(frame, 0.82, 1.105, 0.82, 0.785))
  hangBulb(dressing, standAt(frame, 0, 1.95, 0.1), 0.075, 2.6)
  addPool(new Vector3(0, 0.035, 1.2).applyMatrix4(frame), 3)
}
