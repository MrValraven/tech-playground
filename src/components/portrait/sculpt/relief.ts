export interface ReliefMap {
  heights: readonly (readonly number[])[]
  columnSpan: number
  rowSpan: number
  lowest: number
}

function splineWeight(node: number, share: number) {
  if (node === 0) return ((1 - share) * (1 - share) * (1 - share)) / 6
  if (node === 1) return (3 * share * share * share - 6 * share * share + 4) / 6
  if (node === 2) return (-3 * share * share * share + 3 * share * share + 3 * share + 1) / 6
  return (share * share * share) / 6
}

export function createRelief({ heights, columnSpan, rowSpan, lowest }: ReliefMap) {
  const rows = heights.length
  const columns = heights[0].length
  return (side: number, rise: number) => {
    const columnPlace = side / columnSpan
    const rowPlace = (rise - lowest) / rowSpan
    if (columnPlace >= columns - 1 || rowPlace <= 0 || rowPlace >= rows - 1) return 0
    const column = Math.floor(columnPlace)
    const row = Math.floor(rowPlace)
    let relief = 0
    for (let rowNode = 0; rowNode < 4; rowNode++) {
      const line = heights[row + rowNode - 1]
      if (!line) continue
      const rowWeight = splineWeight(rowNode, rowPlace - row)
      for (let columnNode = 0; columnNode < 4; columnNode++) {
        const height = line[Math.abs(column + columnNode - 1)]
        if (height) relief += height * rowWeight * splineWeight(columnNode, columnPlace - column)
      }
    }
    return relief
  }
}
