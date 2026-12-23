export const SIDE = 33
export const CLOTH_SIZE = 1.35
export const CELL = CLOTH_SIZE / (SIDE - 1)
export const NODE_COUNT = SIDE * SIDE

export interface Weave {
  count: number
  columns: Int32Array
  rows: Int32Array
  slots: Int32Array
  threads: Int32Array
  threadLengths: Float64Array
  slants: Int32Array
  slantLengths: Float64Array
  bends: Int32Array
  bendLengths: Float64Array
  neighbours: Int32Array
}

type IsWoven = (column: number, row: number) => boolean

const isOnGrid = (column: number, row: number) => column >= 0 && row >= 0 && column < SIDE && row < SIDE

export function weaveCloth(isWoven: IsWoven = () => true): Weave {
  const slots = new Int32Array(NODE_COUNT).fill(-1)
  const columns: number[] = []
  const rows: number[] = []
  for (let row = 0; row < SIDE; row++) {
    for (let column = 0; column < SIDE; column++) {
      if (!isWoven(column, row)) continue
      slots[row * SIDE + column] = columns.length
      columns.push(column)
      rows.push(row)
    }
  }
  const slotAt = (column: number, row: number) => (isOnGrid(column, row) ? slots[row * SIDE + column] : -1)
  const join = (steps: readonly (readonly [number, number])[]) => {
    const pairs: number[] = []
    const lengths: number[] = []
    for (const [stepAcross, stepDown] of steps) {
      const isAlongRow = stepDown === 0
      for (const turn of isAlongRow ? [0, 1] : [0]) {
        columns.forEach((column, slot) => {
          const other = slotAt(column + stepAcross, rows[slot] + stepDown)
          if (other < 0 || (isAlongRow && Math.floor(column / stepAcross) % 2 !== turn)) return
          pairs.push(slot * 3, other * 3)
          lengths.push(Math.hypot(stepAcross, stepDown) * CELL)
        })
      }
    }
    return { pairs: new Int32Array(pairs), lengths: new Float64Array(lengths) }
  }
  const threads = join([
    [0, 1],
    [1, 0],
  ])
  const slants = join([
    [1, 1],
    [-1, 1],
  ])
  const bends = join([
    [0, 2],
    [2, 0],
  ])
  const neighbours = new Int32Array(columns.length * 4)
  columns.forEach((column, slot) => {
    const row = rows[slot]
    const around = [slotAt(column - 1, row), slotAt(column + 1, row), slotAt(column, row - 1), slotAt(column, row + 1)]
    around.forEach((other, index) => {
      neighbours[slot * 4 + index] = (other < 0 ? slot : other) * 3
    })
  })
  return {
    count: columns.length,
    columns: new Int32Array(columns),
    rows: new Int32Array(rows),
    slots,
    threads: threads.pairs,
    threadLengths: threads.lengths,
    slants: slants.pairs,
    slantLengths: slants.lengths,
    bends: bends.pairs,
    bendLengths: bends.lengths,
    neighbours,
  }
}
