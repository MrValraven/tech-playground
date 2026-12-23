import { Matrix4, Vector3 } from 'three'
import type { Physique } from '../../../alfama-tram/people/physique'
import { rememberVectors } from '../memory'
import type { ShellPlan } from './bodyOutlines'
import { outlineAt } from './bodyOutlines'

const LEVELS = 80
const NECK_SETTLING = 0.3

export class BodyShell {
  private readonly rings = new Float64Array((LEVELS + 1) * 3)
  private readonly inverse = new Matrix4()
  private readonly centre = new Vector3()
  private readonly centreBefore = new Vector3()
  private readonly travel = new Vector3()
  private readonly bottom: number
  private readonly top: number
  private readonly neckRoom: number

  constructor({ scale, girth }: Physique, { centre, padding, neckReach, outlines }: ShellPlan) {
    const [lowest] = outlines[0]
    const [highest] = outlines[outlines.length - 1]
    this.bottom = (lowest - centre) * scale
    this.top = (highest - centre) * scale
    this.neckRoom = (neckReach * scale) ** 2
    for (let level = 0; level <= LEVELS; level++) {
      const height = lowest + ((highest - lowest) * level) / LEVELS
      for (const measure of [1, 2, 3] as const) this.rings[level * 3 + measure - 1] = outlineAt(outlines, height, measure) * girth + padding
    }
  }

  follow(chest: Matrix4, isFirst: boolean) {
    this.centreBefore.copy(this.centre)
    this.centre.setFromMatrixPosition(chest)
    if (isFirst) this.centreBefore.copy(this.centre)
    this.travel.subVectors(this.centre, this.centreBefore)
    this.inverse.copy(chest).invert()
  }

  remember() {
    return rememberVectors(this.centre)
  }

  keepOut(places: Float64Array, earlier: Float64Array, thickness: Float64Array, progress: number, progressStep: number, grip: number) {
    const { rings, bottom, top, travel, neckRoom } = this
    const values = this.inverse.elements
    const behindX = travel.x * (1 - progress)
    const behindY = travel.y * (1 - progress)
    const behindZ = travel.z * (1 - progress)
    const stepX = travel.x * progressStep
    const stepY = travel.y * progressStep
    const stepZ = travel.z * progressStep
    const toLevel = LEVELS / (top - bottom)
    for (let start = 0; start < places.length; start += 3) {
      const worldX = places[start] + behindX
      const worldY = places[start + 1] + behindY
      const worldZ = places[start + 2] + behindZ
      const y = values[1] * worldX + values[5] * worldY + values[9] * worldZ + values[13]
      if (y <= bottom) continue
      const x = values[0] * worldX + values[4] * worldY + values[8] * worldZ + values[12]
      const z = values[2] * worldX + values[6] * worldY + values[10] * worldZ + values[14]
      if (y >= top) {
        if (x * x + z * z > neckRoom) continue
        const sinking = (top - y) * NECK_SETTLING
        places[start] += values[1] * sinking
        places[start + 1] += values[5] * sinking
        places[start + 2] += values[9] * sinking
        continue
      }
      const ring = Math.floor((y - bottom) * toLevel) * 3
      const spare = thickness[start]
      const side = rings[ring] + spare
      const deep = (z > 0 ? rings[ring + 1] : rings[ring + 2]) + spare
      const across = x / side
      const along = z / deep
      const share = across * across + along * along
      if (share >= 1) continue
      const outward = 1 / Math.sqrt(share + 1e-6) - 1
      const pushX = x * outward
      const pushZ = z * outward
      places[start] += values[0] * pushX + values[2] * pushZ
      places[start + 1] += values[4] * pushX + values[6] * pushZ
      places[start + 2] += values[8] * pushX + values[10] * pushZ
      earlier[start] += (places[start] - stepX - earlier[start]) * grip
      earlier[start + 1] += (places[start + 1] - stepY - earlier[start + 1]) * grip
      earlier[start + 2] += (places[start + 2] - stepZ - earlier[start + 2]) * grip
    }
  }
}
