import type { DistanceField, Point } from '../sculpt/fieldMath'
import { createAxis, meshSurface, mirrorAxis } from '../sculpt/surfaceMesh'
import { UNMOVED, add, cross, normalised, placed, scaled, subtract, turned, withoutPart } from '../sculpt/vectors'
import type { Placement } from '../sculpt/vectors'

export interface MeshPart {
  points: number[]
  normals: number[]
  indices: number[]
}

function smoothNormals(points: readonly number[], indices: readonly number[]) {
  const normals = new Array<number>(points.length).fill(0)
  for (let face = 0; face < indices.length; face += 3) {
    const first = indices[face] * 3
    const second = indices[face + 1] * 3
    const third = indices[face + 2] * 3
    const alongX = points[second] - points[first]
    const alongY = points[second + 1] - points[first + 1]
    const alongZ = points[second + 2] - points[first + 2]
    const acrossX = points[third] - points[first]
    const acrossY = points[third + 1] - points[first + 1]
    const acrossZ = points[third + 2] - points[first + 2]
    const normalX = alongY * acrossZ - alongZ * acrossY
    const normalY = alongZ * acrossX - alongX * acrossZ
    const normalZ = alongX * acrossY - alongY * acrossX
    for (const corner of [first, second, third]) {
      normals[corner] += normalX
      normals[corner + 1] += normalY
      normals[corner + 2] += normalZ
    }
  }
  for (let corner = 0; corner < normals.length; corner += 3) {
    const length = Math.hypot(normals[corner], normals[corner + 1], normals[corner + 2]) || 1
    normals[corner] /= length
    normals[corner + 1] /= length
    normals[corner + 2] /= length
  }
  return normals
}

function createPart(points: number[], indices: number[]): MeshPart {
  return { points, indices, normals: smoothNormals(points, indices) }
}

export function placePart(part: MeshPart, placement: Placement): MeshPart {
  const points: number[] = []
  const normals: number[] = []
  for (let offset = 0; offset < part.points.length; offset += 3) {
    points.push(...placed(placement, [part.points[offset], part.points[offset + 1], part.points[offset + 2]]))
    normals.push(...turned(placement, [part.normals[offset], part.normals[offset + 1], part.normals[offset + 2]]))
  }
  return { points, normals, indices: part.indices }
}

function closeRings(rings: number, segments: number, isLooped: boolean) {
  const indices: number[] = []
  const spans = isLooped ? rings : rings - 1
  for (let ring = 0; ring < spans; ring++) {
    const nextRing = (ring + 1) % rings
    for (let segment = 0; segment < segments; segment++) {
      const nextSegment = (segment + 1) % segments
      const corner = ring * segments + segment
      const beside = ring * segments + nextSegment
      const ahead = nextRing * segments + segment
      const diagonal = nextRing * segments + nextSegment
      indices.push(corner, beside, diagonal, corner, diagonal, ahead)
    }
  }
  return indices
}

interface TubeOptions {
  path: readonly Point[]
  segments: number
  isLooped?: boolean
  facing?: Point
  reachAt: (share: number, angle: number) => number
}

export function createTube({ path, segments, isLooped = false, facing, reachAt }: TubeOptions): MeshPart {
  const count = path.length
  const points: number[] = []
  let side: Point = [0, 0, 0]
  for (let step = 0; step < count; step++) {
    const before = path[isLooped ? (step + count - 1) % count : Math.max(step - 1, 0)]
    const after = path[isLooped ? (step + 1) % count : Math.min(step + 1, count - 1)]
    const along = normalised(subtract(after, before))
    if (facing) side = facing
    else if (step === 0) side = Math.abs(along[1]) < 0.8 ? [0, 1, 0] : [1, 0, 0]
    side = normalised(withoutPart(side, along))
    const across = cross(along, side)
    const share = step / (isLooped ? count : count - 1)
    for (let segment = 0; segment < segments; segment++) {
      const angle = (segment / segments) * Math.PI * 2
      const reach = reachAt(share, angle)
      points.push(
        ...add(path[step], add(scaled(side, Math.cos(angle) * reach), scaled(across, Math.sin(angle) * reach))),
      )
    }
  }
  const indices = closeRings(count, segments, isLooped)
  if (!isLooped) {
    const start = points.length / 3
    points.push(...path[0], ...path[count - 1])
    const lastRing = (count - 1) * segments
    for (let segment = 0; segment < segments; segment++) {
      const nextSegment = (segment + 1) % segments
      indices.push(start, nextSegment, segment, start + 1, lastRing + segment, lastRing + nextSegment)
    }
  }
  return createPart(points, indices)
}

export type ProfilePoint = readonly [radius: number, height: number]

interface LatheOptions {
  profile: readonly ProfilePoint[]
  segments: number
  isLooped?: boolean
  reachAt?: (angle: number, height: number) => number
}

