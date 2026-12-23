import { clamp } from '../sculpt/fieldMath'
import { findEdges } from './clothMesh'
import type { ClothMesh } from './clothMesh'
import type { OcclusionVolume } from './occlusion'

export interface GarmentMesh {
  points: Float32Array
  normals: Int8Array
  patterns: Float32Array
  traits: Uint8Array
  indices: Uint32Array
  anchors?: Float32Array
  tints?: Float32Array
}

export interface ShellSettings {
  halfThicknessAt: (panel: number, across: number, along: number) => number
  loosenessAt: (point: number) => number
  occlusion: OcclusionVolume
  hasInnerLayer: boolean
}

const RIM_TURNS = [Math.PI / 4, 0, -Math.PI / 4] as const

export function computeNormals(positions: Float32Array, quads: Int32Array) {
  const normals = new Float32Array(positions.length)
  for (let quad = 0; quad < quads.length; quad += 4) {
    const first = quads[quad] * 3
    const second = quads[quad + 1] * 3
    const third = quads[quad + 2] * 3
    const fourth = quads[quad + 3] * 3
    const alongX = positions[third] - positions[first]
    const alongY = positions[third + 1] - positions[first + 1]
    const alongZ = positions[third + 2] - positions[first + 2]
    const acrossX = positions[fourth] - positions[second]
    const acrossY = positions[fourth + 1] - positions[second + 1]
    const acrossZ = positions[fourth + 2] - positions[second + 2]
    const normalX = alongY * acrossZ - alongZ * acrossY
    const normalY = alongZ * acrossX - alongX * acrossZ
    const normalZ = alongX * acrossY - alongY * acrossX
    for (let corner = 0; corner < 4; corner++) {
      const offset = quads[quad + corner] * 3
      normals[offset] += normalX
      normals[offset + 1] += normalY
      normals[offset + 2] += normalZ
    }
  }
  for (let offset = 0; offset < normals.length; offset += 3) {
    const length = Math.hypot(normals[offset], normals[offset + 1], normals[offset + 2]) || 1
    normals[offset] /= length
    normals[offset + 1] /= length
    normals[offset + 2] /= length
  }
  return normals
}

function computeHollows(positions: Float32Array, normals: Float32Array, quads: Int32Array) {
  const pointCount = positions.length / 3
  const sums = new Float32Array(pointCount)
  const counts = new Uint8Array(pointCount)
  for (let corner = 0; corner < quads.length; corner++) {
    const point = quads[corner] * 3
    const other = quads[(corner & ~3) + ((corner + 1) & 3)] * 3
    const gapX = positions[other] - positions[point]
    const gapY = positions[other + 1] - positions[point + 1]
    const gapZ = positions[other + 2] - positions[point + 2]
    const length = Math.sqrt(gapX * gapX + gapY * gapY + gapZ * gapZ) + 1e-6
    const turn = (gapX * (normals[other] - normals[point]) + gapY * (normals[other + 1] - normals[point + 1]) + gapZ * (normals[other + 2] - normals[point + 2])) / length
    sums[point / 3] += turn
    sums[other / 3] += turn
    counts[point / 3]++
    counts[other / 3]++
  }
  return sums.map((sum, point) => sum / Math.max(counts[point], 1))
}

function findRim(mesh: ClothMesh, normals: Float32Array) {
  const { positions, quads, sheetQuads } = mesh
  const edges = findEdges(quads, positions.length / 3)
  const outward = new Float32Array(positions.length)
  const rimCorners: number[] = []
  for (let corner = 0; corner < quads.length; corner++) {
    if (edges.secondQuads[edges.quadEdges[corner]] >= 0) continue
    rimCorners.push(corner)
    const start = quads[corner] * 3
    const end = quads[(corner & ~3) + ((corner + 1) & 3)] * 3
    const gapX = positions[end] - positions[start]
    const gapY = positions[end + 1] - positions[start + 1]
    const gapZ = positions[end + 2] - positions[start + 2]
    for (const point of [start, end]) {
      outward[point] += gapY * normals[point + 2] - gapZ * normals[point + 1]
      outward[point + 1] += gapZ * normals[point] - gapX * normals[point + 2]
      outward[point + 2] += gapX * normals[point + 1] - gapY * normals[point]
    }
  }
  return { outward, rimCorners, sheetQuads }
}

