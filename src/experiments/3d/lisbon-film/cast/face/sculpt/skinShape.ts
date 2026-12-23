import type { FacePlan } from '../plans/facePlan'
import { bell, mix, smooth, softMax } from './forms'
import type { Point } from './forms'
import { createEyelids, LID_THICKNESS } from './eyelids'
import { createFeatures } from './features'
import { createLips } from './lips'
import { createSkinGrid, findSlit } from './skinGrid'
import type { Slit } from './skinGrid'
import { createSkull } from './skull'

export function createSkinShape(plan: FacePlan) {
  const { eye, mouth } = plan
  const grid = createSkinGrid(eye.y, mouth.y)
  const skull = createSkull(plan)
  const rings = grid.levels.map(level => skull.ringAt(level))
  const featureMove = createFeatures(plan)
  const lids = createEyelids(eye)
  const lips = createLips(mouth)
  const shellReach = eye.radius + LID_THICKNESS
  const spot: Point = [0, 0, 0]
  const move: Point = [0, 0, 0]

  const alongRow = (row: number, axis: 0 | 1) => grid.angles.map(angle => skull.pointOn(rings[row], angle, spot)[axis])
  const eyeSides = alongRow(grid.eyeRow, 0)
  const eyeHeights = alongRow(grid.eyeRow, 1)
  const mouthSides = alongRow(grid.mouthRow, 0)
  const mouthHeights = alongRow(grid.mouthRow, 1)
  const leftEye = findSlit(eyeSides, eye.x - eye.halfWidth, eye.x + eye.halfWidth)
  const mouthSlit = findSlit(mouthSides, -mouth.halfWidth, mouth.halfWidth)
  const middle = (grid.width - 1) / 2
  const mirrored = (column: number) => (column < middle ? grid.width - 1 - column : column)
  const innerShift = eye.x - eye.halfWidth - eyeSides[leftEye.from]
  const outerShift = eye.x + eye.halfWidth - eyeSides[leftEye.to]
  const cornerShift = mouth.halfWidth - mouthSides[mouthSlit.to]

  function openEye(row: number, across: number, column: number, closedShare: number) {
    const isUpper = row <= grid.eyeRow
    const step = Math.abs(grid.levels[row] - eye.y)
    const beyond = 1 - smooth(1, 1.9, Math.abs(across))
    if (step > 0.11 || beyond === 0) return
    const fall = isUpper ? 1 - smooth(0.012, 0.1, step) : 1 - smooth(0.008, 0.085, step)
    const target = Math.abs(across) < 1 ? lids.edgeAt(across, isUpper, closedShare) : lids.cornerHeight(Math.sign(across))
    spot[0] += mix(innerShift, outerShift, Math.min(1, Math.max(0, (across + 1) / 2))) * beyond * fall
    spot[1] += (target - eyeHeights[column]) * beyond * fall
  }

  function shapeMouth(row: number, across: number, column: number) {
    const isUpper = row <= grid.mouthRow
    const step = Math.abs(grid.levels[row] - mouth.y)
    if (step > 0.1 || Math.abs(across) > 1.8) return 0
    const flatHeight = mouthHeights[column]
    const drift = spot[1] - (isUpper ? flatHeight + step : flatHeight - step)
    spot[1] = lips.heightAt(across, step, flatHeight, isUpper) + drift
    spot[0] += cornerShift * across * (1 - smooth(1, 1.8, Math.abs(across))) * (1 - smooth(0.02, 0.09, step))
    return lips.rollAt(across, step, isUpper)
  }

  function wrapLids(row: number, across: number, closedShare: number) {
    const step = Math.abs(grid.levels[row] - eye.y)
    if (step > 0.12 || Math.abs(across) > 2) return
    const isUpper = row <= grid.eyeRow
    const shell = lids.shellDepth(spot[0], spot[1], shellReach)
    const blended = softMax(spot[2], shell, 0.016)
    const hug = Math.exp(-((step / (isUpper ? 0.026 : 0.018)) ** 2)) * (1 - smooth(1, 1.3, Math.abs(across)))
    spot[2] = mix(blended, shell, hug)
    if (isUpper) spot[2] -= 0.012 * (1 - closedShare * 0.75) * bell(step, 0.03, 0.0085) * (1 - smooth(0.7, 1.15, Math.abs(across)))
  }

  return {
    grid,
    skull,
    lids,
    leftEye,
    mouthSlit,
    mirrored,
    pointAt(row: number, column: number, upperClosed: number, lowerClosed: number, target: Point) {
      const half = mirrored(column)
      const sign = half === column ? 1 : -1
      skull.pointOn(rings[row], grid.angles[half], spot)
      const closedShare = row <= grid.eyeRow ? upperClosed : lowerClosed
      const eyeAcross = leftEye.across(half)
      openEye(row, eyeAcross, half, closedShare)
      const roll = shapeMouth(row, mouthSlit.across(half), half)
      featureMove(spot[0], spot[1], spot[2], move)
      spot[0] = Math.max(0, spot[0] + move[0])
      spot[1] += move[1]
      spot[2] += move[2] + roll
      wrapLids(row, eyeAcross, closedShare)
      target[0] = spot[0] * sign
      target[1] = spot[1]
      target[2] = spot[2]
      return target
    },
    lipShareAt: (row: number, column: number) => lips.lipShare(mouthSlit.across(column), Math.abs(grid.levels[row] - mouth.y)),
  }
}

export type SkinShape = ReturnType<typeof createSkinShape>
export type { Slit }
