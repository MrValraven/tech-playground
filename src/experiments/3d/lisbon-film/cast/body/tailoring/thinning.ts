import type { SolidShape } from './garmentMesh'

const QUADRIC = 10
const FLATTEST_FLIP = 0.25
const PASSES = 40
const SHARE_PER_PASS = 0.35

function faceQuadrics(positions: ArrayLike<number>, indices: Uint32Array, count: number) {
  const quadrics = new Float64Array((positions.length / 3) * QUADRIC)
  for (let corner = 0; corner < count; corner += 3) {
    const [first, second, third] = [indices[corner] * 3, indices[corner + 1] * 3, indices[corner + 2] * 3]
    const alongX = positions[second] - positions[first]
    const alongY = positions[second + 1] - positions[first + 1]
    const alongZ = positions[second + 2] - positions[first + 2]
    const asideX = positions[third] - positions[first]
    const asideY = positions[third + 1] - positions[first + 1]
    const asideZ = positions[third + 2] - positions[first + 2]
    let normalX = alongY * asideZ - alongZ * asideY
    let normalY = alongZ * asideX - alongX * asideZ
    let normalZ = alongX * asideY - alongY * asideX
    const area = Math.sqrt(normalX * normalX + normalY * normalY + normalZ * normalZ)
    if (area === 0) continue
    normalX /= area
    normalY /= area
    normalZ /= area
    const offset = -(normalX * positions[first] + normalY * positions[first + 1] + normalZ * positions[first + 2])
    const parts = [normalX * normalX, normalX * normalY, normalX * normalZ, normalX * offset, normalY * normalY, normalY * normalZ, normalY * offset, normalZ * normalZ, normalZ * offset, offset * offset]
    for (const vertex of [first, second, third]) {
      for (let part = 0; part < QUADRIC; part++) quadrics[(vertex / 3) * QUADRIC + part] += parts[part] * area
    }
  }
  return quadrics
}

function errorAt(quadrics: Float64Array, first: number, second: number, x: number, y: number, z: number) {
  const from = first * QUADRIC
  const to = second * QUADRIC
  const part = (index: number) => quadrics[from + index] + quadrics[to + index]
  return part(0) * x * x + 2 * part(1) * x * y + 2 * part(2) * x * z + 2 * part(3) * x + part(4) * y * y + 2 * part(5) * y * z + 2 * part(6) * y + part(7) * z * z + 2 * part(8) * z + part(9)
}

function trianglesAround(indices: Uint32Array, count: number, vertexCount: number) {
  const starts = new Uint32Array(vertexCount + 1)
  for (let corner = 0; corner < count; corner++) starts[indices[corner] + 1]++
  for (let vertex = 0; vertex < vertexCount; vertex++) starts[vertex + 1] += starts[vertex]
  const filled = starts.slice()
  const triangles = new Uint32Array(count)
  for (let corner = 0; corner < count; corner++) triangles[filled[indices[corner]]++] = corner - (corner % 3)
  return { starts, triangles }
}

export function thinOut({ positions, indices }: SolidShape, targets: readonly number[], importanceOf: (vertex: number) => number = () => 1) {
  const vertexCount = positions.length / 3
  const current = Uint32Array.from(indices)
  let count = current.length
  const quadrics = faceQuadrics(positions, current, count)
  const importance = Float64Array.from({ length: vertexCount }, (_, vertex) => importanceOf(vertex))
  const isTouched = new Uint8Array(vertexCount)
  const movesTo = new Uint32Array(vertexCount)

  const isFolding = (from: number, to: number, starts: Uint32Array, triangles: Uint32Array) => {
    for (let place = starts[from]; place < starts[from + 1]; place++) {
      const triangle = triangles[place]
      const slot = current[triangle] === from ? 0 : current[triangle + 1] === from ? 1 : 2
      const next = current[triangle + ((slot + 1) % 3)]
      const last = current[triangle + ((slot + 2) % 3)]
      if (next === to || last === to) continue
      const [origin, moved, ahead, behind] = [from * 3, to * 3, next * 3, last * 3]
      const spanX = positions[behind] - positions[ahead]
      const spanY = positions[behind + 1] - positions[ahead + 1]
      const spanZ = positions[behind + 2] - positions[ahead + 2]
      const facing = (corner: number) => {
        const x = positions[ahead] - positions[corner]
        const y = positions[ahead + 1] - positions[corner + 1]
        const z = positions[ahead + 2] - positions[corner + 2]
        return [y * spanZ - z * spanY, z * spanX - x * spanZ, x * spanY - y * spanX]
      }
      const before = facing(origin)
      const after = facing(moved)
      const agreement = before[0] * after[0] + before[1] * after[1] + before[2] * after[2]
      if (agreement <= FLATTEST_FLIP * Math.hypot(...before) * Math.hypot(...after)) return true
    }
    return false
  }

  const collapse = (target: number) => {
    const { starts, triangles } = trianglesAround(current, count, vertexCount)
    const froms: number[] = []
    const tos: number[] = []
    const costs: number[] = []
    for (let corner = 0; corner < count; corner++) {
      const first = current[corner]
      const second = current[corner - (corner % 3) + ((corner + 1) % 3)]
      if (first > second) continue
      const errorTo = errorAt(quadrics, first, second, positions[second * 3], positions[second * 3 + 1], positions[second * 3 + 2]) * importance[first]
      const errorFrom = errorAt(quadrics, first, second, positions[first * 3], positions[first * 3 + 1], positions[first * 3 + 2]) * importance[second]
      const length = Math.hypot(positions[first * 3] - positions[second * 3], positions[first * 3 + 1] - positions[second * 3 + 1], positions[first * 3 + 2] - positions[second * 3 + 2])
      froms.push(errorTo < errorFrom ? first : second)
      tos.push(errorTo < errorFrom ? second : first)
      costs.push(Math.min(errorTo, errorFrom) + length ** 4 * 0.02)
    }
    const order = Uint32Array.from(costs.keys()).sort((one, other) => costs[one] - costs[other])
    isTouched.fill(0)
    for (let vertex = 0; vertex < vertexCount; vertex++) movesTo[vertex] = vertex
    const wanted = Math.ceil(Math.min((count - target) / 6, order.length * SHARE_PER_PASS))
    let collapsed = 0
    for (const edge of order) {
      if (collapsed >= wanted) break
      const from = froms[edge]
      const to = tos[edge]
      if (isTouched[from] || isTouched[to] || isFolding(from, to, starts, triangles)) continue
      movesTo[from] = to
      for (let part = 0; part < QUADRIC; part++) quadrics[to * QUADRIC + part] += quadrics[from * QUADRIC + part]
      for (let place = starts[from]; place < starts[from + 1]; place++) {
        for (let slot = 0; slot < 3; slot++) isTouched[current[triangles[place] + slot]] = 1
      }
      collapsed++
    }
    let kept = 0
    for (let corner = 0; corner < count; corner += 3) {
      const [first, second, third] = [movesTo[current[corner]], movesTo[current[corner + 1]], movesTo[current[corner + 2]]]
      if (first === second || second === third || third === first) continue
      current[kept++] = first
      current[kept++] = second
      current[kept++] = third
    }
    count = kept
    return collapsed
  }

  return targets.map(triangles => {
    const target = triangles * 3
    for (let pass = 0; pass < PASSES && count > target; pass++) if (collapse(target) === 0) break
    return current.slice(0, count)
  })
}
