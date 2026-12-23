export const STRANDS_PER_ROW = 64
export const LOOK_SIZE = 4
export const SHADOW_STRANDS = 3000

export interface StrandSet {
  strandCount: number
  pointsPerStrand: number
  places: Float32Array<ArrayBuffer>
  shades: Uint8Array<ArrayBuffer>
  exposures: Float32Array<ArrayBuffer>
  looks: Float32Array<ArrayBuffer>
}

export function createStrandSet(strandCount: number, pointsPerStrand: number): StrandSet {
  const rows = Math.ceil(strandCount / STRANDS_PER_ROW)
  const texels = rows * STRANDS_PER_ROW * pointsPerStrand
  return {
    strandCount,
    pointsPerStrand,
    places: new Float32Array(texels * 4),
    shades: new Uint8Array(texels * 4),
    exposures: new Float32Array(strandCount).fill(1),
    looks: new Float32Array(strandCount * LOOK_SIZE),
  }
}
