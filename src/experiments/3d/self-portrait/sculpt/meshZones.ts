import type { HeadZones } from '../../../../components/portrait/sculpt/headSculpt'

export const HEAD_MESH_ZONES: HeadZones = {
  side: [
    { from: 0, to: 0.1, cell: 0.0095 },
    { from: 0.1, to: 0.56, cell: 0.0068 },
    { from: 0.56, to: 1.12, cell: 0.012 },
    { from: 1.12, to: 2.6, cell: 0.06 },
  ],
  height: [
    { from: -4.8, to: -2.5, cell: 0.07 },
    { from: -2.5, to: -1.32, cell: 0.032 },
    { from: -1.32, to: -0.95, cell: 0.014 },
    { from: -0.95, to: -0.8, cell: 0.0062 },
    { from: -0.8, to: -0.7, cell: 0.0038 },
    { from: -0.7, to: -0.6, cell: 0.0062 },
    { from: -0.6, to: -0.4, cell: 0.007 },
    { from: -0.4, to: -0.15, cell: 0.011 },
    { from: -0.15, to: 0.17, cell: 0.0058 },
    { from: 0.17, to: 0.5, cell: 0.014 },
    { from: 0.5, to: 1.42, cell: 0.04 },
  ],
  depth: [
    { from: -1.4, to: -0.62, cell: 0.045 },
    { from: -0.62, to: 0.06, cell: 0.012 },
    { from: 0.06, to: 0.52, cell: 0.026 },
    { from: 0.52, to: 1.17, cell: 0.0095 },
  ],
}
