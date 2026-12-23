import { Color, Vector3 } from 'three'

const COLUMNS = 14
const ROWS = 8
const LENGTH = 2.5
const DROP = 1.65
const GREEN = new Color('#1f6b3a')
const RED = new Color('#c8252c')
const GOLD = new Color('#f2c230')
const EMBLEM = { x: LENGTH * 0.4, y: DROP / 2, radius: 0.36 }

export interface ClothBuffers {
  positions: number[]
  facings: number[]
  colors: number[]
  sways: number[]
}

export function weaveFlag({ positions, facings, colors, sways }: ClothBuffers, corner: Vector3) {
  const vertexAt = (column: number, row: number, tint: Color) => {
    const along = (column / COLUMNS) * LENGTH
    const down = (row / ROWS) * DROP
    positions.push(corner.x + along, corner.y - down - along * 0.05, corner.z)
    facings.push(0, 0, 1)
    sways.push(along * 0.34, 0.8)
    colors.push(tint.r, tint.g, tint.b)
  }
  for (let row = 0; row < ROWS; row++) {
    for (let column = 0; column < COLUMNS; column++) {
      const middleX = ((column + 0.5) / COLUMNS) * LENGTH
      const middleY = ((row + 0.5) / ROWS) * DROP
      const isEmblem = Math.hypot(middleX - EMBLEM.x, middleY - EMBLEM.y) < EMBLEM.radius
      const tint = isEmblem ? GOLD : middleX < EMBLEM.x ? GREEN : RED
      vertexAt(column, row, tint)
      vertexAt(column, row + 1, tint)
      vertexAt(column + 1, row, tint)
      vertexAt(column + 1, row, tint)
      vertexAt(column, row + 1, tint)
      vertexAt(column + 1, row + 1, tint)
    }
  }
}
