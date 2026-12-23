import type { Vector3Tuple } from 'three'

export const FINGER = { thumb: 0, index: 1, middle: 2, ring: 3, little: 4 } as const
export const FINGER_COUNT = 5
export const KNUCKLES_PER_FINGER = 3
export const PALM_CENTRE: Vector3Tuple = [-0.012, -0.072, 0.002]

interface FingerPlan {
  root: Vector3Tuple
  direction: Vector3Tuple
  lengths: Vector3Tuple
  radii: readonly [number, number, number, number]
}

const splayed = (angle: number): Vector3Tuple => [0, -Math.cos(angle), Math.sin(angle)]

const unit = ([x, y, z]: Vector3Tuple): Vector3Tuple => {
  const length = Math.hypot(x, y, z)
  return [x / length, y / length, z / length]
}

export const THUMB_CURL: Vector3Tuple = unit([-0.62, -0.1, -0.78])

export const fingerPlans: readonly FingerPlan[] = [
  { root: [-0.007, -0.02, 0.021], direction: unit([-0.2, -0.74, 0.64]), lengths: [0.044, 0.033, 0.0265], radii: [0.012, 0.0101, 0.0092, 0.0077] },
  { root: [0.0005, -0.081, 0.0262], direction: splayed(0.085), lengths: [0.041, 0.0245, 0.0195], radii: [0.0089, 0.0077, 0.007, 0.0058] },
  { root: [0.0025, -0.0845, 0.0066], direction: splayed(0.012), lengths: [0.0445, 0.028, 0.0205], radii: [0.0091, 0.0079, 0.0072, 0.0059] },
  { root: [0.001, -0.0795, -0.0122], direction: splayed(-0.07), lengths: [0.041, 0.0265, 0.0205], radii: [0.0086, 0.0075, 0.0068, 0.0056] },
  { root: [-0.002, -0.0705, -0.0288], direction: splayed(-0.17), lengths: [0.0325, 0.019, 0.0185], radii: [0.0077, 0.0066, 0.006, 0.005] },
]

export const knuckleSpots: readonly Vector3Tuple[][] = fingerPlans.map(({ root, direction, lengths }) => {
  let reached = 0
  return [0, ...lengths].map(length => {
    reached += length
    return [root[0] + direction[0] * reached, root[1] + direction[1] * reached, root[2] + direction[2] * reached]
  })
})
