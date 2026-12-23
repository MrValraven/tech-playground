import { createCurve, mix, smoothstep } from '../../../../components/portrait/sculpt/fieldMath'

type Level = readonly [height: number, outward: number, depth: number]

interface Rail {
  outwardAt: (height: number) => number
  depthAt: (height: number) => number
}

function createRail(levels: readonly Level[]): Rail {
  return {
    outwardAt: createCurve(levels.map(([height, outward]) => [height, outward] as const)),
    depthAt: createCurve(levels.map(([height, , depth]) => [height, depth] as const)),
  }
}

const NAPE = createRail([
  [-4.6, -0.1, -1.1],
  [-3.4, -0.12, -1.14],
  [-2.7, -0.12, -1.16],
  [-2.1, -0.12, -1.13],
  [-1.6, -0.12, -1.06],
  [-1.1, -0.12, -1.03],
  [-0.7, -0.1, -1.06],
  [-0.2, -0.06, -1.12],
  [0.2, -0.02, -1.1],
  [0.6, 0.02, -0.98],
])

const LOOSE_FRONT_EDGE = createRail([
  [-4.6, 0.56, 0.98],
  [-3.4, 0.5, 1],
  [-2.7, 0.58, 0.84],
  [-2.1, 0.74, 0.62],
  [-1.6, 0.64, 0.64],
  [-1.1, 0.48, 0.63],
  [-0.7, 0.47, 0.5],
  [-0.4, 0.55, 0.4],
  [-0.1, 0.67, 0.31],
  [0.2, 0.72, 0.27],
  [0.6, 0.64, 0.34],
])

const LOOSE_FRONT_OUTER = createRail([
  [-4.6, 1, 0.85],
  [-3.4, 1.06, 0.8],
  [-2.7, 1.2, 0.55],
  [-2.1, 1.28, 0.08],
  [-1.6, 1.16, -0.32],
  [-1.1, 1.08, -0.28],
  [-0.7, 1.14, -0.22],
  [-0.2, 1.16, -0.18],
  [0.2, 1.02, -0.14],
  [0.6, 0.8, -0.05],
])

const LOOSE_BACK_OUTER = createRail([
  [-4.6, 0.94, -1],
  [-3.4, 1.04, -1.05],
  [-2.7, 1.12, -1.02],
  [-2.1, 1.16, -0.8],
  [-1.6, 1.12, -0.36],
  [-1.1, 1.07, -0.27],
  [-0.7, 1.12, -0.24],
  [-0.2, 1.13, -0.22],
  [0.2, 1, -0.2],
  [0.6, 0.79, -0.13],
])

const TUCKED_FRONT_EDGE = createRail([
  [-4.6, 0.62, 0.98],
  [-3.4, 0.6, 1],
  [-2.8, 0.68, 0.8],
  [-2.3, 0.84, 0.45],
  [-1.9, 0.88, 0.12],
  [-1.5, 0.82, -0.1],
  [-1, 0.72, -0.21],
  [-0.5, 0.69, -0.27],
  [-0.1, 0.67, -0.34],
  [0.16, 0.67, -0.34],
  [0.3, 0.67, -0.18],
  [0.6, 0.66, 0.06],
])

const TUCKED_FRONT_OUTER = createRail([
  [-4.6, 0.98, 0.85],
  [-3.4, 1.02, 0.85],
  [-2.8, 1.12, 0.62],
  [-2.3, 1.22, 0.34],
  [-1.9, 1.2, 0],
  [-1.5, 1.1, -0.26],
  [-1, 1.04, -0.36],
  [-0.5, 1, -0.43],
  [-0.1, 0.96, -0.48],
  [0.16, 0.92, -0.48],
  [0.3, 0.86, -0.36],
  [0.6, 0.74, -0.05],
])

const TUCKED_BACK_OUTER = createRail([
  [-4.6, 0.94, -1],
  [-3.4, 1.04, -1.05],
  [-2.7, 1.1, -1.02],
  [-2.1, 1.14, -0.88],
  [-1.5, 1.13, -0.62],
  [-1, 1.12, -0.5],
  [-0.5, 1.1, -0.5],
  [-0.1, 1.1, -0.5],
  [0.16, 1.08, -0.48],
  [0.3, 1.04, -0.42],
  [0.6, 0.84, -0.25],
])

export const FRAMING_TRESSES = 3
const TRESS_SPAN = 0.075
const TRESS_SETBACK = 0.115
const TRESS_SPREAD = 0.05

export function tressAt(isTucked: boolean, order: number) {
  return isTucked ? FRAMING_TRESSES : Math.min(Math.floor(order / TRESS_SPAN), FRAMING_TRESSES)
}

const LOOSE_FRONT_SHARE = 0.47
const TUCKED_FRONT_SHARE = 0.24

export interface Fall {
  isTucked: boolean
  order: number
  layer: number
  tress: number
}

export interface Place {
  x: number
  z: number
}

export function isFallingForward({ isTucked, order }: Fall) {
  return order < (isTucked ? TUCKED_FRONT_SHARE : LOOSE_FRONT_SHARE)
}

export function railAt(fall: Fall, height: number, target: Place) {
  const { isTucked, order, layer, tress } = fall
  const frontShare = isTucked ? TUCKED_FRONT_SHARE : LOOSE_FRONT_SHARE
  let outward
  let depth
  if (order < frontShare) {
    const share = order / frontShare
    const edge = isTucked ? TUCKED_FRONT_EDGE : LOOSE_FRONT_EDGE
    const outer = isTucked ? TUCKED_FRONT_OUTER : LOOSE_FRONT_OUTER
    outward = mix(edge.outwardAt(height), outer.outwardAt(height), isTucked ? Math.sqrt(share) : Math.pow(share, 1.35))
    depth = mix(edge.depthAt(height), outer.depthAt(height), isTucked ? share : Math.pow(share, 1.2))
    if (tress < FRAMING_TRESSES) {
      const parted = smoothstep(-2.2, -1.4, height)
      outward = mix(outward, edge.outwardAt(height) + tress * TRESS_SPREAD, 0.75 * parted)
      depth = mix(depth, edge.depthAt(height) - tress * TRESS_SETBACK, 0.75 * parted)
    }
  } else {
    const turn = (((order - frontShare) / (1 - frontShare)) * Math.PI) / 2
    const outer = isTucked ? TUCKED_BACK_OUTER : LOOSE_BACK_OUTER
    outward = mix(NAPE.outwardAt(height), outer.outwardAt(height), Math.cos(turn))
    depth = mix(outer.depthAt(height), NAPE.depthAt(height), Math.sin(turn))
  }
  const reach = Math.hypot(outward, depth + 0.1) || 1
  const swell = 1 + ((layer - 0.5) * (isTucked ? 0.1 : 0.15)) / reach
  target.x = outward * swell * (isTucked ? 1 : -1)
  target.z = (depth + 0.1) * swell - 0.1
}
