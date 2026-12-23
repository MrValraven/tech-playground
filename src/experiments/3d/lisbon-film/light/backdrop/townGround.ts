import { BufferAttribute, BufferGeometry, MathUtils } from 'three'
import { BACK_EDGE, EDGE, beyondEdge, townHeight, townZ } from './townPlan'
import type { TownPaint } from './townMaterial'

const REACH = 1180
const DEEPEST = -1000
const QUAY_LINE = 30
const SUNK = 0.05

function growingSteps(from: number, to: number, firstStep: number, growth: number) {
  const places = [from]
  let step = firstStep
  while (places[places.length - 1] < to) {
    places.push(places[places.length - 1] + step)
    step *= growth
  }
  places[places.length - 1] = to
  return places
}

const outward = growingSteps(EDGE, REACH, 3.2, 1.1)
const columns = [...outward.toReversed().map(x => -x), ...growingSteps(-EDGE, EDGE, 5.5, 1).slice(1, -1), ...outward]

const terraceLines = [30, 26, 21.5, 14.75, 14.6, 12.3, 12.1, 8.6, 5.7, 5.5, 2, -3, -6.9, -7.1, -10, -14.9, -15.1, -19, -23, -26.1, -26.6, -29, -32, -35, -38]
const rows = [...terraceLines, ...growingSteps(-BACK_EDGE, -DEEPEST, 4, 1.08).map(depth => -depth)]

export function createTownGround() {
  const positions: number[] = []
  const index: number[] = []
  for (const depth of rows) {
    for (const x of columns) {
      const z = townZ(beyondEdge(x), depth)
      positions.push(x, townHeight(x, depth === QUAY_LINE ? z - 0.01 : z) - SUNK, z)
    }
  }
  for (let row = 0; row < rows.length - 1; row++) {
    for (let column = 0; column < columns.length - 1; column++) {
      const isUnderSet = rows[row + 1] >= BACK_EDGE && columns[column] >= -EDGE && columns[column + 1] <= EDGE
      if (isUnderSet) continue
      const corner = row * columns.length + column
      const below = corner + columns.length
      index.push(corner, corner + 1, below, below, corner + 1, below + 1)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

export const greenShareAt = (x: number, z: number) =>
  MathUtils.smoothstep(Math.sin(x * 0.041 + 1.3) * Math.cos(z * 0.037 - 0.8) + Math.sin(x * 0.013 + z * 0.019) * 0.6, 0.1, 0.9)

export const townGroundPaint: TownPaint = {
  paintSurface: `
    vec3 paintedGlow = vec3(0.0);
    float paintedRoughness = 0.94;
    float patches = townNoise(townSpot.xz * 0.09) * 0.6 + townNoise(townSpot.xz * 0.41) * 0.4;
    float grass = smoothstep(0.42, 0.66, townNoise(townSpot.xz * 0.032 + 7.0) * 0.7 + patches * 0.3);
    vec3 earth = mix(vec3(0.5, 0.42, 0.31), vec3(0.62, 0.54, 0.42), patches);
    vec3 green = mix(vec3(0.1, 0.13, 0.045), vec3(0.24, 0.25, 0.1), patches);
    float onSlope = smoothstep(-24.0, -34.0, townSpot.z) + smoothstep(90.0, 150.0, abs(townSpot.x));
    diffuseColor.rgb = mix(earth, green, grass * clamp(onSlope, 0.0, 1.0));`,
}
