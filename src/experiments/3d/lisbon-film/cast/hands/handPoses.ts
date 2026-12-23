import { FINGER_COUNT } from './handPlan'

export type HandPose = 'relaxed' | 'pinch' | 'grip' | 'flat' | 'open' | 'reach' | 'cup' | 'offer' | 'rest'

export const ANGLES_PER_FINGER = 4
export const HAND_ANGLES = ANGLES_PER_FINGER * FINGER_COUNT

type FingerAngles = readonly [spread: number, root: number, middle: number, tip: number]

const poseOf = (thumb: FingerAngles, index: FingerAngles, middle: FingerAngles, ring: FingerAngles, little: FingerAngles) =>
  Float32Array.from([...thumb, ...index, ...middle, ...ring, ...little])

export const handPoses: Record<HandPose, Float32Array> = {
  relaxed: poseOf([0.3, 0.08, 0.16, 0.2], [0, 0.26, 0.36, 0.2], [0, 0.34, 0.44, 0.24], [0, 0.42, 0.5, 0.27], [0.02, 0.48, 0.52, 0.28]),
  pinch: poseOf([1.17, -0.06, 0.03, -0.04], [-0.11, 1.09, 0.55, 0.16], [-0.02, 0.98, 0.62, 0.3], [0.02, 0.88, 0.66, 0.34], [0.08, 0.78, 0.66, 0.34]),
  grip: poseOf([0.95, 0.3, 0.45, 0.5], [0.03, 1.12, 1.3, 0.62], [0, 1.2, 1.36, 0.66], [-0.02, 1.25, 1.36, 0.66], [-0.05, 1.28, 1.3, 0.62]),
  flat: poseOf([0.12, 0.05, 0.08, 0.05], [-0.06, 0.06, 0.07, 0.04], [0, 0.07, 0.08, 0.04], [0.05, 0.08, 0.08, 0.04], [0.12, 0.1, 0.09, 0.05]),
  open: poseOf([0.08, -0.12, 0.06, 0.02], [0.1, 0.1, 0.16, 0.08], [0.01, 0.14, 0.2, 0.1], [-0.05, 0.2, 0.24, 0.12], [-0.1, 0.24, 0.26, 0.12]),
  reach: poseOf([0.18, -0.14, 0.05, -0.05], [0.09, -0.04, 0.14, 0.07], [0.01, 0.08, 0.2, 0.1], [-0.04, 0.17, 0.26, 0.13], [-0.09, 0.2, 0.28, 0.14]),
  offer: poseOf([0, -0.2, 0.04, 0], [0.13, 0.08, 0.17, 0.09], [0.03, 0.13, 0.22, 0.11], [-0.06, 0.19, 0.26, 0.13], [-0.15, 0.22, 0.27, 0.13]),
  rest: poseOf([-0.58, 0.18, 0.12, 0.16], [-0.085, 0.05, 0.13, 0.09], [0, 0.09, 0.19, 0.12], [0.075, 0.11, 0.24, 0.14], [0.155, 0.1, 0.29, 0.17]),
  cup: poseOf([0.55, 0.06, 0.16, 0.14], [-0.02, 0.42, 0.36, 0.2], [0, 0.46, 0.4, 0.22], [0.02, 0.5, 0.42, 0.22], [0.05, 0.54, 0.42, 0.22]),
}
