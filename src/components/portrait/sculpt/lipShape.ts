import { bump, clamp, smoothstep } from './fieldMath'
import { createRelief } from './relief'
import type { ReliefMap } from './relief'

export interface MouthShape {
  centreY: number
  halfWidth: number
  seamDip: number
  seamRise: number
  cornerDrop: number
  upperHeight: number
  upperFalloff: number
  cupidDip: number
  lowerHeight: number
  lowerFalloff: number
  creaseDepth: number
  creaseWidth: number
}

export function createLips(mouth: MouthShape, reliefMap: ReliefMap) {
  const { centreY, halfWidth, seamDip, seamRise, cornerDrop, upperHeight, upperFalloff, cupidDip, lowerHeight, lowerFalloff, creaseDepth, creaseWidth } = mouth
  const reliefAt = createRelief(reliefMap)

  function lipSeam(side: number) {
    const reach = side / halfWidth
    return centreY - seamDip * bump(reach, 0, 0.2) + seamRise * bump(reach, 0.4, 0.25) - cornerDrop * smoothstep(0.42, 1.1, reach)
  }

  function upperLipHeight(side: number) {
    const reach = clamp(side / halfWidth, 0, 1)
    return upperHeight * (1 - Math.pow(reach, upperFalloff)) - cupidDip * bump(reach, 0, 0.16) + 0.003
  }

  function lowerLipHeight(side: number) {
    const reach = clamp(side / halfWidth, 0, 1)
    return lowerHeight * Math.pow(1 - Math.pow(reach, lowerFalloff), 0.95) + 0.003
  }

  function mouthRelief(side: number, y: number) {
    const offset = y - lipSeam(side)
    const crease = creaseDepth * Math.exp(-((offset / creaseWidth) ** 2)) * smoothstep(1.04, 0.85, side / halfWidth)
    return reliefAt(side, offset) - crease
  }

  return { lipSeam, upperLipHeight, lowerLipHeight, mouthRelief }
}
