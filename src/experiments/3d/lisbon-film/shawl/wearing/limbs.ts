import { Vector3 } from 'three'
import type { Matrix4 } from 'three'
import type { Performer } from '../../cast/performer'
import type { Capsule } from '../cloth/collisions'

const SLEEVE = 0.012
const CHEST_HEIGHT = 1.25
const covered = ['neck', 'shoulders', 'UpperArm', 'Forearm']

interface CoveredLimb {
  shown: Capsule
  actual: Capsule
  lowered: { from: Vector3; to: Vector3 } | null
}

const loweredFrom = new Vector3()
const loweredTo = new Vector3()

export class CoveredLimbs {
  readonly capsules: Capsule[]
  private readonly limbs: CoveredLimb[]

  constructor({ colliders, physique }: Performer) {
    const { scale, shoulder, shoulderSpread, upperArm, forearm } = physique
    const top = shoulder - CHEST_HEIGHT * scale
    const joints = (sign: number) => [
      new Vector3(sign * shoulderSpread, top, 0),
      new Vector3(sign * (shoulderSpread + 0.035 * scale), top - upperArm, -0.01),
      new Vector3(sign * (shoulderSpread + 0.03 * scale), top - upperArm - forearm, 0.05),
    ]
    const lower = (name: string) => {
      const isUpper = name.includes('UpperArm')
      if (!isUpper && !name.includes('Forearm')) return null
      const [armpit, elbow, wrist] = joints(name.includes('left') ? 1 : -1)
      return isUpper ? { from: armpit, to: elbow } : { from: elbow, to: wrist }
    }
    this.limbs = colliders
      .filter(({ name }) => covered.some(limb => name.includes(limb)))
      .map(actual => ({ actual, lowered: lower(actual.name), shown: { from: new Vector3(), to: new Vector3(), radius: actual.radius + SLEEVE } }))
    this.capsules = this.limbs.map(({ shown }) => shown)
  }

  pose(chest: Matrix4, raisedShare: number) {
    for (const { shown, actual, lowered } of this.limbs) {
      shown.from.copy(actual.from)
      shown.to.copy(actual.to)
      if (!lowered || raisedShare >= 1) continue
      shown.from.lerp(loweredFrom.copy(lowered.from).applyMatrix4(chest), 1 - raisedShare)
      shown.to.lerp(loweredTo.copy(lowered.to).applyMatrix4(chest), 1 - raisedShare)
    }
    return this.capsules
  }
}
