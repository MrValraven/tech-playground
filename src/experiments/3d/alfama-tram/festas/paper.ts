import { BufferAttribute, BufferGeometry, Color, Matrix4, Vector3 } from 'three'
import type { ColorRepresentation } from 'three'
import { merge } from '../geometryKit'

export interface Swing {
  direction: Vector3
  phase: number
}

type ShareValue = (across: number, down: number) => number

interface SheetOptions {
  columns: number
  rows: number
  pointAt: (across: number, down: number, target: Vector3) => Vector3
  colorAt: (column: number, row: number) => ColorRepresentation
  frame?: Matrix4
  swing?: Swing
  reachAt?: ShareValue
  hangAt?: ShareValue
  shine?: number
}

interface FormOptions {
  color: ColorRepresentation
  frame?: Matrix4
  swing?: Swing
  reachAt?: (height: number) => number
  shine?: number
}

const STILL: Swing = { direction: new Vector3(0, 0, 1), phase: 0 }
const nothing = () => 0
const TINY = 0.004

export function createPaperCollector() {
  const positions: number[] = []
  const normals: number[] = []
  const colors: number[] = []
  const swings: number[] = []
  const cloths: number[] = []
  const paint = new Color()
  const facing = new Vector3()

  const addVertex = (spot: Vector3, normal: Vector3, { direction, phase }: Swing, reach: number, hang: number, shine: number) => {
    positions.push(spot.x, spot.y, spot.z)
    normals.push(normal.x, normal.y, normal.z)
    colors.push(paint.r, paint.g, paint.b)
    swings.push(direction.x, direction.z, reach, phase)
    cloths.push(hang, shine)
  }

  return {
    addSheet(options: SheetOptions) {
      const { columns, rows, pointAt, colorAt, frame, swing = STILL, reachAt = nothing, hangAt = nothing, shine = 0 } = options
      const spots: Vector3[] = []
      const facings: Vector3[] = []
      const reaches: number[] = []
      const hangs: number[] = []
      const beside = new Vector3()
      const below = new Vector3()
      const behind = new Vector3()
      for (let row = 0; row <= rows; row++) {
        for (let column = 0; column <= columns; column++) {
          const across = column / columns
          const down = row / rows
          const spot = pointAt(across, down, new Vector3())
          pointAt(Math.min(1, across + TINY), down, beside).sub(pointAt(Math.max(0, across - TINY), down, behind))
          pointAt(across, Math.min(1, down + TINY), below).sub(pointAt(across, Math.max(0, down - TINY), behind))
          const normal = new Vector3().crossVectors(below, beside)
          if (normal.lengthSq() < 1e-14) normal.set(0, 1, 0)
          normal.normalize()
          if (frame) {
            spot.applyMatrix4(frame)
            normal.transformDirection(frame)
          }
          spots.push(spot)
          facings.push(normal)
          reaches.push(reachAt(across, down))
          hangs.push(hangAt(across, down))
        }
      }
      const emit = (column: number, row: number) => {
        const index = row * (columns + 1) + column
        addVertex(spots[index], facings[index], swing, reaches[index], hangs[index], shine)
      }
      for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
          paint.set(colorAt(column, row))
          emit(column, row)
          emit(column, row + 1)
          emit(column + 1, row)
          emit(column + 1, row)
          emit(column, row + 1)
          emit(column + 1, row + 1)
        }
      }
    },
    addForm(source: BufferGeometry, { color, frame, swing = STILL, reachAt = nothing, shine = 0 }: FormOptions) {
      const { position, normal } = merge([source]).attributes
      const spot = new Vector3()
      paint.set(color)
      for (let vertex = 0; vertex < position.count; vertex++) {
        spot.fromBufferAttribute(position, vertex)
        facing.fromBufferAttribute(normal, vertex)
        const reach = reachAt(spot.y)
        if (frame) {
          spot.applyMatrix4(frame)
          facing.transformDirection(frame)
        }
        addVertex(spot, facing, swing, reach, 0, shine)
      }
    },
    build() {
      const geometry = new BufferGeometry()
      const attach = (name: string, values: number[], size: number) =>
        geometry.setAttribute(name, new BufferAttribute(new Float32Array(values), size))
      attach('position', positions, 3)
      attach('normal', normals, 3)
      attach('color', colors, 3)
      attach('swing', swings, 4)
      attach('cloth', cloths, 2)
      return geometry
    },
  }
}

export type PaperCollector = ReturnType<typeof createPaperCollector>
