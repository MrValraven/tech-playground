import type { Point } from '../sculpt/fieldMath'
import type { ClothMesh } from './clothMesh'
import { computeNormals } from './shell'

export interface ClothSample {
  point: Point
  normal: Point
  particle: number
}

export function createClothSampler(mesh: ClothMesh, panel: number, cell: number) {
  const normals = computeNormals(mesh.positions, mesh.quads)
  const particles = new Map<number, number>()
  const keyOf = (column: number, row: number) => (column + 512) * 2048 + row + 1024
  for (let corner = 0; corner < mesh.sheetQuads.length; corner++) {
    if (mesh.quadPanels[corner >> 2] !== panel) continue
    const sheetPoint = mesh.sheetQuads[corner]
    const column = Math.round(mesh.sheetPatterns[sheetPoint * 2] / cell)
    const row = Math.round(mesh.sheetPatterns[sheetPoint * 2 + 1] / cell)
    particles.set(keyOf(column, row), mesh.sheetParticles[sheetPoint])
  }
  return (across: number, along: number): ClothSample => {
    const column = Math.floor(across / cell)
    const row = Math.floor(along / cell)
    const shareAcross = across / cell - column
    const shareAlong = along / cell - row
    const point: [number, number, number] = [0, 0, 0]
    const normal: [number, number, number] = [0, 0, 0]
    let nearest = 0
    for (const [stepAcross, stepAlong, weight] of [
      [0, 0, (1 - shareAcross) * (1 - shareAlong)],
      [1, 0, shareAcross * (1 - shareAlong)],
      [0, 1, (1 - shareAcross) * shareAlong],
      [1, 1, shareAcross * shareAlong],
    ]) {
      if (weight < 1e-6) continue
      const particle = particles.get(keyOf(column + stepAcross, row + stepAlong))
      if (particle === undefined) throw new Error(`The garment has no cloth at ${across.toFixed(2)}, ${along.toFixed(2)}, so nothing can be sewn on there.`)
      if (weight >= 0.25) nearest = particle
      for (let axis = 0; axis < 3; axis++) {
        point[axis] += mesh.positions[particle * 3 + axis] * weight
        normal[axis] += normals[particle * 3 + axis] * weight
      }
    }
    const length = Math.hypot(...normal) || 1
    return { point, normal: [normal[0] / length, normal[1] / length, normal[2] / length], particle: nearest }
  }
}

export type ClothSampler = ReturnType<typeof createClothSampler>
