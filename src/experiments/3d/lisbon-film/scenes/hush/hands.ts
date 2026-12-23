import { Matrix4, Vector3 } from 'three'
import type { Capsule, Performer, Side } from '../../cast/performer'
import type { Mark } from './stage'
import { beside } from './stage'

const FACING_WEIGHT = 40
const ABOVE_HAND = 0.085
const BETWEEN_HIP_AND_PALM = 0.066
const SIDES: readonly Side[] = ['left', 'right']

const held = new Vector3()
const spot = new Vector3()
const skyward = new Vector3(0, 1, 0)

export function carriedAtSide(performer: Performer): Performer {
  return {
    ...performer,
    palmFrame(side: Side, matrix: Matrix4) {
      performer.grasp('right', held)
      matrix.identity()
      matrix.elements[10] = FACING_WEIGHT
      return matrix.setPosition(held.x + (side === 'left' ? 0.1 : -0.1), held.y + ABOVE_HAND, held.z - BETWEEN_HIP_AND_PALM)
    },
  }
}

export function carriedAcrossPalms(performer: Performer): Performer {
  return {
    ...performer,
    palmFrame(side: Side, matrix: Matrix4) {
      performer.palm('left', held).add(performer.palm('right', spot)).multiplyScalar(0.5)
      const { heading } = performer.figure
      const forward = side === 'left' ? 0.1 : -0.1
      matrix.identity()
      matrix.elements[8] = -Math.sin(heading) * 0.1 * FACING_WEIGHT
      matrix.elements[9] = FACING_WEIGHT
      matrix.elements[10] = 0.3 * FACING_WEIGHT
      return matrix.setPosition(held.x + Math.sin(heading) * (forward + 0.03), held.y, held.z + Math.cos(heading) * (forward + 0.03))
    },
  }
}

export interface Offering {
  height: number
  forward: number
  apart: number
}

export function carryOnPalms(performer: Performer, mark: Mark, { height, forward, apart }: Offering, seconds: number) {
  const fingers = new Vector3(Math.sin(mark.heading), 0.08, Math.cos(mark.heading))
  for (const side of SIDES) {
    performer.setHand(side, 'open', 0.8, 0.3)
    performer.turnPalm(side, skyward)
    performer.pointFingers(side, fingers)
    performer.reachTo(side, beside(mark, side === 'left' ? apart : -apart, height, forward, spot), seconds, 'palm')
  }
}

interface CoveredLimb {
  start: number
  end: number
  slimmer: number
}

const softShoulders: Record<string, CoveredLimb> = {
  shoulders: { start: 0, end: 1, slimmer: -0.006 },
  leftUpperArm: { start: 0, end: 1, slimmer: -0.006 },
  rightUpperArm: { start: 0, end: 1, slimmer: -0.006 },
}

function createWearer(limbs: Record<string, CoveredLimb>) {
  const covered = new Map(Object.keys(limbs).map(name => [name, { name, from: new Vector3(), to: new Vector3(), radius: 0 } satisfies Capsule]))
  const wearers = new WeakMap<Performer, Performer>()
  const follow = (celeste: Performer) => {
    for (const { name, from, to, radius } of celeste.colliders) {
      const shown = covered.get(name)
      if (!shown) continue
      const { start, end, slimmer } = limbs[name]
      shown.radius = radius - slimmer
      shown.from.lerpVectors(from, to, start)
      shown.to.lerpVectors(from, to, end)
    }
  }
  return {
    follow,
    of(celeste: Performer) {
      follow(celeste)
      const knownWearer = wearers.get(celeste)
      if (knownWearer) return knownWearer
      const colliders = celeste.colliders.map(capsule => covered.get(capsule.name) ?? capsule)
      const wearer: Performer = Object.create(celeste, { colliders: { value: colliders } })
      wearers.set(celeste, wearer)
      return wearer
    },
  }
}

export const wrappedWearer = createWearer(softShoulders)
export const givingWearer = createWearer({ ...softShoulders, leftForearm: { start: 0, end: 0.28, slimmer: 0 } })
