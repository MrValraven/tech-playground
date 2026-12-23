import { DataTexture, FloatType, NearestFilter, RGBAFormat } from 'three'
import type { Triple } from './figureMesh'
import { JOINT_COUNT } from './physique'

const VALUES_PER_JOINT = 12
const VALUES_PER_ROW = JOINT_COUNT * VALUES_PER_JOINT

export type Basis = Float64Array

export const createBasis = (): Basis => new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1])

export function setYaw(target: Basis, yaw: number) {
  const cosine = Math.cos(yaw)
  const sine = Math.sin(yaw)
  target[0] = cosine
  target[1] = 0
  target[2] = -sine
  target[3] = 0
  target[4] = 1
  target[5] = 0
  target[6] = sine
  target[7] = 0
  target[8] = cosine
}

export function turnBasis(target: Basis, from: Basis, yaw: number, pitch: number, roll: number) {
  const yawCosine = Math.cos(yaw)
  const yawSine = Math.sin(yaw)
  const pitchCosine = Math.cos(pitch)
  const pitchSine = Math.sin(pitch)
  const rollCosine = Math.cos(roll)
  const rollSine = Math.sin(roll)
  const acrossX = yawCosine * rollCosine + yawSine * pitchSine * rollSine
  const acrossY = pitchCosine * rollSine
  const acrossZ = -yawSine * rollCosine + yawCosine * pitchSine * rollSine
  const upwardX = -yawCosine * rollSine + yawSine * pitchSine * rollCosine
  const upwardY = pitchCosine * rollCosine
  const upwardZ = yawSine * rollSine + yawCosine * pitchSine * rollCosine
  const forwardX = yawSine * pitchCosine
  const forwardY = -pitchSine
  const forwardZ = yawCosine * pitchCosine
  for (let axis = 0; axis < 3; axis++) {
    const first = from[axis]
    const second = from[axis + 3]
    const third = from[axis + 6]
    target[axis] = first * acrossX + second * acrossY + third * acrossZ
    target[axis + 3] = first * upwardX + second * upwardY + third * upwardZ
    target[axis + 6] = first * forwardX + second * forwardY + third * forwardZ
  }
}

export class JointFrames {
  readonly texture: DataTexture
  private readonly values: Float32Array
  private offset = 0
  private rootX = 0
  private rootY = 0
  private rootZ = 0
  private presence = 1

  constructor(rowCount: number) {
    this.values = new Float32Array(rowCount * VALUES_PER_ROW)
    this.texture = new DataTexture(this.values, JOINT_COUNT * 3, rowCount, RGBAFormat, FloatType)
    this.texture.minFilter = NearestFilter
    this.texture.magFilter = NearestFilter
    this.texture.generateMipmaps = false
    this.texture.needsUpdate = true
  }

  begin(row: number, rootX: number, rootY: number, rootZ: number, presence: number) {
    this.offset = row * VALUES_PER_ROW
    this.rootX = rootX
    this.rootY = rootY
    this.rootZ = rootZ
    this.presence = presence
  }

  hide(row: number) {
    this.values.fill(0, row * VALUES_PER_ROW, (row + 1) * VALUES_PER_ROW)
  }

  write(joint: number, basis: Basis, x: number, y: number, z: number, pivot: Triple, wide = 1, tall = 1, deep = 1) {
    const { values, presence, rootX, rootY, rootZ } = this
    const start = this.offset + joint * VALUES_PER_JOINT
    const position0 = rootX + (x - rootX) * presence
    const position1 = rootY + (y - rootY) * presence
    const position2 = rootZ + (z - rootZ) * presence
    for (let axis = 0; axis < 3; axis++) {
      const across = basis[axis] * wide * presence
      const upward = basis[axis + 3] * tall * presence
      const forward = basis[axis + 6] * deep * presence
      const place = start + axis * 4
      values[place] = across
      values[place + 1] = upward
      values[place + 2] = forward
      const origin = axis === 0 ? position0 : axis === 1 ? position1 : position2
      values[place + 3] = origin - across * pivot[0] - upward * pivot[1] - forward * pivot[2]
    }
  }

  upload() {
    this.texture.needsUpdate = true
  }

  dispose() {
    this.texture.dispose()
  }
}

const upperBasis = createBasis()
const lowerBasis = createBasis()

export const limbEnd = { x: 0, y: 0, z: 0 }

function setSegment(basis: Basis, directionX: number, directionY: number, directionZ: number, hingeX: number, hingeY: number, hingeZ: number) {
  basis[0] = hingeX
  basis[1] = hingeY
  basis[2] = hingeZ
  basis[3] = -directionX
  basis[4] = -directionY
  basis[5] = -directionZ
  basis[6] = -(hingeY * directionZ - hingeZ * directionY)
  basis[7] = -(hingeZ * directionX - hingeX * directionZ)
  basis[8] = -(hingeX * directionY - hingeY * directionX)
}

export interface LimbShape {
  upperJoint: number
  lowerJoint: number
  upperPivot: Triple
  lowerPivot: Triple
  upperLength: number
  lowerLength: number
  hingeSign: 1 | -1
}

export function bendLimb(
  frames: JointFrames,
  limb: LimbShape,
  startX: number,
  startY: number,
  startZ: number,
  endX: number,
  endY: number,
  endZ: number,
  poleX: number,
  poleY: number,
  poleZ: number
) {
  const { upperLength, lowerLength, hingeSign } = limb
  let alongX = endX - startX
  let alongY = endY - startY
  let alongZ = endZ - startZ
  const wanted = Math.hypot(alongX, alongY, alongZ) || 0.0001
  const distance = Math.min(Math.max(wanted, Math.abs(upperLength - lowerLength) + 0.02), (upperLength + lowerLength) * 0.9995)
  alongX /= wanted
  alongY /= wanted
  alongZ /= wanted
  const overlap = poleX * alongX + poleY * alongY + poleZ * alongZ
  let sideX = poleX - alongX * overlap
  let sideY = poleY - alongY * overlap
  let sideZ = poleZ - alongZ * overlap
  const sideLength = Math.hypot(sideX, sideY, sideZ) || 0.0001
  sideX /= sideLength
  sideY /= sideLength
  sideZ /= sideLength
  const reach = (upperLength * upperLength - lowerLength * lowerLength + distance * distance) / (2 * distance)
  const rise = Math.sqrt(Math.max(0, upperLength * upperLength - reach * reach))
  const bendX = startX + alongX * reach + sideX * rise
  const bendY = startY + alongY * reach + sideY * rise
  const bendZ = startZ + alongZ * reach + sideZ * rise
  limbEnd.x = startX + alongX * distance
  limbEnd.y = startY + alongY * distance
  limbEnd.z = startZ + alongZ * distance
  const hingeX = (alongY * sideZ - alongZ * sideY) * hingeSign
  const hingeY = (alongZ * sideX - alongX * sideZ) * hingeSign
  const hingeZ = (alongX * sideY - alongY * sideX) * hingeSign
  setSegment(upperBasis, (bendX - startX) / upperLength, (bendY - startY) / upperLength, (bendZ - startZ) / upperLength, hingeX, hingeY, hingeZ)
  setSegment(lowerBasis, (limbEnd.x - bendX) / lowerLength, (limbEnd.y - bendY) / lowerLength, (limbEnd.z - bendZ) / lowerLength, hingeX, hingeY, hingeZ)
  frames.write(limb.upperJoint, upperBasis, startX, startY, startZ, limb.upperPivot)
  frames.write(limb.lowerJoint, lowerBasis, bendX, bendY, bendZ, limb.lowerPivot)
}
