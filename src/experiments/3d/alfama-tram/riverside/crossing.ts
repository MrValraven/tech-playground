import { SQUARE } from '../neighbourhood'

const CLEARING_STARTS = 11.4
const HOLD_STARTS = 15
const CYCLE_SECONDS = 20.5

export const crossing = {
  x: (SQUARE.left + SQUARE.right) / 2,
  halfWidth: 1.5,
  isTrafficStopping: false,
  isTrafficHeld: false,
  phase: 6,
}

export function advanceCrossing(frameTime: number, isOccupied: boolean) {
  crossing.phase = (crossing.phase + frameTime) % CYCLE_SECONDS
  crossing.isTrafficStopping = crossing.phase > CLEARING_STARTS
  crossing.isTrafficHeld = crossing.phase > HOLD_STARTS && !isOccupied
}
