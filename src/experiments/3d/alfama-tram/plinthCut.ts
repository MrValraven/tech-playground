import { MathUtils, Vector3 } from 'three'
import type { District } from './district'
import { block } from './geometryKit'
import { loftSections, sampleRange } from './loft'
import { PLINTH, QUAY_EDGE, RIVER_BED, groundHeight } from './terrain'

const CRUST_DEPTH = 0.34
const SKIN = 0.015
const CRUST_REACH = 0.045

const solidHeight = (x: number, z: number) => (z > QUAY_EDGE ? RIVER_BED : groundHeight(x, z) - 0.02)

export function cutPlinth({ parts }: District) {
  const { left, right, back, front, bottom } = PLINTH
  const sides: { spots: [number, number][]; push: [number, number] }[] = [
    { spots: [[left, front], [right, front]], push: [0, 1] },
    { spots: sampleRange(-front, -back, 0.05).map(z => [right, -z]), push: [1, 0] },
    { spots: sampleRange(-right, -left, 0.4).map(x => [-x, back]), push: [0, -1] },
    { spots: sampleRange(back, front, 0.05).map(z => [left, z]), push: [-1, 0] },
  ]
  for (const { spots, push } of sides) {
    const cutHeight = (x: number, z: number) =>
      solidHeight(MathUtils.clamp(x, left + 0.01, right - 0.01), MathUtils.clamp(z, back + 0.01, front - 0.01))
    parts.add('strata', loftSections(spots.map(([x, z]) => {
          const [skinX, skinZ] = [x + push[0] * SKIN, z + push[1] * SKIN]
          return [new Vector3(skinX, cutHeight(x, z), skinZ), new Vector3(skinX, bottom, skinZ)]
        })))
    const crust = spots.map(([x, z]) => {
      const top = cutHeight(x, z)
      return [
        new Vector3(x, top, z),
        new Vector3(x + push[0] * CRUST_REACH, top, z + push[1] * CRUST_REACH),
        new Vector3(x + push[0] * CRUST_REACH, top - CRUST_DEPTH, z + push[1] * CRUST_REACH),
        new Vector3(x, top - CRUST_DEPTH, z),
      ]
    })
    parts.add('stone', loftSections(crust), { color: '#8d8272' })
  }
  const width = right - left
  const depth = front - back
  const middleZ = (front + back) / 2
  parts.add('plinthBase', block(width + 0.9, 1.1, depth + 0.9, 0, bottom - 0.6, middleZ))
  parts.add('plinthBase', block(width + 0.5, 0.12, depth + 0.5, 0, bottom, middleZ))
  parts.add('brass', block(width + 0.7, 0.06, depth + 0.7, 0, bottom + 0.02, middleZ))
}
