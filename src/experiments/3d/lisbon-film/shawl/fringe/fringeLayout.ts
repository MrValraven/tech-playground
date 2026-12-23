import { SIDE } from '../cloth/weave'

export const FRINGE_LENGTH = 0.14
export const LINKS = 3
export const CHAINS = SIDE * 4
export const LINK_LENGTH = FRINGE_LENGTH / LINKS

const LAST = SIDE - 1

export const hemNodes: readonly (readonly [number, number])[] = Array.from({ length: CHAINS }, (_, chain) => {
  const side = Math.floor(chain / SIDE)
  const along = chain % SIDE
  if (side === 0) return [along, 0] as const
  if (side === 1) return [LAST, along] as const
  if (side === 2) return [LAST - along, LAST] as const
  return [0, LAST - along] as const
})

export const hemRoots = new Int32Array(hemNodes.map(([column, row]) => (row * SIDE + column) * 3))

export const innerRoots = new Int32Array(
  hemNodes.map(([column, row]) => (Math.min(LAST - 1, Math.max(1, row)) * SIDE + Math.min(LAST - 1, Math.max(1, column))) * 3)
)
