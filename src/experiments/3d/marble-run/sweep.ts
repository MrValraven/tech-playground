import { BufferAttribute, BufferGeometry, ShapeUtils, Vector2, Vector3 } from 'three'

export interface TrackFrame {
  position: Vector3
  tangent: Vector3
  side: Vector3
  up: Vector3
  distance: number
  flare?: number
}

export type ProfilePoint = readonly [side: number, up: number]

export interface SurfaceData {
  positions: Float32Array
  indices: Uint32Array
}

export function placeOnFrame(frame: TrackFrame, [side, up]: ProfilePoint) {
  return frame.position.clone().addScaledVector(frame.side, side * (frame.flare ?? 1)).addScaledVector(frame.up, up)
}

function sweepPositions(frames: readonly TrackFrame[], profile: readonly ProfilePoint[]) {
  return frames.flatMap(frame => profile.flatMap(point => placeOnFrame(frame, point).toArray()))
}

function stripIndices(rowCount: number, columnCount: number, isClosed: boolean) {
  const indices: number[] = []
  const columnLimit = isClosed ? columnCount : columnCount - 1
  for (let row = 0; row < rowCount - 1; row++) {
    for (let column = 0; column < columnLimit; column++) {
      const here = row * columnCount + column
      const beside = row * columnCount + ((column + 1) % columnCount)
      indices.push(here, beside, here + columnCount)
      indices.push(beside, beside + columnCount, here + columnCount)
    }
  }
  return indices
}

export function sweepSurface(frames: readonly TrackFrame[], profile: readonly ProfilePoint[]): SurfaceData {
  return {
    positions: new Float32Array(sweepPositions(frames, profile)),
    indices: new Uint32Array(stripIndices(frames.length, profile.length, false)),
  }
}

export function revolveSurface(profile: readonly ProfilePoint[], center: Vector3, segments: number): SurfaceData {
  const positions: number[] = []
  for (let segment = 0; segment < segments; segment++) {
    const angle = (segment / segments) * Math.PI * 2
    for (const [radius, height] of profile) {
      positions.push(center.x + Math.cos(angle) * radius, center.y + height, center.z + Math.sin(angle) * radius)
    }
  }
  const indices: number[] = []
  for (let segment = 0; segment < segments; segment++) {
    for (let level = 0; level < profile.length - 1; level++) {
      const here = segment * profile.length + level
      const following = ((segment + 1) % segments) * profile.length + level
      indices.push(here, here + 1, following)
      indices.push(following, here + 1, following + 1)
    }
  }
  return { positions: new Float32Array(positions), indices: new Uint32Array(indices) }
}

export function circleProfile(center: ProfilePoint, radius: number, segments: number): ProfilePoint[] {
  return Array.from({ length: segments }, (_, index) => {
    const angle = -(index / segments) * Math.PI * 2
    return [center[0] + Math.cos(angle) * radius, center[1] + Math.sin(angle) * radius] as const
  })
}

export function createSweptGeometry(frames: readonly TrackFrame[], profile: readonly ProfilePoint[]) {
  const wall = new BufferGeometry()
  const positions = sweepPositions(frames, profile)
  const indices = stripIndices(frames.length, profile.length, true)
  const capTriangles = ShapeUtils.triangulateShape(
    profile.map(([side, up]) => new Vector2(side, up)),
    []
  )
  const firstCap = positions.length / 3
  for (const frame of [frames[0], frames[frames.length - 1]]) {
    positions.push(...profile.flatMap(point => placeOnFrame(frame, point).toArray()))
  }
  for (const [first, second, third] of capTriangles) {
    indices.push(firstCap + first, firstCap + third, firstCap + second)
    const lastCap = firstCap + profile.length
    indices.push(lastCap + first, lastCap + second, lastCap + third)
  }
  wall.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  wall.setIndex(indices)
  wall.computeVertexNormals()
  return wall
}
