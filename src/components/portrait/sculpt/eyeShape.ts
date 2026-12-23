import { clamp, mix, smoothstep } from './fieldMath'

export interface EyeShape {
  centreX: number
  centreY: number
  centreZ: number
  radius: number
  lidThickness: number
  innerCorner: number
  outerCorner: number
  tilt: number
  lift: number
  upperHeight: number
  lowerHeight: number
  upperSkew: number
  lowerSkew: number
  upperPower: number
  lowerPower: number
  innerPower: number
  creaseRise: number
  creaseDepth: number
  creaseWidth: number
  hoodFullness: number
  shellBlend: number
  lidReach: number
  irisRadius: number
  lidTuck?: number
  tearDuctScale?: number
}

export function irisAngle({ irisRadius, radius }: EyeShape) {
  return Math.asin(irisRadius / radius)
}

export function createLids(eye: EyeShape) {
  const { innerCorner, outerCorner, tilt, lift, upperHeight, lowerHeight, upperSkew, lowerSkew, upperPower, lowerPower, innerPower, creaseRise } = eye

  function lidAcross(azimuth: number) {
    return ((azimuth - innerCorner) / (outerCorner - innerCorner)) * 2 - 1
  }

  function lidMiddle(across: number) {
    return tilt * across + lift
  }

  function cornerPower(across: number, outerPower: number) {
    return mix(innerPower, outerPower, smoothstep(-1, -0.05, across))
  }

  function upperLidEdge(across: number) {
    const skewed = across + upperSkew * (1 - across * across)
    return lidMiddle(across) + upperHeight * Math.pow(clamp(1 - skewed * skewed, 0, 1), cornerPower(across, upperPower))
  }

  function lowerLidEdge(across: number) {
    const skewed = across - lowerSkew * (1 - across * across)
    return lidMiddle(across) - lowerHeight * Math.pow(clamp(1 - skewed * skewed, 0, 1), cornerPower(across, lowerPower))
  }

  function creaseElevation(across: number) {
    const clamped = clamp(across, -1, 1)
    return upperLidEdge(clamped * 0.92) + creaseRise * (0.55 + 0.45 * (1 - clamped * clamped)) + 0.02 * clamped
  }

  return { lidAcross, lidMiddle, upperLidEdge, lowerLidEdge, creaseElevation }
}

export type Lids = ReturnType<typeof createLids>
