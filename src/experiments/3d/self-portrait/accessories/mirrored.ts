import type { MeshPart } from '../../../../components/portrait/jewellery/meshParts'

export function mirroredPart({ points, normals, indices }: MeshPart): MeshPart {
  const flipSide = (value: number, offset: number) => (offset % 3 === 0 ? -value : value)
  const flippedIndices: number[] = []
  for (let face = 0; face < indices.length; face += 3) flippedIndices.push(indices[face], indices[face + 2], indices[face + 1])
  return { points: points.map(flipSide), normals: normals.map(flipSide), indices: flippedIndices }
}
