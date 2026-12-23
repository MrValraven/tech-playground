import type { EyePlan } from '../plans/facePlan'
import { clamp, mix } from './forms'

export const LID_THICKNESS = 0.0085

export function createEyelids(eye: EyePlan) {
  const arch = (across: number, shift: number) => {
    const leaned = across + shift * (1 - across * across)
    return Math.pow(clamp(1 - Math.pow(Math.abs(leaned), 2.15)), 0.82)
  }
  const cornerHeight = (across: number) => eye.y + eye.tilt * clamp(across, -1.2, 1.2)
  const upperOpen = (across: number) => cornerHeight(across) + eye.upperHeight * arch(across, eye.peakShift)
  const lowerOpen = (across: number) => cornerHeight(across) - eye.lowerHeight * arch(across, -0.16)
  const closed = (across: number) => mix(lowerOpen(across), upperOpen(across), 0.14)
  const acrossOf = (side: number) => (side - eye.x) / eye.halfWidth

  const edgeAt = (across: number, isUpper: boolean, closedShare: number) => {
    const open = isUpper ? upperOpen(across) : lowerOpen(across)
    return open + (closed(across) - open) * closedShare
  }

  const shellDepth = (side: number, y: number, reach: number) => {
    const offsetX = side - eye.x
    const offsetY = y - eye.y
    const distance = Math.sqrt(offsetX * offsetX + offsetY * offsetY)
    const rim = reach * 0.94
    if (distance < rim) return eye.z + Math.sqrt(reach * reach - distance * distance)
    return eye.z + reach * 0.341 - (distance - rim) * 2.76
  }

  return { edgeAt, cornerHeight, acrossOf, shellDepth, upperOpen, lowerOpen }
}

export type Eyelids = ReturnType<typeof createEyelids>
