import type { Triple } from './figureMesh'

export const JOINT = {
  hips: 0,
  chest: 1,
  head: 2,
  leftUpperArm: 3,
  leftForearm: 4,
  rightUpperArm: 5,
  rightForearm: 6,
  leftThigh: 7,
  leftShin: 8,
  leftFoot: 9,
  rightThigh: 10,
  rightShin: 11,
  rightFoot: 12,
  held: 13,
  spare: 14,
  canopy: 15,
} as const

export const JOINT_COUNT = 16

export interface Physique {
  scale: number
  girth: number
  belly: number
  headHeight: number
  isCurvy: boolean
  ankle: number
  knee: number
  hip: number
  waist: number
  shoulder: number
  neck: number
  chin: number
  hipSpread: number
  shoulderSpread: number
  upperArm: number
  forearm: number
  reach: number
  stoop: number
}

interface PhysiqueOptions {
  height: number
  girth: number
  belly: number
  headShare: number
  isCurvy: boolean
  stoop: number
}

export function createPhysique({ height, girth, belly, headShare, isCurvy, stoop }: PhysiqueOptions): Physique {
  const scale = height / 1.735
  return {
    scale,
    girth: girth * scale,
    belly: belly * scale,
    headHeight: 0.242 * scale * headShare,
    isCurvy,
    ankle: 0.085 * scale,
    knee: 0.475 * scale,
    hip: 0.9 * scale,
    waist: 1.04 * scale,
    shoulder: 1.385 * scale,
    neck: 1.465 * scale,
    chin: 1.495 * scale,
    hipSpread: 0.088 * scale * (isCurvy ? 1.05 : 1),
    shoulderSpread: (isCurvy ? 0.146 : 0.163) * scale * (0.6 + 0.4 * girth),
    upperArm: 0.28 * scale,
    forearm: 0.24 * scale,
    reach: 0.32 * scale,
    stoop,
  }
}

export function jointPivots(physique: Physique): Triple[] {
  const { ankle, knee, hip, waist, shoulder, neck, hipSpread, shoulderSpread, upperArm } = physique
  const elbow = shoulder - upperArm
  return [
    [0, hip, 0],
    [0, waist, 0],
    [0, neck, 0],
    [shoulderSpread, shoulder, 0],
    [shoulderSpread, elbow, 0],
    [-shoulderSpread, shoulder, 0],
    [-shoulderSpread, elbow, 0],
    [hipSpread, hip, 0],
    [hipSpread, knee, 0],
    [hipSpread, ankle, 0],
    [-hipSpread, hip, 0],
    [-hipSpread, knee, 0],
    [-hipSpread, ankle, 0],
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ]
}
