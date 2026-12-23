import type { FacePlan } from '../plans/facePlan'
import { bell, createCurve, distanceToPath, mix, patch, smooth } from './forms'
import type { Point } from './forms'

export function createFeatures(plan: FacePlan) {
  const { eye, nose, mouth, cheek, chin, brow } = plan
  const noseReach = createCurve(nose.length)
  const noseGirth = createCurve(nose.girth)
  const browHeight = createCurve(brow.height)
  const nearest = { distance: 0, side: 1, along: 0 }

  function addNose(side: number, y: number, move: Point) {
    if (side > 0.16 || y > 0.62 || y < 0.24) return
    const girth = noseGirth(y)
    const across = side / girth
    const ridge = Math.exp(-across * across * 0.85)
    const flank = Math.exp(-across * across * 0.3)
    const nostrilArch = 0.012 * bell(side, nose.wingX * 0.58, nose.wingX * 0.34)
    const roundedBase = 0.02 * Math.min(1, (side / 0.045) ** 2) * smooth(0.37, 0.3, y)
    move[2] += noseReach(y - nostrilArch - roundedBase) * mix(ridge, flank, mix(0.1, 0.42, smooth(0.33, 0.43, y)))
    const tip = patch(side, y, 0, 0.33, 0.038, 0.036)
    move[2] += nose.tipBall * tip
    move[1] -= 0.012 * patch(side, y, 0, 0.312, 0.03, 0.026)
    move[2] -= 0.007 * patch(side, y, nose.wingX * 0.62, nose.wingY + 0.02, 0.011, 0.018)
    const wing = patch(side, y, nose.wingX, nose.wingY, nose.wingSize, nose.wingSize * 1.08)
    move[2] += nose.wingLift * wing
    move[0] += 0.012 * wing
    move[2] -= 0.004 * patch(side, y, nose.wingX + nose.wingSize * 1.35, nose.wingY + 0.004, nose.wingSize * 0.5, nose.wingSize * 1.1)
    move[2] -= 0.004 * patch(side, y, nose.wingX - 0.004, nose.wingY + nose.wingSize * 1.35, nose.wingSize * 0.9, nose.wingSize * 0.4)
    const hole = patch(side, y, nose.wingX * 0.56, nose.wingY - 0.021, nose.nostril, nose.nostril * 0.62)
    move[2] -= 0.03 * hole
    move[1] += 0.02 * hole
  }

  function addSocket(side: number, y: number, move: Point) {
    move[2] -= 0.03 * patch(side, y, eye.x - 0.012, eye.y + 0.012, 0.1, 0.062)
    move[2] -= 0.012 * patch(side, y, 0.062, 0.51, 0.026, 0.032)
    const browLine = browHeight(side)
    move[2] += 0.017 * bell(y, browLine + 0.006, 0.042) * smooth(0.02, 0.09, side) * smooth(0.31, 0.2, side)
    move[2] += 0.006 * patch(side, y, 0, 0.59, 0.05, 0.05)
    const hoodLine = eye.y + eye.upperHeight + 0.026 - eye.tilt * 0.2
    move[2] += eye.hood * patch(side, y, eye.x + 0.03, hoodLine, 0.075, 0.02)
    move[1] -= eye.hood * 0.5 * patch(side, y, eye.x + 0.05, hoodLine, 0.06, 0.02)
    move[2] += eye.pouch * patch(side, y, eye.x - 0.005, eye.y - eye.lowerHeight - 0.03, 0.062, 0.017)
    move[2] -= 0.006 * patch(side, y, eye.x - 0.02, eye.y - eye.lowerHeight - 0.062, 0.07, 0.016)
  }

  function addCheeks(side: number, y: number, move: Point) {
    const apple = patch(side, y, cheek.x, cheek.y, cheek.radius, cheek.radius * 0.86)
    move[2] += cheek.lift * apple
    move[0] += cheek.lift * 0.45 * apple
    const bone = patch(side, y, 0.255, 0.405, 0.07, 0.045)
    move[0] += 0.008 * bone
    move[2] += 0.01 * bone
    move[0] -= 0.01 * patch(side, y, 0.3, 0.62, 0.08, 0.09)
    const jowl = patch(side, y, 0.18, 0.09, 0.075, 0.055)
    move[2] += plan.jowl * jowl
    move[1] -= plan.jowl * 0.7 * jowl
    move[0] += plan.jowl * 0.4 * jowl
  }

  function addMouthMass(side: number, y: number, move: Point) {
    move[2] += 0.026 * patch(side, y, 0, mouth.y + 0.012, 0.115, 0.085)
    move[2] -= 0.0045 * patch(side, y, 0, 0.252, 0.013, 0.026)
    move[2] += 0.003 * patch(side, y, 0.024, 0.252, 0.01, 0.03)
    move[2] -= 0.012 * patch(side, y, mouth.halfWidth + 0.012, mouth.y, 0.024, 0.03)
    move[2] -= 0.017 * patch(side, y, 0, mouth.y - mouth.lowerHeight - 0.034, 0.07, 0.022)
    const ball = patch(side, y, 0, 0.062, chin.radius, chin.radius * 0.82)
    move[2] += chin.lift * ball
    move[1] -= 0.004 * ball
  }

  function addFolds(side: number, y: number, move: Point) {
    for (const fold of plan.folds) {
      distanceToPath(side, y, fold.path, nearest)
      if (nearest.distance > fold.width * 6) continue
      const fade = Math.sin(Math.min(1, nearest.along * 0.9 + 0.08) * Math.PI)
      const reach = nearest.distance / fold.width
      move[2] -= fold.depth * fade * Math.exp(-reach * reach)
      if (nearest.side > 0) move[2] += fold.swell * fade * Math.exp(-((reach - 2.1) ** 2) / 2.4)
    }
  }

  return function featureMove(side: number, y: number, z: number, move: Point) {
    move[0] = 0
    move[1] = 0
    move[2] = 0
    if (z < 0) return move
    addNose(side, y, move)
    addSocket(side, y, move)
    addCheeks(side, y, move)
    addMouthMass(side, y, move)
    addFolds(side, y, move)
    const share = smooth(0, 0.11, z)
    move[0] *= share
    move[1] *= share
    move[2] *= share
    return move
  }
}