export function createLathe({ profile, segments, isLooped = false, reachAt }: LatheOptions): MeshPart {
  const points: number[] = []
  for (const [radius, height] of profile) {
    for (let segment = 0; segment < segments; segment++) {
      const angle = (segment / segments) * Math.PI * 2
      const reach = radius * (reachAt ? reachAt(angle, height) : 1)
      points.push(Math.sin(angle) * reach, height, Math.cos(angle) * reach)
    }
  }
  return createPart(points, closeRings(profile.length, segments, isLooped))
}

export function createSphere(radius: number, segments: number, rings: number): MeshPart {
  const profile = Array.from({ length: rings + 1 }, (_, ring): ProfilePoint => {
    const angle = Math.PI * (ring / rings)
    return [Math.max(Math.sin(angle) * radius, radius * 0.002), -Math.cos(angle) * radius]
  })
  return createLathe({ profile, segments })
}

export function createRing(radius: number, wire: number, steps: number, segments: number): MeshPart {
  const path = Array.from({ length: steps }, (_, step): Point => {
    const angle = (step / steps) * Math.PI * 2
    return [Math.sin(angle) * radius, Math.cos(angle) * radius, 0]
  })
  return createTube({ path, segments, isLooped: true, facing: [0, 0, 1], reachAt: () => wire })
}

export function createLink(length: number, width: number, wire: number, steps: number, segments: number): MeshPart {
  const bend = width / 2
  const straight = Math.max(length - width, 0)
  const total = Math.PI * bend * 2 + straight * 2
  const path = Array.from({ length: steps }, (_, step): Point => {
    let travelled = (step / steps) * total
    if (travelled < straight) return [bend, travelled - straight / 2, 0]
    travelled -= straight
    if (travelled < Math.PI * bend) {
      const angle = travelled / bend
      return [Math.cos(angle) * bend, straight / 2 + Math.sin(angle) * bend, 0]
    }
    travelled -= Math.PI * bend
    if (travelled < straight) return [-bend, straight / 2 - travelled, 0]
    const angle = (travelled - straight) / bend
    return [-Math.cos(angle) * bend, -straight / 2 - Math.sin(angle) * bend, 0]
  })
  return createTube({ path, segments, isLooped: true, facing: [0, 0, 1], reachAt: () => wire })
}

export type OutlinePoint = readonly [across: number, upward: number]

interface PlateOptions {
  outlineAt: (angle: number) => OutlinePoint
  halfThickness: number
  rim: number
  segments: number
  rings: number
  dish?: number
}

export function createPlate({ outlineAt, halfThickness, rim, segments, rings, dish = 0 }: PlateOptions): MeshPart {
  const outline = Array.from({ length: segments }, (_, step) => outlineAt((step / segments) * Math.PI * 2))
  const points: number[] = []
  const layers = rings * 2 + 1
  for (let layer = 0; layer < layers; layer++) {
    const isFront = layer < rings
    const depth = isFront ? layer / rings : (layers - 1 - layer) / rings
    const share = Math.max(layer === rings ? 1 : Math.sin(depth * Math.PI * 0.5) * 0.999, 0.004)
    const edge = Math.max((share - (1 - rim)) / rim, 0)
    const height = halfThickness * Math.sqrt(Math.max(1 - edge * edge, 0)) * (isFront ? 1 : -1)
    for (const [across, upward] of outline) {
      points.push(across * share, upward * share, height - dish * (1 - share * share))
    }
  }
  return createPart(points, closeRings(layers, segments, false))
}

interface CastOptions {
  field: (across: number, upward: number, depth: number) => number
  halfDepth: number
  acrossFrom: number
  acrossTo: number
  from: number
  to: number
  cell: number
}

export function createCast({ field, halfDepth, acrossFrom, acrossTo, from, to, cell }: CastOptions): MeshPart {
  const distanceAt: DistanceField = (depth, upward, across) => field(across, upward, depth)
  const mesh = meshSurface(
    distanceAt,
    mirrorAxis([{ from: 0, to: halfDepth, cell: cell * 0.7 }]),
    createAxis([{ from, to, cell }]),
    createAxis([{ from: acrossFrom, to: acrossTo, cell }]),
    () => true,
  )
  const placement: Placement = { ...UNMOVED, right: [0, 0, 1], up: [0, 1, 0], forward: [1, 0, 0] }
  const part = { points: Array.from(mesh.points), normals: Array.from(mesh.normals), indices: Array.from(mesh.indices) }
  const castPart = placePart(part, placement)
  const indices: number[] = []
  for (let face = 0; face < castPart.indices.length; face += 3) {
    indices.push(castPart.indices[face], castPart.indices[face + 2], castPart.indices[face + 1])
  }
  return { ...castPart, indices }
}
