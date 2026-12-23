import { createBrowGrower, createLashGrower } from './browsAndLashes'
import type { BrowGrowth, LashGrowth } from './browsAndLashes'
import { createEar } from './earShape'
import type { EarPlacement } from './earShape'
import { createFace } from './faceShape'
import type { FaceShape } from './faceShape'
import { smoothUnion } from './fieldMath'
import type { DistanceField, Point } from './fieldMath'
import type { HairMesh } from './fineHairs'
import { sculptHead } from './headSculpt'
import type { HeadSculptOptions } from './headSculpt'
import type { SurfaceMesh } from './surfaceMesh'

export interface FaceFeatures extends FaceShape {
  ear: EarPlacement
  brows: BrowGrowth
  lashes: LashGrowth
}

export interface SculptedHead {
  skin: SurfaceMesh
  brows: HairMesh
  lashes: HairMesh
}

const MIDLINE_ROUNDING = 0.022

export function createFigure(features: FaceFeatures, neckAndTorsoField: DistanceField) {
  const { faceField, lids, lips } = createFace(features)
  const { toEarSpace, fromEarSpace, isNearEar, earField } = createEar(features.ear)

  function skinField(x: number, y: number, z: number) {
    const side = Math.sqrt(x * x + MIDLINE_ROUNDING * MIDLINE_ROUNDING)
    if (y < -2.3) return neckAndTorsoField(side, y, z)
    const face = faceField(side, y, z)
    const skin = y > 0.3 ? face : smoothUnion(face, neckAndTorsoField(side, y, z), 0.1)
    return isNearEar(side, y, z) ? smoothUnion(skin, earField(side, y, z), 0.03) : skin
  }

  function projectToSkin(x: number, y: number, startZ: number): Point {
    let z = startZ
    for (let step = 0; step < 40; step++) {
      const distance = skinField(x, y, z)
      if (Math.abs(distance) < 0.0004) break
      z -= distance * 0.85
    }
    return [x, y, z]
  }

  function skinNormal(x: number, y: number, z: number): Point {
    const step = 0.004
    const slopeX = skinField(x + step, y, z) - skinField(x - step, y, z)
    const slopeY = skinField(x, y + step, z) - skinField(x, y - step, z)
    const slopeZ = skinField(x, y, z + step) - skinField(x, y, z - step)
    const length = Math.hypot(slopeX, slopeY, slopeZ) || 1
    return [slopeX / length, slopeY / length, slopeZ / length]
  }

  function pointOnEar(back: number, up: number) {
    let outward = 0.2
    for (let step = 0; step < 60; step++) {
      const distance = skinField(...fromEarSpace(back, up, outward))
      if (distance < 0.0006) break
      outward -= distance * 0.8
    }
    const point = fromEarSpace(back, up, outward)
    return { point, normal: skinNormal(...point) }
  }

  return {
    skinField,
    faceField,
    earField,
    projectToSkin,
    skinNormal,
    toEarSpace,
    fromEarSpace,
    pointOnEar,
    lids,
    lips,
    sculptHead: (options: HeadSculptOptions) => sculptHead(skinField, features.eye, options),
    growBrows: createBrowGrower(features.brows, { projectToSkin, skinNormal }),
    growLashes: createLashGrower(features.eye, lids, features.lashes),
  }
}

export type Figure = ReturnType<typeof createFigure>
