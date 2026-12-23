export const POCKET = { width: 0.62, height: 0.74, panel: 3 } as const
export interface PocketPlace {
  across: number
  along: number
  puff: number
}

export const POCKET_PLACES: readonly PocketPlace[] = [
  { across: 0.86, along: 1.5, puff: 0.07 },
  { across: 0.92, along: 3.15, puff: 0.05 },
  { across: -1.54, along: 3.15, puff: 0.05 },
]
