import type { EyeShape } from './eyeShape'
import type { DistanceField } from './fieldMath'
import { createAxis, meshSurface, mirrorAxis } from './surfaceMesh'
import type { AxisZone } from './surfaceMesh'

export interface HeadZones {
  side: readonly AxisZone[]
  height: readonly AxisZone[]
  depth: readonly AxisZone[]
}

export const HEAD_ZONES: HeadZones = {
  side: [
    { from: 0, to: 0.1, cell: 0.0095 },
    { from: 0.1, to: 0.56, cell: 0.0068 },
    { from: 0.56, to: 1.04, cell: 0.012 },
    { from: 1.04, to: 1.37, cell: 0.03 },
  ],
  height: [
    { from: -3.2, to: -2.4, cell: 0.04 },
    { from: -2.4, to: -1.25, cell: 0.024 },
    { from: -1.25, to: -0.9, cell: 0.014 },
    { from: -0.9, to: -0.755, cell: 0.0062 },
    { from: -0.755, to: -0.685, cell: 0.0038 },
    { from: -0.685, to: -0.58, cell: 0.0062 },
    { from: -0.58, to: -0.4, cell: 0.007 },
    { from: -0.4, to: -0.15, cell: 0.011 },
    { from: -0.15, to: 0.17, cell: 0.0058 },
    { from: 0.17, to: 0.5, cell: 0.014 },
    { from: 0.5, to: 1.31, cell: 0.03 },
  ],
  depth: [
    { from: -1.16, to: -0.45, cell: 0.03 },
    { from: -0.45, to: 0.1, cell: 0.012 },
    { from: 0.1, to: 0.55, cell: 0.022 },
    { from: 0.55, to: 1.2, cell: 0.0095 },
  ],
}

export interface HeadSculptOptions {
  zones?: Partial<HeadZones>
  isShown: (side: number, y: number, z: number) => boolean
}

export function sculptHead(skinField: DistanceField, eye: EyeShape, { zones, isShown }: HeadSculptOptions) {
  const { side: sideZones, height, depth } = { ...HEAD_ZONES, ...zones }
  const isBehindEye = (side: number, y: number, z: number) =>
    Math.hypot(side - eye.centreX, y - eye.centreY, z - eye.centreZ) < eye.radius + 0.006 && z < eye.centreZ + 0.03
  return meshSurface(
    skinField,
    mirrorAxis(sideZones),
    createAxis(height),
    createAxis(depth),
    (side, y, z) => isShown(side, y, z) && !isBehindEye(side, y, z),
  )
}
