import { Vector3 } from 'three'
import type { Wall } from '../cloth/collisions'
import { rememberAll, rememberFields, rememberVectors } from '../memory'

const CLEARANCE = 0.02
const worldUp = new Vector3(0, 1, 0)

const facets = [
  { forward: 1, sideways: 0, reach: 0 },
  { forward: 0.742, sideways: 0.671, reach: 0.352 },
  { forward: 0.742, sideways: -0.671, reach: 0.352 },
  { forward: 0.281, sideways: 0.96, reach: 0.836 },
  { forward: 0.281, sideways: -0.96, reach: 0.836 },
]

export class TramNose {
  readonly faces: readonly Wall[] = facets.map(() => ({ normal: new Vector3(), distance: 0, grip: 0.05 }))
  readonly across = new Vector3()
  readonly upward = new Vector3()
  readonly outward = new Vector3()

  place(glass: Vector3, outward: Vector3) {
    this.outward.copy(outward).normalize()
    this.across.crossVectors(worldUp, this.outward).normalize()
    this.upward.crossVectors(this.outward, this.across)
    this.faces.forEach((face, index) => {
      const { forward, sideways, reach } = facets[index]
      face.normal.copy(this.outward).multiplyScalar(forward).addScaledVector(this.across, sideways)
      face.distance = face.normal.dot(glass) + reach + CLEARANCE
    })
  }

  remember() {
    const { faces, across, upward, outward } = this
    return rememberAll(...faces.map(face => rememberFields(face)), rememberVectors(across, upward, outward, ...faces.map(({ normal }) => normal)))
  }

  setGrip(grip: number) {
    for (const face of this.faces) face.grip = grip
  }
}
