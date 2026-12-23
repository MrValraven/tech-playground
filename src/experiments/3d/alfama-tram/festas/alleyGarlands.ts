import { MathUtils, Vector3 } from 'three'
import { facadeHeight } from '../facade'
import { housePlan } from '../housePlan'
import { stairways } from '../stairways'
import type { Dressing } from './dressing'
import { hangGarland } from './garlands'
import type { GarlandStyle } from './garlands'

const HANGING_HEIGHT = 3.5
const EDGE_TOLERANCE = 1
const ALLEY_STYLES: GarlandStyle[] = ['pennants', 'fringes', 'bulbs']

function findWall(x: number, outwards: number, height: number, z: number) {
  for (const { frame, design } of housePlan) {
    const [houseX, base, front] = [frame.elements[12], frame.elements[13], frame.elements[14]]
    const edge = houseX - (outwards * design.width) / 2
    const isAlongside = z < front - 0.2 && z > front - design.depth + 0.2
    if (isAlongside && Math.abs(edge - x) < EDGE_TOLERANCE && height < base + facadeHeight(design.floors.length)) return edge
  }
  return null
}

export function crossAlleys(dressing: Dressing) {
  for (const { axis, low, high, across } of stairways) {
    if (axis !== 'z') continue
    ALLEY_STYLES.forEach((style, index) => {
      const share = 0.2 + index * 0.27
      const z = MathUtils.lerp(low.at, high.at, share)
      const height = MathUtils.lerp(low.level, high.level, share) + HANGING_HEIGHT
      const left = findWall(across[0], -1, height, z)
      const right = findWall(across[1], 1, height, z)
      if (left === null || right === null) return
      hangGarland(dressing, new Vector3(left, height, z), new Vector3(right, height, z), style)
    })
  }
}
