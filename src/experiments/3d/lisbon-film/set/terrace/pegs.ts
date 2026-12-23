import { Color, Euler, Group, InstancedMesh, MathUtils, Matrix4, Quaternion, Vector3 } from 'three'
import { createPegFall } from './pegFall'
import { movedPoint } from './lineShape'
import type { LineMotion } from './lineShape'
import { PIVOT_HEIGHT, carvePegHalf, windPegSpring } from './pegShape'
import { terraceFinishes } from './terraceFinishes'

export type ShawlPeg = 'left' | 'right'
export type JacketPeg = 'jacketLeft' | 'jacketRight'
type PegName = ShawlPeg | JacketPeg | 'spareOne' | 'spareTwo' | 'spareThree' | 'spareFour'

export const PEG_PLACES: Record<PegName, number> = {
  left: 10.2,
  right: 11.45,
  jacketLeft: 9.585,
  jacketRight: 9.855,
  spareOne: 11.72,
  spareTwo: 11.775,
  spareThree: 11.93,
  spareFour: 12.06,
}

const NAMES = Object.keys(PEG_PLACES) as PegName[]
const WOODS = ['#d9b98c', '#cfae83', '#d2b48c', '#c8a87e', '#d8b27c', '#bfa27c', '#d6bd98', '#c79f6d']
const LEANS = [0.05, -0.06, 0.03, -0.035, 0.16, -0.12, 0.05, -0.22]
const TURNS = [0.12, -0.16, 0.1, -0.08, 0.3, -0.12, 0.42, 0.1]
const JACKET_PEGS = new Set<PegName>(['jacketLeft', 'jacketRight'])
const PINCH = 0.008
const GAPING = 0.17

const upright = new Quaternion()
const lean = new Euler()
const place = new Vector3()
const full = new Vector3(1, 1, 1)
const none = new Vector3(0, 0, 0)
const pegFrame = new Matrix4()
const halfFrame = new Matrix4()
const toPivot = new Matrix4().makeTranslation(0, PIVOT_HEIGHT, 0)
const fromPivot = new Matrix4().makeTranslation(0, -PIVOT_HEIGHT, 0)
const aboutFace = new Matrix4().makeRotationY(Math.PI)
const swing = new Matrix4()

const creepOf = (share: number) => {
  const steps = share * 5
  const whole = Math.floor(steps)
  return (whole + MathUtils.smoothstep(steps - whole, 0.45, 1)) / 5
}

export function createPegs() {
  const group = new Group()
  const halves = new InstancedMesh(carvePegHalf(), terraceFinishes.wood, NAMES.length * 2)
  const springs = new InstancedMesh(windPegSpring(), terraceFinishes.metal, NAMES.length)
  const paint = new Color()
  NAMES.forEach((_, index) => {
    halves.setColorAt(index * 2, paint.set(WOODS[index]))
    halves.setColorAt(index * 2 + 1, paint.set(WOODS[index]).multiplyScalar(0.94))
  })
  for (const mesh of [halves, springs]) {
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.frustumCulled = false
    group.add(mesh)
  }
  const slipped = { left: 0, right: 0 }
  const falls = { left: createPegFall(1), right: createPegFall(-1) }
  const carried: Record<ShawlPeg, { isCarried: boolean; frame: Matrix4; openShare: number }> = {
    left: { isCarried: false, frame: new Matrix4(), openShare: 0 },
    right: { isCarried: false, frame: new Matrix4(), openShare: 0 },
  }
  let isJacketHanging = false

  const isShawlPeg = (name: PegName): name is ShawlPeg => name === 'left' || name === 'right'

  const writePeg = (index: number, openAngle: number) => {
    springs.setMatrixAt(index, pegFrame)
    for (const half of [0, 1]) {
      swing.makeRotationX(-openAngle)
      halfFrame.copy(pegFrame)
      if (half === 1) halfFrame.multiply(aboutFace)
      halfFrame.multiply(toPivot).multiply(swing).multiply(fromPivot)
      halves.setMatrixAt(index * 2 + half, halfFrame)
    }
  }

  const hangPeg = (name: PegName, index: number, motion: LineMotion) => {
    const creep = isShawlPeg(name) ? creepOf(slipped[name]) : 0
    movedPoint(PEG_PLACES[name], motion, place)
    place.y += creep * PINCH
    place.x -= creep * 0.004
    lean.set(motion.swing * 1.5 + creep * 0.16, TURNS[index] + creep * 0.2, LEANS[index] - creep * 0.34)
    pegFrame.compose(place, upright.setFromEuler(lean), JACKET_PEGS.has(name) && !isJacketHanging ? none : full)
    writePeg(index, 0.022 + creep ** 3 * GAPING)
  }

  return {
    group,
    slip(peg: ShawlPeg, share: number) {
      carried[peg].isCarried = false
      slipped[peg] = MathUtils.clamp(share, 0, 1)
      if (slipped[peg] < 1) falls[peg].cancel()
      else falls[peg].begin()
    },
    drop(peg: ShawlPeg) {
      slipped[peg] = 1
      falls[peg].begin()
      falls[peg].advance(10)
    },
    carry(peg: ShawlPeg, frame: Matrix4, openShare: number) {
      carried[peg].isCarried = true
      carried[peg].openShare = openShare
      carried[peg].frame.copy(frame)
    },
    pinchedPoint(peg: ShawlPeg, motion: LineMotion, target: Vector3) {
      movedPoint(PEG_PLACES[peg], motion, target)
      target.y -= creepOf(slipped[peg]) * 0.012
      return target
    },
    hangJacket(isHanging: boolean) {
      isJacketHanging = isHanging
    },
    reset() {
      for (const peg of ['left', 'right'] as const) {
        slipped[peg] = 0
        carried[peg].isCarried = false
        falls[peg].cancel()
      }
      isJacketHanging = false
    },
    advance(frameTime: number) {
      falls.left.advance(frameTime)
      falls.right.advance(frameTime)
    },
    show(motion: LineMotion) {
      NAMES.forEach((name, index) => {
        if (isShawlPeg(name) && carried[name].isCarried) {
          pegFrame.copy(carried[name].frame)
          writePeg(index, 0.022 + carried[name].openShare * GAPING)
        } else if (isShawlPeg(name) && falls[name].isFalling()) {
          falls[name].frame(movedPoint(PEG_PLACES[name], motion, place), pegFrame)
          writePeg(index, 0.03)
        } else hangPeg(name, index, motion)
      })
      halves.instanceMatrix.needsUpdate = true
      springs.instanceMatrix.needsUpdate = true
    },
    dispose() {
      for (const mesh of [halves, springs]) {
        mesh.geometry.dispose()
        mesh.dispose()
      }
    },
  }
}
