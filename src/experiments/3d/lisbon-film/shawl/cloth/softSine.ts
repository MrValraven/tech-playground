const TURNS_PER_RADIAN = 1 / (Math.PI * 2)

export function softSine(angle: number) {
  let turn = angle * TURNS_PER_RADIAN
  turn -= Math.floor(turn + 0.5)
  return turn * (8 - 16 * (turn < 0 ? -turn : turn))
}
