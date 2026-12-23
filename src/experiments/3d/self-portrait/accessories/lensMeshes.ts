import type { Point } from '../../../../components/portrait/sculpt/fieldMath'
import { normalised } from '../../../../components/portrait/sculpt/vectors'
import { lensNormal, lensOutline, placedOnLens, turnedWithLens } from './glassesShape'
import { mirroredPart } from './mirrored'
import { createNosePad } from './nosePads'

type Floats = Float32Array<ArrayBuffer>

export interface LensMesh {
  points: Floats
  normals: Floats
  backNormals: Floats
  place: Floats
  indices: Uint32Array<ArrayBuffer>
}

const RINGS = 18
const SEGMENTS = 84
const PAD_MARK = 2

export function cutLenses(): LensMesh {
  const points: number[] = []
  const normals: number[] = []
  const backNormals: number[] = []
  const places: number[] = []
  const indices: number[] = []

  const pad = createNosePad()
  for (const part of [pad, mirroredPart(pad)]) {
    const start = points.length / 3
    points.push(...part.points)
    normals.push(...part.normals)
    backNormals.push(...part.normals)
    for (let vertex = 0; vertex < part.points.length / 3; vertex++) places.push(0, 0, PAD_MARK)
    for (const index of part.indices) indices.push(start + index)
  }

  const backNormal: Point = normalised(turnedWithLens([0, 0, 1]))
  for (const side of [-1, 1]) {
    const start = points.length / 3
    for (let ring = 0; ring <= RINGS; ring++) {
      const share = ring / RINGS
      for (let segment = 0; segment < SEGMENTS; segment++) {
        const [edgeAcross, edgeUpward] = lensOutline((segment / SEGMENTS) * Math.PI * 2)
        const across = edgeAcross * share
        const upward = edgeUpward * share
        const [x, y, z] = placedOnLens(across, upward)
        const [normalX, normalY, normalZ] = lensNormal(across, upward)
        points.push(x * side, y, z)
        normals.push(normalX * side, normalY, normalZ)
        backNormals.push(backNormal[0] * side, backNormal[1], backNormal[2])
        places.push((across * side) / 0.244, upward / 0.244, share)
      }
    }
    for (let ring = 0; ring < RINGS; ring++) {
      for (let segment = 0; segment < SEGMENTS; segment++) {
        const nextSegment = (segment + 1) % SEGMENTS
        const corner = start + ring * SEGMENTS + segment
        const beside = start + ring * SEGMENTS + nextSegment
        const outer = corner + SEGMENTS
        const diagonal = beside + SEGMENTS
        if (side < 0) indices.push(corner, outer, diagonal, corner, diagonal, beside)
        else indices.push(corner, diagonal, outer, corner, beside, diagonal)
      }
    }
  }
  return {
    points: new Float32Array(points),
    normals: new Float32Array(normals),
    backNormals: new Float32Array(backNormals),
    place: new Float32Array(places),
    indices: new Uint32Array(indices),
  }
}