export function buildShell(mesh: ClothMesh, settings: ShellSettings): GarmentMesh {
  const { positions, quads, sheetQuads, sheetParticles, sheetPatterns, quadPanels } = mesh
  const { halfThicknessAt, loosenessAt, occlusion, hasInnerLayer } = settings
  const normals = computeNormals(positions, quads)
  const hollows = computeHollows(positions, normals, quads)
  const { outward, rimCorners } = findRim(mesh, normals)
  const sheetCount = sheetParticles.length
  const sheetPanels = new Uint8Array(sheetCount)
  for (let corner = 0; corner < sheetQuads.length; corner++) sheetPanels[sheetQuads[corner]] = quadPanels[corner >> 2]
  const pointCount = positions.length / 3
  const openFront = new Float32Array(pointCount)
  const openBack = new Float32Array(pointCount)
  for (let point = 0; point < pointCount; point++) {
    const [x, y, z] = [positions[point * 3], positions[point * 3 + 1], positions[point * 3 + 2]]
    const [normalX, normalY, normalZ] = [normals[point * 3], normals[point * 3 + 1], normals[point * 3 + 2]]
    openFront[point] = clamp(occlusion.opennessAt(x + normalX * 0.05, y + normalY * 0.05, z + normalZ * 0.05, normalX, normalY, normalZ) * clamp(1 + hollows[point] * 1.5, 0.4, 1.12), 0, 1)
    if (!hasInnerLayer) continue
    openBack[point] = clamp(occlusion.opennessAt(x - normalX * 0.05, y - normalY * 0.05, z - normalZ * 0.05, -normalX, -normalY, -normalZ) * clamp(1 - hollows[point] * 1.5, 0.4, 1.12), 0, 1)
  }

  const points: number[] = []
  const packedNormals: number[] = []
  const patterns: number[] = []
  const traits: number[] = []
  const indices: number[] = []
  const addVertex = (sheetPoint: number, turn: number, lining: number) => {
    const particle = sheetParticles[sheetPoint]
    const offset = particle * 3
    const across = sheetPatterns[sheetPoint * 2]
    const along = sheetPatterns[sheetPoint * 2 + 1]
    const half = halfThicknessAt(sheetPanels[sheetPoint], across, along)
    const lift = Math.sin(turn)
    const reach = Math.cos(turn)
    const outwardLength = Math.hypot(outward[offset], outward[offset + 1], outward[offset + 2]) || 1
    for (let axis = 0; axis < 3; axis++) {
      const direction = normals[offset + axis] * lift + (outward[offset + axis] / outwardLength) * reach
      points.push(positions[offset + axis] + direction * half)
      packedNormals.push(Math.round(direction * 127))
    }
    packedNormals.push(0)
    patterns.push(across, along)
    const openness = lift > 0.01 ? openFront[particle] : lift < -0.01 ? openBack[particle] : (openFront[particle] + openBack[particle]) / 2
    traits.push(
      Math.round(openness * 255),
      Math.round(clamp(loosenessAt(particle), 0, 1) * 255),
      Math.round(lining * 255),
      sheetPanels[sheetPoint] * 80,
    )
    return points.length / 3 - 1
  }
  for (let sheetPoint = 0; sheetPoint < sheetCount; sheetPoint++) addVertex(sheetPoint, Math.PI / 2, 0)
  if (hasInnerLayer) for (let sheetPoint = 0; sheetPoint < sheetCount; sheetPoint++) addVertex(sheetPoint, -Math.PI / 2, 1)
  for (let quad = 0; quad < sheetQuads.length; quad += 4) {
    const corners = [sheetQuads[quad], sheetQuads[quad + 1], sheetQuads[quad + 2], sheetQuads[quad + 3]]
    indices.push(corners[0], corners[1], corners[2], corners[0], corners[2], corners[3])
    if (!hasInnerLayer) continue
    const [first, second, third, fourth] = corners.map(corner => corner + sheetCount)
    indices.push(first, third, second, first, fourth, third)
  }
  const rimRows = new Map<number, number[]>()
  const rimRowAt = (sheetPoint: number) => {
    const known = rimRows.get(sheetPoint)
    if (known) return known
    const row = [sheetPoint, ...RIM_TURNS.map(turn => addVertex(sheetPoint, turn, 0)), hasInnerLayer ? sheetPoint + sheetCount : addVertex(sheetPoint, -Math.PI / 2, 0)]
    rimRows.set(sheetPoint, row)
    return row
  }
  for (const corner of rimCorners) {
    const start = rimRowAt(sheetQuads[corner])
    const end = rimRowAt(sheetQuads[(corner & ~3) + ((corner + 1) & 3)])
    for (let step = 0; step < start.length - 1; step++) {
      indices.push(start[step], start[step + 1], end[step + 1], start[step], end[step + 1], end[step])
    }
  }
  return {
    points: Float32Array.from(points),
    normals: Int8Array.from(packedNormals),
    patterns: Float32Array.from(patterns),
    traits: Uint8Array.from(traits),
    indices: Uint32Array.from(indices),
  }
}
