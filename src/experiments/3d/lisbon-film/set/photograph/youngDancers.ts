import { Group, Vector3 } from 'three'
import { youngCeleste, youngGraca } from './youngPlans'
import { createYoungWoman } from './youngWoman'
import type { Stance } from './youngWoman'

const APART = 0.31
const OPENED = 0.62
const UP = new Vector3(0, 1, 0)
const DOWN = new Vector3(0, -1, 0)
const TOWARDS_CELESTE = new Vector3(1, 0.1, 0)
const TOWARDS_GRACA = new Vector3(-1, 0.1, 0)

const nearHands = new Vector3(0.01, 1.13, 0.2)
const farHands = new Vector3(0, 1.27, -0.16)

const gracaStance: Stance = {
  x: -APART,
  z: 0.02,
  heading: Math.PI / 2 - OPENED,
  body: { lean: -0.1, sway: 0.1, twist: 0.06, headPitch: -0.02, headRoll: -0.1, hipYaw: 0.06, hipRoll: 0.05 },
  hands: {
    right: { at: nearHands, contact: 'grasp', palm: UP, fingers: TOWARDS_CELESTE, pose: 'cup', share: 1 },
    left: { at: farHands, contact: 'grasp', palm: UP, fingers: TOWARDS_CELESTE, pose: 'cup', share: 1 },
  },
  headShare: 0.42,
  expression: { smile: 0.95, sorrow: 0, wonder: 0, browLift: 0.15, mouthOpen: 0.75 },
  swing: { towards: -0.9, reach: 0.24 },
}

const celesteStance: Stance = {
  x: APART,
  z: 0,
  heading: -Math.PI / 2 + OPENED,
  body: { lean: -0.12, sway: -0.12, twist: -0.06, headPitch: -0.05, headRoll: 0.12, hipYaw: -0.06, hipRoll: -0.05 },
  hands: {
    left: { at: nearHands, contact: 'grasp', palm: DOWN, fingers: TOWARDS_GRACA, pose: 'cup', share: 1 },
    right: { at: farHands, contact: 'grasp', palm: DOWN, fingers: TOWARDS_GRACA, pose: 'cup', share: 1 },
  },
  headShare: 0.42,
  expression: { smile: 0.9, sorrow: 0, wonder: 0, browLift: 0.15, mouthOpen: 0.6 },
  swing: { towards: 0.9, reach: 0.24 },
  shawlFlight: 1,
}

const FINDING_EACH_OTHER = 40
const HOLDING_STILL = 90

export function castYoungDancers() {
  const graca = createYoungWoman(youngGraca, gracaStance)
  const celeste = createYoungWoman(youngCeleste, celesteStance)
  const pair = [graca, celeste]
  for (const woman of pair) woman.settle(FINDING_EACH_OTHER)
  graca.lookAt(celeste.eyes())
  celeste.lookAt(graca.eyes())
  for (const woman of pair) woman.settle(HOLDING_STILL)
  const group = new Group()
  group.add(graca.group, celeste.group)
  return { group, dispose: () => pair.forEach(woman => woman.dispose()) }
}
