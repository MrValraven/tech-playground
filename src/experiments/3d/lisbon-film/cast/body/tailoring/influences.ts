import type { Physique } from '../../../../alfama-tram/people/physique'
import { ARM_BONE, armBone, BONE, LEG_BONE, legBone } from '../skeleton'
import type { Side } from '../skeleton'
import { smooth } from '../turning'

export type Influence = readonly (readonly [bone: number, share: number])[]
export type InfluenceAt = (x: number, y: number, z: number) => Influence

function alongChain(nodes: readonly (readonly [bone: number, height: number])[]): InfluenceAt {
  return (_x, y) => {
    let below = nodes.findIndex(([, height]) => y >= height)
    if (below === 0) return [[nodes[0][0], 1]]
    if (below < 0) below = nodes.length
    if (below === nodes.length) return [[nodes[below - 1][0], 1]]
    const [upperBone, upperHeight] = nodes[below - 1]
    const [lowerBone, lowerHeight] = nodes[below]
    const share = smooth(y, lowerHeight, upperHeight)
    return [
      [upperBone, share],
      [lowerBone, 1 - share],
    ]
  }
}

export function torsoInfluence({ scale, hip, waist, shoulder, shoulderSpread }: Physique, hasSwingingHem = true, thighPull = 0): InfluenceAt {
  return (x, y) => {
    const pelvisShare = 1 - smooth(y, hip + 0.05 * scale, waist + 0.005 * scale)
    if (y < waist + 0.004 * scale) {
      const legShare = hasSwingingHem ? smooth(hip + 0.02 * scale - y, 0, 0.17 * scale) * (0.75 + 0.22 * thighPull) : 0
      const leftShare = smooth(x, -0.09 * scale, 0.09 * scale)
      if (thighPull > 0 && legShare > 0 && pelvisShare > 0.999) {
        const side = x > 0 ? 'left' : 'right'
        const other = x > 0 ? 'right' : 'left'
        const nearShare = Math.max(leftShare, 1 - leftShare)
        const thighShare = smooth(hip + 0.005 * scale - y, 0, 0.1 * scale) * (nearShare * 2 - 1) * thighPull
        return [
          [BONE.pelvis, 1 - legShare],
          [legBone(side, LEG_BONE.groin), legShare * nearShare * (1 - thighShare)],
          [legBone(side, LEG_BONE.thigh), legShare * nearShare * thighShare],
          [legBone(other, LEG_BONE.groin), legShare * (1 - nearShare)],
        ]
      }
      if (legShare > 0) {
        return [
          [BONE.pelvis, pelvisShare * (1 - legShare)],
          [BONE.belly, 1 - pelvisShare],
          [legBone('left', LEG_BONE.groin), pelvisShare * legShare * leftShare],
          [legBone('right', LEG_BONE.groin), pelvisShare * legShare * (1 - leftShare)],
        ]
      }
      return [
        [BONE.pelvis, pelvisShare],
        [BONE.belly, 1 - pelvisShare],
      ]
    }
    const chestShare = smooth(y, waist, waist + 0.1 * scale)
    const shoulderShare = smooth(Math.abs(x), shoulderSpread * 0.42, shoulderSpread * 1.05) * smooth(y, 1.2 * scale, 1.37 * scale) * 0.92
    const side = x > 0 ? 'left' : 'right'
    const armpitShare = smooth(Math.abs(x), shoulderSpread * 0.55, shoulderSpread) * smooth(y, shoulder - 0.2 * scale, shoulder - 0.035 * scale) * 0.22
    return [
      [BONE.belly, 1 - chestShare],
      [BONE.chest, chestShare * (1 - shoulderShare) * (1 - armpitShare)],
      [armBone(side, ARM_BONE.clavicle), chestShare * shoulderShare * (1 - armpitShare)],
      [armBone(side, ARM_BONE.shoulder), chestShare * armpitShare],
    ]
  }
}

export function armInfluence({ scale, shoulder, upperArm, forearm }: Physique, side: Side): InfluenceAt {
  const elbow = shoulder - upperArm
  const wrist = elbow - forearm
  return alongChain([
    [armBone(side, ARM_BONE.shoulder), shoulder + 0.026 * scale],
    [armBone(side, ARM_BONE.deltoid), shoulder - 0.035 * scale],
    [armBone(side, ARM_BONE.armRoot), shoulder - 0.095 * scale],
    [armBone(side, ARM_BONE.armMiddle), shoulder - upperArm * 0.5],
    [armBone(side, ARM_BONE.armEnd), elbow + 0.05 * scale],
    [armBone(side, ARM_BONE.elbow), elbow],
    [armBone(side, ARM_BONE.foreRoot), elbow - 0.05 * scale],
    [armBone(side, ARM_BONE.foreMiddle), elbow - forearm * 0.55],
    [armBone(side, ARM_BONE.foreEnd), wrist + 0.03 * scale],
    [armBone(side, ARM_BONE.wrist), wrist + 0.002 * scale],
    [armBone(side, ARM_BONE.wrist), wrist - 0.006 * scale],
    [armBone(side, ARM_BONE.hand), wrist - 0.03 * scale],
  ])
}

export function legInfluence({ scale, hip, knee }: Physique, side: Side): InfluenceAt {
  return alongChain([
    [BONE.pelvis, hip + 0.07 * scale],
    [legBone(side, LEG_BONE.groin), hip - 0.03 * scale],
    [legBone(side, LEG_BONE.thigh), hip - 0.12 * scale],
    [legBone(side, LEG_BONE.thigh), knee + 0.065 * scale],
    [legBone(side, LEG_BONE.knee), knee],
    [legBone(side, LEG_BONE.shin), knee - 0.065 * scale],
  ])
}

export function footInfluence({ scale, ankle }: Physique, side: Side): InfluenceAt {
  return (_x, y, z) => {
    const toeShare = smooth(z, 0.095 * scale, 0.15 * scale)
    const shinShare = smooth(y, ankle - 0.005 * scale, ankle + 0.055 * scale) * (1 - toeShare)
    return [
      [legBone(side, LEG_BONE.foot), (1 - toeShare) * (1 - shinShare)],
      [legBone(side, LEG_BONE.toes), toeShare],
      [legBone(side, LEG_BONE.shin), shinShare],
    ]
  }
}

export const onlyBone = (bone: number): InfluenceAt => {
  const influence: Influence = [[bone, 1]]
  return () => influence
}
