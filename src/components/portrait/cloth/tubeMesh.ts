import type { Point } from '../sculpt/fieldMath'
import type { ClothMesh } from './clothMesh'

export interface TubePlan {
  columns: number
  rows: number
  place: (column: number, row: number) => Point
  rest?: (column: number, row: number) => Point
  pattern: (column: number, row: number) => readonly [across: number, along: number]
}

export function createTube({ columns, rows, place, rest = place, pattern }: TubePlan): ClothMesh {
  const particleCount = columns * (rows + 1)
  const sheetWidth = columns + 1
  const sheetCount = sheetWidth * (rows + 1)
  const mesh: ClothMesh = {
    positions: new Float32Array(particleCount * 3),
    quads: new Int32Array(columns * rows * 4),
    sheetQuads: new Int32Array(columns * rows * 4),
    sheetParticles: new Int32Array(sheetCount),
    sheetPatterns: new Float32Array(sheetCount * 2),
    sheetRests: new Float32Array(sheetCount * 3),
    quadPanels: new Uint8Array(columns * rows),
  }
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      const sheetPoint = row * sheetWidth + column
      const particle = row * columns + (column % columns)
      mesh.sheetParticles[sheetPoint] = particle
      mesh.sheetPatterns.set(pattern(column, row), sheetPoint * 2)
      mesh.sheetRests.set(rest(column, row), sheetPoint * 3)
      if (column < columns) mesh.positions.set(place(column, row), particle * 3)
    }
  }
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const corners = [
        [column, row],
        [column, row + 1],
        [column + 1, row + 1],
        [column + 1, row],
      ]
      corners.forEach(([cornerColumn, cornerRow], corner) => {
        const slot = (row * columns + column) * 4 + corner
        mesh.sheetQuads[slot] = cornerRow * sheetWidth + cornerColumn
        mesh.quads[slot] = cornerRow * columns + (cornerColumn % columns)
      })
    }
  }
  return mesh
}

export function forEachSheetPoint(mesh: ClothMesh, visit: (particle: number, across: number, along: number) => void) {
  for (let sheetPoint = 0; sheetPoint < mesh.sheetParticles.length; sheetPoint++) {
    visit(mesh.sheetParticles[sheetPoint], mesh.sheetPatterns[sheetPoint * 2], mesh.sheetPatterns[sheetPoint * 2 + 1])
  }
}
