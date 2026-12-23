export interface HeadShape {
  centreHeight: number
  frontSharpness: number
  reachFromThroatToCrown: readonly (readonly number[])[]
}

function reflected(index: number, count: number) {
  if (index < 0) return -index
  return index > count - 1 ? 2 * (count - 1) - index : index
}

function reachAcrossPole(row: readonly number[], turn: number, sharpness: number) {
  const turns = row.length
  const halfTurn = Math.atan(Math.tan((reflected(turn, turns) / (turns - 1)) * (Math.PI / 2)) / sharpness)
  const place = (Math.atan2(sharpness * Math.cos(halfTurn), Math.sin(halfTurn)) / (Math.PI / 2)) * (turns - 1)
  const start = Math.min(Math.floor(place), turns - 2)
  return row[start] + (row[start + 1] - row[start]) * (place - start)
}

function padReach({ reachFromThroatToCrown, frontSharpness }: HeadShape) {
  const levels = reachFromThroatToCrown.length
  const turns = reachFromThroatToCrown[0].length
  const padded = new Float64Array((turns + 2) * (levels + 2))
  for (let level = -1; level <= levels; level++) {
    const row = reachFromThroatToCrown[reflected(level, levels)]
    const isPastPole = level < 0 || level === levels
    for (let turn = -1; turn <= turns; turn++) {
      padded[(level + 1) * (turns + 2) + turn + 1] = isPastPole ? reachAcrossPole(row, turn, frontSharpness) : row[reflected(turn, turns)]
    }
  }
  return padded
}

export function createHeadForm(shape: HeadShape) {
  const { centreHeight, frontSharpness } = shape
  const levels = shape.reachFromThroatToCrown.length
  const turns = shape.reachFromThroatToCrown[0].length
  const paddedTurns = turns + 2
  const paddedReach = padReach(shape)

  return function headForm(side: number, y: number, z: number) {
    const rise = y - centreHeight
    const outward = Math.max(Math.sqrt(side * side + z * z), 0.02)
    const distance = Math.sqrt(outward * outward + rise * rise)
    const facing = Math.min(Math.max(z / outward, -1), 1)
    const turnPlace = (Math.atan2(frontSharpness * side, outward + z) / (Math.PI / 2)) * (turns - 1)
    const levelPlace = (Math.atan2(rise, outward) / Math.PI + 0.5) * (levels - 1)
    const turn = Math.min(Math.max(Math.floor(turnPlace), 0), turns - 2)
    const level = Math.min(Math.max(Math.floor(levelPlace), 0), levels - 2)
    const s = turnPlace - turn
    const t = levelPlace - level

    const acrossFirst = ((1 - s) * (1 - s) * (1 - s)) / 6
    const acrossSecond = (3 * s * s * s - 6 * s * s + 4) / 6
    const acrossFourth = (s * s * s) / 6
    const acrossThird = 1 - acrossFirst - acrossSecond - acrossFourth
    const slopeFirst = -((1 - s) * (1 - s)) / 2
    const slopeSecond = (3 * s * s - 4 * s) / 2
    const slopeFourth = (s * s) / 2
    const slopeThird = -slopeFirst - slopeSecond - slopeFourth

    const start = level * paddedTurns + turn
    let reach = 0
    let reachPerTurn = 0
    let reachPerLevel = 0
    for (let row = 0; row < 4; row++) {
      const weight =
        row === 0 ? ((1 - t) * (1 - t) * (1 - t)) / 6
        : row === 1 ? (3 * t * t * t - 6 * t * t + 4) / 6
        : row === 2 ? (-3 * t * t * t + 3 * t * t + 3 * t + 1) / 6
        : (t * t * t) / 6
      const slope =
        row === 0 ? -((1 - t) * (1 - t)) / 2
        : row === 1 ? (3 * t * t - 4 * t) / 2
        : row === 2 ? (-3 * t * t + 2 * t + 1) / 2
        : (t * t) / 2
      const place = start + row * paddedTurns
      const first = paddedReach[place]
      const second = paddedReach[place + 1]
      const third = paddedReach[place + 2]
      const fourth = paddedReach[place + 3]
      const along = first * acrossFirst + second * acrossSecond + third * acrossThird + fourth * acrossFourth
      reach += weight * along
      reachPerLevel += slope * along
      reachPerTurn += weight * (first * slopeFirst + second * slopeSecond + third * slopeThird + fourth * slopeFourth)
    }

    const turnRate =
      ((frontSharpness / 2 / ((1 + facing) / 2 + (frontSharpness * frontSharpness * (1 - facing)) / 2)) / (Math.PI / 2)) * (turns - 1)
    const slopeAcross = (reachPerTurn * turnRate) / Math.max(outward, 0.12)
    const slopeUpward = (reachPerLevel * (levels - 1)) / Math.PI / distance
    return (distance - reach) / Math.sqrt(1 + slopeAcross * slopeAcross + slopeUpward * slopeUpward)
  }
}
