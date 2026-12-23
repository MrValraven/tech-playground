import type { LeadName } from '../looks'

export interface Bearing {
  ribsTilt: number
  ribsTwist: number
  headYaw: number
  headRoll: number
  armRoom: number
  shoulderDrop: { left: number; right: number }
}

export const DANCING_SHARE = 0.35

export const bearings: Record<LeadName, Bearing> = {
  celeste: { ribsTilt: 0.028, ribsTwist: 0.05, headYaw: 0.07, headRoll: -0.055, armRoom: 0, shoulderDrop: { left: 0.015, right: 0.075 } },
  graca: { ribsTilt: -0.024, ribsTwist: -0.045, headYaw: -0.06, headRoll: 0.04, armRoom: 0.016, shoulderDrop: { left: 0.07, right: 0.01 } },
}
