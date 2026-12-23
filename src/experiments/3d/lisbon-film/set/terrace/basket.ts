import { Color, Group, Matrix4, Mesh, Vector3 } from 'three'
import { createRandom, pickFrom, randomBetween } from '../../../alfama-tram/random'
import { drapeLining } from './lining'
import { BASKET, basketRing } from './basketShape'
import { createPieceTray, disposeMeshes } from './pieceTray'
import type { PieceTray } from './pieceTray'
import { mix, sheet } from './shapeTools'
import { terraceFinishes } from './terraceFinishes'

const WILLOWS = ['#c99a5b', '#b98849', '#d3a868', '#c08f52', '#ad7c40', '#cfa263']
const SPACING = 0.0068
const FULL_TURN = Math.PI * 2

type Course = (angle: number, target: Vector3) => Vector3

const middle = new Vector3()
const ahead = new Vector3()
const outward = new Vector3()
const upward = new Vector3()

function willow(tray: PieceTray, course: Course, radius: number, steps: number, color: string, sides = 5) {
  const shade = new Color(color)
  const point = (across: number, down: number, target: Vector3) => {
    const angle = down * FULL_TURN
    const around = across * FULL_TURN
    course(angle, middle)
    course(angle + 0.004, ahead).sub(middle).normalize()
    outward.set(middle.x, 0, middle.z).addScaledVector(ahead, -(middle.x * ahead.x + middle.z * ahead.z)).normalize()
    upward.crossVectors(ahead, outward)
    return target.copy(middle).addScaledVector(outward, Math.cos(around) * radius).addScaledVector(upward, Math.sin(around) * radius)
  }
  tray.add('wicker', sheet(sides, steps, point, { color: shade, uvAcross: 0.05, uvDown: 5, isFlipped: true }))
}

function weaveWalls(tray: PieceTray) {
  const random = createRandom(613)
  const rows = Math.floor((BASKET.height - 0.016) / SPACING)
  for (let row = 0; row < rows; row++) {
    const height = 0.008 + row * SPACING
    const isEven = row % 2 === 0
    const wander = random() * 6
    const course: Course = (angle, target) => {
      const weave = Math.cos((BASKET.stakes / 2) * angle) * (isEven ? 1 : -1)
      return basketRing(angle, height + Math.sin(angle * 3 + wander) * 0.0007, 0.0004 + weave * 0.0034, target)
    }
    willow(tray, course, randomBetween(random, 0.0029, 0.0035), BASKET.stakes * 4, pickFrom(random, WILLOWS))
  }
  for (let stake = 0; stake < BASKET.stakes; stake++) {
    const angle = (stake / BASKET.stakes) * FULL_TURN
    const color = new Color(pickFrom(random, WILLOWS)).multiplyScalar(0.92)
    tray.add(
      'wicker',
      sheet(
        6,
        8,
        (across, down, target) => {
          const around = across * FULL_TURN
          basketRing(angle, 0.002 + down * (BASKET.height - 0.004), Math.cos(around) * 0.0026, target)
          target.x -= Math.sin(angle) * Math.sin(around) * 0.0026
          target.z += Math.cos(angle) * Math.sin(around) * 0.0026
          return target
        },
        { color, uvAcross: 0.05, uvDown: 1 }
      )
    )
  }
}

function plaitEdge(tray: PieceTray, height: number, spread: number, thickness: number) {
  const strands = 3
  for (let strand = 0; strand < strands; strand++) {
    const course: Course = (angle, target) => {
      const turn = angle * 23 + (strand / strands) * FULL_TURN
      return basketRing(angle, height + Math.sin(turn) * spread * 0.8, Math.cos(turn) * spread, target)
    }
    willow(tray, course, thickness, 330, WILLOWS[strand * 2], 8)
  }
}

function bendHandles(tray: PieceTray) {
  for (const side of [-1, 1]) {
    for (let strand = 0; strand < 3; strand++) {
      tray.add(
        'wicker',
        sheet(
          8,
          64,
          (across, down, target) => {
            const share = down * 2 - 1
            const arch = Math.sqrt(Math.max(0, 1 - share ** 4))
            const turn = down * 34 + (strand / 3) * FULL_TURN
            const around = across * FULL_TURN
            const reach = Math.cos(turn) * 0.0046 + Math.cos(around) * 0.0043
            const beside = Math.sin(turn) * 0.0046 + Math.sin(around) * 0.0043
            return target.set(side * (BASKET.top.x + 0.004 - arch * 0.012 + reach), BASKET.height - 0.03 + arch * 0.078 + beside * Math.abs(share) * 0.3 + reach * arch * 0.6, share * 0.062 + beside * (1 - Math.abs(share) * 0.4))
          },
          { color: WILLOWS[strand + 1], uvAcross: 0.05, uvDown: 0.6, isFlipped: side > 0 }
        )
      )
    }
  }
}

function layBottom(tray: PieceTray) {
  tray.add('wicker', sheet(40, 2, (across, down, target) => basketRing(across * FULL_TURN, 0.004, 0, target).multiply(ahead.set(down, 1, down)), { color: '#9d7038', isFlipped: true }))
}

export function createBasket() {
  const group = new Group()
  const tray = createPieceTray()
  weaveWalls(tray)
  plaitEdge(tray, BASKET.height, 0.0056, 0.0052)
  plaitEdge(tray, 0.005, 0.003, 0.0042)
  bendHandles(tray)
  layBottom(tray)
  const wicker = tray.build()
  const lining = new Mesh(drapeLining(), terraceFinishes.cotton)
  lining.castShadow = true
  lining.receiveShadow = true
  group.add(wicker, lining)
  group.applyMatrix4(new Matrix4().makeTranslation(BASKET.x, BASKET.seat, BASKET.z))
  let openShare = 0

  return {
    group,
    unfold(share: number) {
      openShare = mix(0, 1, Math.min(1, Math.max(0, share)))
    },
    show() {
      if (lining.morphTargetInfluences) lining.morphTargetInfluences[0] = 1 - openShare
    },
    dispose() {
      disposeMeshes(group)
    },
  }
}
