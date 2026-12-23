import type { Point } from '../sculpt/fieldMath'
import type { MeshPart } from './meshParts'

type Floats = Float32Array<ArrayBuffer>

export interface MetalMesh {
  points: Floats
  normals: Floats
  outward: Floats
  finish: Floats
  indices: Uint32Array<ArrayBuffer>
}

export interface GlazeMesh {
  points: Floats
  normals: Floats
  tint: Floats
  secondTint: Floats
  beadPlace: Floats
  glaze: Floats
  indices: Uint32Array<ArrayBuffer>
}

export interface LinkSet {
  link: MetalMesh
  matrices: Floats
  outward: Floats
}

export interface ShadeMesh {
  points: Floats
  shade: Floats
  indices: Uint32Array<ArrayBuffer>
}

export interface EarringTier {
  metal: MetalMesh
  glaze: GlazeMesh | null
  hangFrom: Point
  swingLength: number
}

export interface EarringDrop {
  pivot: Point
  facing: number
  inwardLimit: number
  tiers: EarringTier[]
}

export interface ForgedJewellery {
  metal: MetalMesh
  glaze: GlazeMesh | null
  chains: LinkSet[]
  drops: EarringDrop[]
  shade: ShadeMesh
}

export interface MetalFinish {
  hammering: number
  creviceAt?: (vertex: number) => number
}

export function createMetalCollector() {
  const points: number[] = []
  const normals: number[] = []
  const outwards: number[] = []
  const finishes: number[] = []
  const indices: number[] = []
  return {
    add(part: MeshPart, outward: Point, { hammering, creviceAt }: MetalFinish) {
      const start = points.length / 3
      for (let offset = 0; offset < part.points.length; offset += 3) {
        points.push(part.points[offset], part.points[offset + 1], part.points[offset + 2])
        normals.push(part.normals[offset], part.normals[offset + 1], part.normals[offset + 2])
        outwards.push(...outward)
        finishes.push(hammering, creviceAt ? creviceAt(offset / 3) : 0)
      }
      for (const index of part.indices) indices.push(start + index)
    },
    finish(): MetalMesh {
      return {
        points: new Float32Array(points),
        normals: new Float32Array(normals),
        outward: new Float32Array(outwards),
        finish: new Float32Array(finishes),
        indices: new Uint32Array(indices),
      }
    },
  }
}

export type GlazePattern = 'plain' | 'bands' | 'speckles' | 'strokes' | 'ombre'
const PATTERN_CODES: Record<GlazePattern, number> = { plain: 0, bands: 1, speckles: 2, strokes: 3, ombre: 4 }

export interface GlazeLook {
  tint: Point
  secondTint: Point
  glassiness: number
  gloss: number
  pattern: GlazePattern
  seed: number
  size: number
}

export function createGlazeCollector() {
  const points: number[] = []
  const normals: number[] = []
  const tints: number[] = []
  const secondTints: number[] = []
  const beadPlaces: number[] = []
  const glazes: number[] = []
  const indices: number[] = []
  return {
    add(part: MeshPart, localPart: MeshPart, look: GlazeLook) {
      const start = points.length / 3
      for (let offset = 0; offset < part.points.length; offset += 3) {
        points.push(part.points[offset], part.points[offset + 1], part.points[offset + 2])
        normals.push(part.normals[offset], part.normals[offset + 1], part.normals[offset + 2])
        tints.push(...look.tint)
        secondTints.push(...look.secondTint)
        beadPlaces.push(
          localPart.points[offset] / look.size,
          localPart.points[offset + 1] / look.size,
          localPart.points[offset + 2] / look.size,
          look.seed,
        )
        glazes.push(look.glassiness, look.gloss, PATTERN_CODES[look.pattern])
      }
      for (const index of part.indices) indices.push(start + index)
    },
    finish(): GlazeMesh {
      return {
        points: new Float32Array(points),
        normals: new Float32Array(normals),
        tint: new Float32Array(tints),
        secondTint: new Float32Array(secondTints),
        beadPlace: new Float32Array(beadPlaces),
        glaze: new Float32Array(glazes),
        indices: new Uint32Array(indices),
      }
    },
  }
}

export type MetalCollector = ReturnType<typeof createMetalCollector>
export type GlazeCollector = ReturnType<typeof createGlazeCollector>
