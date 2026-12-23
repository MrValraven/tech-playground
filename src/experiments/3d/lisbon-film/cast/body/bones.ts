import { DataTexture, FloatType, NearestFilter, Quaternion, RGBAFormat, Vector3 } from 'three'
import type { Matrix4 } from 'three'
import type { Physique } from '../../../alfama-tram/people/physique'
import { BONE_COUNT, restPivots } from './skeleton'

const VALUES_PER_BONE = 12
const wholeSize = new Vector3(1, 1, 1)
const offset = new Vector3()

export class Bones {
  readonly turns = Array.from({ length: BONE_COUNT }, () => new Quaternion())
  readonly spots = Array.from({ length: BONE_COUNT }, () => new Vector3())
  readonly sizes = Array.from({ length: BONE_COUNT }, () => new Vector3(1, 1, 1))
  readonly pivots: Vector3[]
  readonly texture: DataTexture
  private readonly values = new Float32Array(BONE_COUNT * VALUES_PER_BONE)

  constructor(physique: Physique) {
    this.pivots = restPivots(physique)
    this.texture = new DataTexture(this.values, BONE_COUNT * 3, 1, RGBAFormat, FloatType)
    this.texture.minFilter = NearestFilter
    this.texture.magFilter = NearestFilter
    this.texture.generateMipmaps = false
    this.reset()
  }

  reset() {
    this.turns.forEach(turn => turn.identity())
    this.sizes.forEach(size => size.copy(wholeSize))
    this.spots.forEach((spot, bone) => spot.copy(this.pivots[bone]))
  }

  carry(bone: number, restPoint: Vector3, target: Vector3) {
    return target.copy(restPoint).sub(this.pivots[bone]).multiply(this.sizes[bone]).applyQuaternion(this.turns[bone]).add(this.spots[bone])
  }

  attach(bone: number, parent: number) {
    return this.carry(parent, this.pivots[bone], this.spots[bone])
  }

  frame(bone: number, restPoint: Vector3, target: Matrix4) {
    return target.compose(this.carry(bone, restPoint, offset), this.turns[bone], wholeSize)
  }

  upload() {
    const { values, turns, spots, sizes, pivots } = this
    for (let bone = 0; bone < BONE_COUNT; bone++) {
      const { x, y, z, w } = turns[bone]
      const size = sizes[bone]
      const spot = spots[bone]
      const pivot = pivots[bone]
      const start = bone * VALUES_PER_BONE
      values[start] = (1 - 2 * (y * y + z * z)) * size.x
      values[start + 1] = 2 * (x * y - w * z) * size.y
      values[start + 2] = 2 * (x * z + w * y) * size.z
      values[start + 4] = 2 * (x * y + w * z) * size.x
      values[start + 5] = (1 - 2 * (x * x + z * z)) * size.y
      values[start + 6] = 2 * (y * z - w * x) * size.z
      values[start + 8] = 2 * (x * z - w * y) * size.x
      values[start + 9] = 2 * (y * z + w * x) * size.y
      values[start + 10] = (1 - 2 * (x * x + y * y)) * size.z
      values[start + 3] = spot.x - values[start] * pivot.x - values[start + 1] * pivot.y - values[start + 2] * pivot.z
      values[start + 7] = spot.y - values[start + 4] * pivot.x - values[start + 5] * pivot.y - values[start + 6] * pivot.z
      values[start + 11] = spot.z - values[start + 8] * pivot.x - values[start + 9] * pivot.y - values[start + 10] * pivot.z
    }
    this.texture.needsUpdate = true
  }

  hide() {
    this.values.fill(0)
    this.texture.needsUpdate = true
  }

  dispose() {
    this.texture.dispose()
  }
}
