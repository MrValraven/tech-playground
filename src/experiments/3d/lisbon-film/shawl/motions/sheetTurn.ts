import { Vector3 } from 'three'
import type { ClothSimulation } from '../cloth/clothSimulation'
import { SIDE } from '../cloth/weave'
import type { FlightFrame } from './flightShape'

export interface SheetTurn {
  acrossByColumn: number
  acrossByRow: number
  backByColumn: number
  backByRow: number
}

export const createSheetTurn = (): SheetTurn => ({ acrossByColumn: 1, acrossByRow: 0, backByColumn: 0, backByRow: 1 })

const columnAxis = new Vector3()
const rowAxis = new Vector3()
const LAST = SIDE - 1

function measureAxes({ places }: ClothSimulation) {
  columnAxis.set(0, 0, 0)
  rowAxis.set(0, 0, 0)
  for (let step = 0; step < SIDE; step++) {
    for (let axis = 0; axis < 3; axis++) {
      const across = places[(step * SIDE + LAST) * 3 + axis] - places[step * SIDE * 3 + axis]
      const down = places[(LAST * SIDE + step) * 3 + axis] - places[step * 3 + axis]
      columnAxis.setComponent(axis, columnAxis.getComponent(axis) + across)
      rowAxis.setComponent(axis, rowAxis.getComponent(axis) + down)
    }
  }
}

const signOf = (value: number) => (value < 0 ? -1 : 1)

export function turnLikeCloth(cloth: ClothSimulation, { across, trailing }: FlightFrame, turn: SheetTurn) {
  measureAxes(cloth)
  const columnAcross = columnAxis.dot(across)
  const rowBack = rowAxis.dot(trailing)
  const rowAcross = rowAxis.dot(across)
  const columnBack = columnAxis.dot(trailing)
  const isUpright = Math.abs(columnAcross) + Math.abs(rowBack) >= Math.abs(rowAcross) + Math.abs(columnBack)
  turn.acrossByColumn = isUpright ? signOf(columnAcross) : 0
  turn.backByRow = isUpright ? signOf(rowBack) : 0
  turn.acrossByRow = isUpright ? 0 : signOf(rowAcross)
  turn.backByColumn = isUpright ? 0 : signOf(columnBack)
}
