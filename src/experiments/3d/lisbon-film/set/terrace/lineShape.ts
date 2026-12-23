import { Vector3 } from 'three'

export const FLOOR = 5.98
export const PIER_TOP = 7.34
export const RAIL_Z = 6.9
export const LINE_Z = 6.3
export const LINE_ENDS = { west: 9.2, east: 12.3 }

const TIED_HEIGHT = 7.915
const SAG = 0.062
const SPAN = LINE_ENDS.east - LINE_ENDS.west

export const restingHeight = (x: number) => {
  const share = (x - LINE_ENDS.west) / SPAN
  return TIED_HEIGHT - 4 * SAG * share * (1 - share)
}

export const bowShare = (x: number) => Math.sin(((x - LINE_ENDS.west) / SPAN) * Math.PI)

export const linePoint = (x: number, target = new Vector3()) => target.set(x, restingHeight(x), LINE_Z)

export const createLineMotion = () => ({ lift: 0, swing: 0 })
export type LineMotion = ReturnType<typeof createLineMotion>

export function moveLine(motion: LineMotion, seconds: number, breeze: number) {
  const gust = 0.6 + 0.4 * Math.sin(seconds * 0.83 + 0.6)
  motion.lift = breeze * gust * (0.006 * Math.sin(seconds * 2.7) + 0.0025 * Math.sin(seconds * 6.1 + 1.3))
  motion.swing = breeze * gust * (0.014 * Math.sin(seconds * 1.7 + 0.4) + 0.004 * Math.sin(seconds * 4.3))
}

export function movedPoint(x: number, motion: LineMotion, target: Vector3) {
  const share = bowShare(x)
  linePoint(x, target)
  target.y += motion.lift * share
  target.z += motion.swing * share
  return target
}
