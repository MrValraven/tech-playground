import { createBodySurface } from '../../../../components/portrait/jewellery/bodySurface'
import { createShadeCollector } from '../../../../components/portrait/jewellery/contactShade'
import type { Point } from '../../../../components/portrait/sculpt/fieldMath'
import { skinField } from '../sculpt/figureField'
import { threadCurbChain } from './curbChain'
import type { CurbStyle } from './curbChain'
import { layRestingLoop } from './restingLoop'

const CHUNKY: CurbStyle = { pitch: 0.075, halfWidth: 0.028, wire: 0.0088, twist: 0.8, halfThickness: 0.0178, steps: 40, segments: 10, looseness: 0.22, seed: 4127 }
const FINE: CurbStyle = { pitch: 0.036, halfWidth: 0.0128, wire: 0.004, twist: 0.8, halfThickness: 0.0082, steps: 20, segments: 6, looseness: 0.35, seed: 913 }

export const neckSurface = createBodySurface(skinField)

const CHUNKY_GRIPPED_ROUTE: readonly Point[] = [
  [0, -1.44, -0.98],
  [0.3, -1.4, -0.95],
  [0.52, -1.34, -0.76],
  [0.6, -1.35, -0.46],
  [0.561, -1.43, -0.237],
  [0.503, -1.473, -0.171],
]

const FINE_GRIPPED_ROUTE: readonly Point[] = [
  [0, -1.54, -1],
  [0.34, -1.48, -0.97],
  [0.6, -1.38, -0.78],
  [0.69, -1.38, -0.46],
  [0.64, -1.5, -0.24],
]

export function hangNeckChains() {
  const chunkyLoop = layRestingLoop({ surface: neckSurface, grippedRoute: CHUNKY_GRIPPED_ROUTE, lowestHeight: -1.99, reach: CHUNKY.halfThickness })
  const fineLoop = layRestingLoop({ surface: neckSurface, grippedRoute: FINE_GRIPPED_ROUTE, lowestHeight: -2.4, reach: FINE.halfThickness })
  const shades = createShadeCollector(neckSurface)
  shades.addLoop(chunkyLoop, () => 0.034, 0.62)
  shades.addLoop(fineLoop, () => 0.009, 0.42)
  return {
    chains: [threadCurbChain(chunkyLoop, CHUNKY, neckSurface), threadCurbChain(fineLoop, FINE, neckSurface)],
    loops: [chunkyLoop, fineLoop],
    shade: shades.finish(),
  }
}
