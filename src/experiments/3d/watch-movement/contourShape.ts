import { Path, Shape, ShapeUtils, Vector2 } from 'three'

export type DistanceField = (x: number, y: number) => number

interface ContourOptions {
  halfExtent: number
  cellSize: number
}

export function capsuleField(from: Vector2, to: Vector2, fromRadius: number, toRadius: number): DistanceField {
  const axis = to.clone().sub(from)
  const axisLengthSquared = axis.lengthSq()
  return (x, y) => {
    const projection = ((x - from.x) * axis.x + (y - from.y) * axis.y) / axisLengthSquared
    const progress = Math.min(1, Math.max(0, projection))
    const nearestX = from.x + axis.x * progress
    const nearestY = from.y + axis.y * progress
    const waist = 1 - 0.38 * Math.sin(progress * Math.PI)
    const radius = (fromRadius + (toRadius - fromRadius) * progress) * waist
    return Math.hypot(x - nearestX, y - nearestY) - radius
  }
}

export function circleField(center: Vector2, radius: number): DistanceField {
  return (x, y) => Math.hypot(x - center.x, y - center.y) - radius
}

export function blendFields(fields: DistanceField[], softness: number): DistanceField {
  return (x, y) =>
    fields
      .map(field => field(x, y))
      .reduce((nearest, distance) => {
        const blend = Math.max(softness - Math.abs(nearest - distance), 0) / softness
        return Math.min(nearest, distance) - blend * blend * softness * 0.25
      })
}

export function cutField(body: DistanceField, cutter: DistanceField): DistanceField {
  return (x, y) => Math.max(body(x, y), -cutter(x, y))
}

function traceLoops(field: DistanceField, { halfExtent, cellSize }: ContourOptions): Vector2[][] {
  const cellCount = Math.ceil((halfExtent * 2) / cellSize)
  const coordinateAt = (index: number) => -halfExtent + index * cellSize
  const samples = Array.from({ length: cellCount + 1 }, (_, row) =>
    Array.from({ length: cellCount + 1 }, (_, column) => field(coordinateAt(column), coordinateAt(row)))
  )
  const crossings = new Map<string, Vector2>()
  const nextCrossing = new Map<string, string>()

  const crossingBetween = (columnA: number, rowA: number, columnB: number, rowB: number) => {
    const isOrdered = rowA < rowB || (rowA === rowB && columnA < columnB)
    const key = isOrdered ? `${columnA},${rowA},${columnB},${rowB}` : `${columnB},${rowB},${columnA},${rowA}`
    if (!crossings.has(key)) {
      const distanceA = samples[rowA][columnA]
      const distanceB = samples[rowB][columnB]
      const progress = distanceA / (distanceA - distanceB)
      crossings.set(
        key,
        new Vector2(
          coordinateAt(columnA) + (columnB - columnA) * cellSize * progress,
          coordinateAt(rowA) + (rowB - rowA) * cellSize * progress
        )
      )
    }
    return key
  }

  for (let row = 0; row < cellCount; row++) {
    for (let column = 0; column < cellCount; column++) {
      const corners = [
        [column, row],
        [column + 1, row],
        [column + 1, row + 1],
        [column, row + 1],
      ] as const
      const isInside = corners.map(([cornerColumn, cornerRow]) => samples[cornerRow][cornerColumn] < 0)
      const exits: string[] = []
      const entries: string[] = []
      corners.forEach((corner, index) => {
        const following = corners[(index + 1) % 4]
        if (isInside[index] === isInside[(index + 1) % 4]) return
        const key = crossingBetween(corner[0], corner[1], following[0], following[1])
        if (isInside[index]) exits.push(key)
        else entries.push(key)
      })
      exits.forEach((exit, index) => nextCrossing.set(exit, entries[index]))
    }
  }

  const loops: Vector2[][] = []
  while (nextCrossing.size > 0) {
    const [firstKey] = nextCrossing.keys()
    const loop: Vector2[] = []
    let currentKey: string | undefined = firstKey
    while (currentKey !== undefined && nextCrossing.has(currentKey)) {
      const followingKey: string | undefined = nextCrossing.get(currentKey)
      const point = crossings.get(currentKey)
      if (point && (loop.length === 0 || point.distanceTo(loop[loop.length - 1]) > cellSize * 0.2)) loop.push(point)
      nextCrossing.delete(currentKey)
      currentKey = followingKey
    }
    if (loop.length > 8) loops.push(loop)
  }
  return loops
}

export function shapesFromField(field: DistanceField, options: ContourOptions): Shape[] {
  const loops = traceLoops(field, options)
  const largestArea = Math.max(...loops.map(loop => Math.abs(ShapeUtils.area(loop))))
  const outerSign = Math.sign(
    ShapeUtils.area(loops.find(loop => Math.abs(ShapeUtils.area(loop)) === largestArea) ?? loops[0])
  )
  const outerShapes = loops.filter(loop => Math.sign(ShapeUtils.area(loop)) === outerSign).map(loop => new Shape(loop))
  const holes = loops.filter(loop => Math.sign(ShapeUtils.area(loop)) !== outerSign).map(loop => new Path(loop))
  outerShapes[0].holes.push(...holes)
  return outerShapes
}
