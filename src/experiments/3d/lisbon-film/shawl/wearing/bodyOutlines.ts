export type Outline = readonly [height: number, side: number, front: number, back: number]

export interface ShellPlan {
  centre: number
  padding: number
  neckReach: number
  outlines: readonly Outline[]
}

export const clothed: ShellPlan = {
  centre: 1.25,
  padding: 0.016,
  neckReach: 0.15,
  outlines: [
    [0.3, 0.274, 0.238, 0.25],
    [0.55, 0.24, 0.204, 0.214],
    [0.75, 0.21, 0.17, 0.18],
    [0.86, 0.194, 0.152, 0.162],
    [0.98, 0.186, 0.146, 0.148],
    [1.06, 0.176, 0.143, 0.134],
    [1.15, 0.172, 0.15, 0.13],
    [1.25, 0.177, 0.156, 0.137],
    [1.335, 0.174, 0.138, 0.14],
    [1.395, 0.155, 0.108, 0.137],
    [1.42, 0.142, 0.092, 0.129],
    [1.445, 0.106, 0.07, 0.112],
  ],
}

export const skirted: ShellPlan = {
  centre: 0.9,
  padding: 0.03,
  neckReach: 0,
  outlines: [
    [0.3, 0.274, 0.238, 0.25],
    [0.55, 0.24, 0.204, 0.214],
    [0.75, 0.21, 0.17, 0.18],
    [0.86, 0.194, 0.152, 0.162],
    [0.98, 0.186, 0.146, 0.148],
    [1.06, 0.176, 0.143, 0.134],
  ],
}

export function outlineAt(outlines: readonly Outline[], height: number, measure: 1 | 2 | 3) {
  const upper = Math.max(
    1,
    outlines.findIndex(([level]) => level >= height)
  )
  const from = outlines[upper - 1]
  const to = outlines[upper]
  return from[measure] + ((to[measure] - from[measure]) * (height - from[0])) / (to[0] - from[0])
}
