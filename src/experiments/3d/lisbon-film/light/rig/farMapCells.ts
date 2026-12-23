import { Box3, Frustum, Matrix4 } from 'three'
import type { PerspectiveCamera } from 'three'
import type { CityBox, LightBox } from './cityOutline'

const CELLS_PER_SIDE = 8
const FRAMES_PER_ROUND = 4
const NEAR_MAP_HOLD = 0.9

class CellSpan {
  firstColumn = 0
  endColumn = 0
  firstRow = 0
  endRow = 0

  empty() {
    this.firstColumn = this.firstRow = CELLS_PER_SIDE
    this.endColumn = this.endRow = 0
  }

  include(column: number, row: number) {
    this.firstColumn = Math.min(this.firstColumn, column)
    this.endColumn = Math.max(this.endColumn, column + 1)
    this.firstRow = Math.min(this.firstRow, row)
    this.endRow = Math.max(this.endRow, row + 1)
  }

  isEmpty() {
    return this.endColumn <= this.firstColumn || this.endRow <= this.firstRow
  }
}

const cell = new Box3()
const lightToScreen = new Matrix4()

export class FarMapCells {
  private lastDrawn = new Float64Array(CELLS_PER_SIDE * CELLS_PER_SIDE).fill(-Infinity)
  private frame = 0
  private lastRound = 0
  private view = new Frustum()
  private seen = new CellSpan()
  private overdue = new CellSpan()

  forget() {
    this.lastDrawn.fill(-Infinity)
    this.lastRound = -Infinity
  }

  private lookAround(city: CityBox, near: LightBox, width: number, height: number) {
    const { seen, overdue, view, lastDrawn, frame } = this
    const middleX = (near.left + near.right) / 2
    const middleY = (near.bottom + near.top) / 2
    const heldX = ((near.right - near.left) / 2) * NEAR_MAP_HOLD
    const heldY = ((near.top - near.bottom) / 2) * NEAR_MAP_HOLD
    seen.empty()
    overdue.empty()
    cell.min.z = city.floor
    cell.max.z = city.ceiling
    for (let row = 0; row < CELLS_PER_SIDE; row++) {
      cell.min.y = city.bottom + row * height
      cell.max.y = cell.min.y + height
      const isRowHeld = cell.min.y > middleY - heldY && cell.max.y < middleY + heldY
      for (let column = 0; column < CELLS_PER_SIDE; column++) {
        cell.min.x = city.left + column * width
        cell.max.x = cell.min.x + width
        const isHeldByNearMap = isRowHeld && cell.min.x > middleX - heldX && cell.max.x < middleX + heldX
        if (isHeldByNearMap || !view.intersectsBox(cell)) continue
        seen.include(column, row)
        if (frame - lastDrawn[row * CELLS_PER_SIDE + column] > FRAMES_PER_ROUND) overdue.include(column, row)
      }
    }
  }

  chooseDue(city: CityBox, near: LightBox, orientation: Matrix4, viewCamera: PerspectiveCamera, due: LightBox) {
    this.frame += 1
    lightToScreen.multiplyMatrices(viewCamera.projectionMatrix, viewCamera.matrixWorldInverse).multiply(orientation)
    this.view.setFromProjectionMatrix(lightToScreen, viewCamera.coordinateSystem, viewCamera.reversedDepth)
    const width = (city.right - city.left) / CELLS_PER_SIDE
    const height = (city.top - city.bottom) / CELLS_PER_SIDE
    this.lookAround(city, near, width, height)
    const isNewRound = this.frame - this.lastRound >= FRAMES_PER_ROUND
    const chosen = isNewRound ? this.seen : this.overdue
    if (isNewRound) this.lastRound = this.frame
    if (chosen.isEmpty()) return false
    for (let row = chosen.firstRow; row < chosen.endRow; row++) {
      for (let column = chosen.firstColumn; column < chosen.endColumn; column++) this.lastDrawn[row * CELLS_PER_SIDE + column] = this.frame
    }
    due.left = city.left + chosen.firstColumn * width
    due.right = city.left + chosen.endColumn * width
    due.bottom = city.bottom + chosen.firstRow * height
    due.top = city.bottom + chosen.endRow * height
    return true
  }
}
