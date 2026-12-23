import type { ClothMesh } from '../../../../../components/portrait/cloth/clothMesh'
import type { Point } from '../../../../../components/portrait/sculpt/fieldMath'

export type PatternPlace = readonly [across: number, along: number]

export interface GarmentPlan {
  bodyColumns: number
  sleeveColumns: number
  frontRows: number
  backRows: number
  armholeRow: number
  neckFrontRow: number
  neckBackRow: number
  pattern: (column: number, row: number) => PatternPlace
  place: (column: number, row: number) => Point
  centreAt?: (row: number) => number
  rest?: (column: number, row: number) => Point
}

export interface CutGarment {
  mesh: ClothMesh
  nape: number
  opening: number
}

const PANELS = { body: 0, sleeve: 1 } as const

export function cutGarment(plan: GarmentPlan): CutGarment {
  const { bodyColumns, sleeveColumns, frontRows, backRows, armholeRow, neckFrontRow, neckBackRow } = plan
  const positions: number[] = []
  const sheetParticles: number[] = []
  const sheetPatterns: number[] = []
  const sheetRests: number[] = []
  const quads: number[] = []
  const sheetQuads: number[] = []
  const quadPanels: number[] = []
  const particles = new Map<string, number>()
  const sheetPoints = new Map<string, number>()

  const particleAt = (mirror: number, column: number, row: number) => {
    const isSewn = (column === bodyColumns && Math.abs(row) >= armholeRow) || (column > bodyColumns && Math.abs(row) === armholeRow)
    const isOpenAtCentre = column === 0 && row < neckFrontRow && row > -neckBackRow
    const half = column === 0 && !isOpenAtCentre ? 0 : mirror
    const key = `${half}/${column}/${isSewn ? Math.abs(row) : row}`
    const known = particles.get(key)
    if (known !== undefined) return known
    const [x, y, z] = plan.place(column, isSewn ? Math.abs(row) : row)
    const particle = positions.length / 3
    const lean = (plan.centreAt?.(row) ?? 0) * Math.max(1 - column / bodyColumns, 0)
    positions.push((half === 0 ? 0 : x * mirror) + lean, y, z)
    particles.set(key, particle)
    return particle
  }

  const sheetPointAt = (mirror: number, column: number, row: number) => {
    const particle = particleAt(mirror, column, row)
    const key = `${particle}/${row}`
    const known = sheetPoints.get(key)
    if (known !== undefined) return known
    const sheetPoint = sheetParticles.length
    const [across, along] = plan.pattern(column, row)
    const [restX, restY, restZ] = plan.rest ? plan.rest(column, row) : [across, along, 0]
    sheetParticles.push(particle)
    sheetPatterns.push(across * mirror, along)
    sheetRests.push(restX * mirror, restY, restZ)
    sheetPoints.set(key, sheetPoint)
    return sheetPoint
  }

  for (const mirror of [-1, 1]) {
    for (let column = 0; column < bodyColumns + sleeveColumns; column++) {
      const isSleeve = column >= bodyColumns
      const firstRow = isSleeve ? -armholeRow : -backRows
      const lastRow = isSleeve ? armholeRow : frontRows
      for (let row = firstRow; row < lastRow; row++) {
        const corners = [
          sheetPointAt(mirror, column, row),
          sheetPointAt(mirror, column, row + 1),
          sheetPointAt(mirror, column + 1, row + 1),
          sheetPointAt(mirror, column + 1, row),
        ]
        if (mirror < 0) corners.reverse()
        sheetQuads.push(...corners)
        quads.push(...corners.map(corner => sheetParticles[corner]))
        quadPanels.push(isSleeve ? PANELS.sleeve : PANELS.body)
      }
    }
  }

  return {
    mesh: {
      positions: Float32Array.from(positions),
      quads: Int32Array.from(quads),
      sheetQuads: Int32Array.from(sheetQuads),
      sheetParticles: Int32Array.from(sheetParticles),
      sheetPatterns: Float32Array.from(sheetPatterns),
      sheetRests: Float32Array.from(sheetRests),
      quadPanels: Uint8Array.from(quadPanels),
    },
    nape: particleAt(1, 0, -neckBackRow),
    opening: particleAt(1, 0, neckFrontRow),
  }
}
