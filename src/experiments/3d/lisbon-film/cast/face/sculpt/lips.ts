import type { MouthPlan } from '../plans/facePlan'
import { bell, clamp, mix, smooth } from './forms'

export const LIP_BAND = 0.03
const BAND_BLEND = 0.045
const CORNER_SHARE = 0.28

export function createLips(mouth: MouthPlan) {
  const bandHeight = (across: number, isUpper: boolean) => {
    const reach = Math.abs(across)
    if (reach > 1) return mix(LIP_BAND * CORNER_SHARE, LIP_BAND, smooth(1, 1.7, reach))
    const shape = isUpper
      ? mouth.upperHeight * (Math.pow(1 - Math.pow(reach, 1.7), 0.95) - 0.17 * bell(reach, 0, 0.15) + 0.06 * bell(reach, 0.24, 0.14))
      : mouth.lowerHeight * Math.pow(1 - Math.pow(reach, 2.7), 0.85)
    return Math.max(LIP_BAND * CORNER_SHARE, shape)
  }

  const seamShift = (across: number, flatHeight: number) => {
    const reach = Math.abs(across)
    const shape = mouth.y + mouth.cornerLift * Math.min(1, reach * reach) - 0.0045 * bell(reach, 0, 0.2) + 0.003 * bell(reach, 0.42, 0.22)
    return (shape - flatHeight) * (1 - smooth(1, 1.8, reach))
  }

  const heightAt = (across: number, step: number, flatHeight: number, isUpper: boolean) => {
    const band = bandHeight(across, isUpper)
    const beyond = Math.max(0, step - LIP_BAND)
    const stretched = Math.min(step, LIP_BAND) * (band / LIP_BAND)
    const settle = 1 - smooth(0, BAND_BLEND, beyond)
    const shift = seamShift(across, flatHeight) * (1 - smooth(0.02, 0.09, step))
    const offset = step <= LIP_BAND ? stretched : step + (band - LIP_BAND) * settle
    return flatHeight + shift + (isUpper ? offset : -offset)
  }

  const rollAt = (across: number, step: number, isUpper: boolean) => {
    const reach = Math.abs(across)
    if (reach > 1.12 || step > LIP_BAND * 1.8) return 0
    const share = step / LIP_BAND
    const envelope = Math.pow(clamp(1 - Math.pow(reach / 1.06, 2.4)), 0.75)
    const fullness = isUpper ? mouth.upperFullness : mouth.lowerFullness
    const crest = isUpper ? 0.5 : 0.52
    const roll = Math.sqrt(clamp(1 - ((share - crest) / (share < crest ? crest : crest + 0.18)) ** 2))
    const tuck = -0.007 * Math.exp(-((share / 0.2) ** 2))
    const rim = 0.004 * bell(share, 1.05, 0.18)
    return envelope * (fullness * roll + tuck + rim) + (1 - envelope) * -0.004 * Math.exp(-((share / 0.4) ** 2))
  }

  const lipShare = (across: number, step: number) => {
    const reach = Math.abs(across)
    return smooth(LIP_BAND * 1.12, LIP_BAND * 0.86, step) * smooth(1.05, 0.93, reach)
  }

  return { heightAt, rollAt, lipShare }
}
