import type { Point } from '../../../../components/portrait/sculpt/fieldMath'

export const STRANDS_PER_WISP = 4

export const WISP_PATHS: readonly (readonly Point[])[] = [
  [
    [0.585, 0.44, 0.52],
    [0.655, 0.36, 0.54],
    [0.735, 0.12, 0.5],
    [0.755, -0.18, 0.44],
    [0.685, -0.48, 0.46],
    [0.625, -0.76, 0.53],
    [0.66, -0.98, 0.55],
  ],
  [
    [0.62, 0.3, 0.41],
    [0.685, 0.22, 0.4],
    [0.75, 0.0, 0.34],
    [0.755, -0.24, 0.29],
    [0.7, -0.44, 0.33],
    [0.7, -0.62, 0.38],
  ],
]
