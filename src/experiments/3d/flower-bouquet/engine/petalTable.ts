import { DataTexture, FloatType, Matrix4, NearestFilter, RGBAFormat } from 'three'
import type { PetalPose, PetalSpec } from './petalSpec'

export const TEXELS_PER_PETAL = 20
export const PETALS_PER_ROW = 64

const UPRIGHT = new Matrix4()

function matrixRows({ elements }: Matrix4) {
  return [0, 1, 2].flatMap((row) => [0, 1, 2, 3].map((column) => elements[column * 4 + row]))
}

function poseNumbers(pose: PetalPose) {
  return [
    pose.lean, pose.bend, pose.tipCurl, pose.cup,
    pose.edgeRoll, pose.radius, pose.height, pose.scale,
    pose.wrap, pose.swirl, pose.twist, pose.ruffle,
  ]
}

function petalNumbers(petal: PetalSpec, bloomIndex: number) {
  const { form, skin } = petal
  return [
    petal.azimuth, petal.opensAt, petal.opensFor, bloomIndex,
    ...poseNumbers(petal.bud),
    ...poseNumbers(petal.open),
    form.length, form.halfWidth, form.claw, form.widest,
    form.tipRound, form.notch, form.taper, form.point,
    form.ruffleDepth, form.ruffleCount, form.unevenness, form.crease,
    ...skin.base, skin.baseReach,
    ...skin.body, skin.translucency,
    ...skin.edge, skin.edgeWidth,
    ...skin.back, skin.gloss,
    skin.veinStrength, skin.veinCount, skin.leafVeins, skin.sheen,
    form.skew, petal.seed, 0, 0,
    ...matrixRows(petal.stand ?? UPRIGHT),
  ]
}

export interface AttachedPetal {
  petal: PetalSpec
  bloomIndex: number
}

export function createPetalTable(petals: AttachedPetal[]) {
  const rows = Math.max(1, Math.ceil(petals.length / PETALS_PER_ROW))
  const width = TEXELS_PER_PETAL * PETALS_PER_ROW
  const numbers = new Float32Array(width * rows * 4)
  petals.forEach(({ petal, bloomIndex }, index) => {
    numbers.set(petalNumbers(petal, bloomIndex), index * TEXELS_PER_PETAL * 4)
  })
  const table = new DataTexture(numbers, width, rows, RGBAFormat, FloatType)
  table.minFilter = NearestFilter
  table.magFilter = NearestFilter
  table.needsUpdate = true
  return table
}
