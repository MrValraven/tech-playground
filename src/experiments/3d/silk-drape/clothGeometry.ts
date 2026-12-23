import { BufferAttribute, BufferGeometry } from 'three'
import { CLOTH_POINTS } from './clothGrid'

const DETAIL = 3
const HEM_SIDES = 8

function assembleGeometry(points: number[], tangents: number[], indices: number[]) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(points), 3))
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(points.length), 3))
  geometry.setAttribute('tangent', new BufferAttribute(new Float32Array(tangents), 4))
  geometry.setIndex(indices)
  return geometry
}

export function createSheetGeometry() {
  const side = (CLOTH_POINTS - 1) * DETAIL + 1
  const points: number[] = []
  const tangents: number[] = []
  const indices: number[] = []
  for (let row = 0; row < side; row++) {
    for (let column = 0; column < side; column++) {
      points.push(column / DETAIL, row / DETAIL, 0)
      tangents.push(1, 0, 0, 1)
      if (row === side - 1 || column === side - 1) continue
      const corner = row * side + column
      indices.push(corner, corner + side, corner + 1, corner + 1, corner + side, corner + side + 1)
    }
  }
  return assembleGeometry(points, tangents, indices)
}

export function createHemGeometry() {
  const last = CLOTH_POINTS - 1
  const stepsPerSide = last * DETAIL
  const corners = [[0, 0], [last, 0], [last, last], [0, last]]
  const points: number[] = []
  const outwards: number[] = []
  const indices: number[] = []
  let ring = 0
  for (let side = 0; side < 4; side++) {
    const start = corners[side]
    const end = corners[(side + 1) % 4]
    const outward = [[0, -1], [1, 0], [0, 1], [-1, 0]][side]
    for (let step = 0; step <= stepsPerSide; step++) {
      const share = step / stepsPerSide
      for (let turn = 0; turn <= HEM_SIDES; turn++) {
        points.push(
          start[0] + (end[0] - start[0]) * share,
          start[1] + (end[1] - start[1]) * share,
          (turn / HEM_SIDES) * Math.PI * 2,
        )
        outwards.push(outward[0], outward[1], 0, 1)
      }
      if (step < stepsPerSide) {
        for (let turn = 0; turn < HEM_SIDES; turn++) {
          const corner = ring * (HEM_SIDES + 1) + turn
          const above = corner + HEM_SIDES + 1
          indices.push(corner, corner + 1, above, above, corner + 1, above + 1)
        }
      }
      ring++
    }
  }
  return assembleGeometry(points, outwards, indices)
}
