import { Euler, Matrix4, Quaternion, Vector3 } from 'three'
import type { PlacedFlower } from '../engine/assembly'
import { mixRgb } from '../engine/colour'
import { pose } from '../engine/petalSpec'
import type { PetalSpec } from '../engine/petalSpec'
import { createRandom } from '../engine/random'

const PETALS_PER_KIND = 6
const GROUND_CLEARANCE = 0.02
const HIDDEN = new Matrix4().makeScale(0, 0, 0)

function loosen(petal: PetalSpec): PetalSpec {
  const relaxed = pose({
    lean: Math.PI / 2 - 0.12,
    bend: 0.34,
    tipCurl: -0.42,
    cup: 0.5,
    edgeRoll: 0.2,
    radius: -petal.form.length * 0.42,
    scale: 0.8,
  })
  const skin = { ...petal.skin, base: mixRgb(petal.skin.base, petal.skin.body, 0.7) }
  return { ...petal, skin, azimuth: 0, opensAt: 0, opensFor: 0.01, bud: relaxed, open: relaxed, detail: 'medium' }
}

export function createLoosePetals(flowers: PlacedFlower[], sheddingKinds: readonly string[]): PlacedFlower[] {
  return sheddingKinds.flatMap((kind) => {
    const source = flowers.find((flower) => flower.name === kind)
    if (!source || source.model.petals.length === 0) return []
    return Array.from({ length: PETALS_PER_KIND }, (_, index) => ({
      name: kind,
      model: {
        petals: [loosen(source.model.petals[index % source.model.petals.length])],
        solids: [],
        dew: [],
        touchRadius: 0,
        touchHeight: 0,
      },
      matrix: HIDDEN.clone(),
      opensAfter: 0,
      budOpenness: 1,
      fullness: 1,
      seed: index,
      isLoose: true,
    }))
  })
}

const FALL_SPEED = 0.62

export class DriftingPetal {
  readonly matrix = HIDDEN.clone()
  private readonly position = new Vector3()
  private readonly start = new Vector3()
  private readonly outward = new Vector3()
  private readonly spin = new Vector3()
  private readonly random
  private age = Infinity
  private size = 1
  private landedAge = 0
  releasedAt = -Infinity

  constructor(seed: number) {
    this.random = createRandom(seed * 31 + 3)
  }

  release(from: Vector3, outward: Vector3, size: number, now: number, delay: number) {
    const { random } = this
    this.start.copy(from)
    this.outward.copy(outward).setY(0)
    this.outward.x += random.around(0, 1.1)
    this.outward.z += random.around(0, 1.1)
    this.outward.normalize().multiplyScalar(random.between(0.08, 0.32))
    this.spin.set(random.around(0, 1.6), random.around(0, 1.2), random.around(0, 1.6))
    this.size = size
    this.age = -delay
    this.landedAge = 0
    this.releasedAt = now
  }

  step(seconds: number) {
    if (this.age === Infinity) return
    this.age += seconds
    if (this.age < 0) return
    const { age, position } = this
    const swing = Math.sin(age * 2.6 + this.spin.y * 4)
    const fallen = FALL_SPEED * (age - 0.35 * (1 - Math.exp(-age * 2.6)))
    const height = this.start.y - fallen + Math.abs(swing) * 0.05
    const isLanded = height <= GROUND_CLEARANCE
    if (isLanded) {
      this.landedAge += seconds
    } else {
      const spread = 1 - Math.exp(-age * 0.75)
      position.copy(this.start).addScaledVector(this.outward, spread * 1.9)
      position.x += swing * 0.12 * Math.min(1, age)
      position.z += Math.cos(age * 2.1 + this.spin.x * 3) * 0.09 * Math.min(1, age)
      position.y = height
    }
    if (isLanded) position.y = GROUND_CLEARANCE
    const settle = Math.exp(-this.landedAge * 5)
    const flightAge = age - this.landedAge
    const tumble = new Quaternion().setFromEuler(
      new Euler(
        (Math.sin(flightAge * 2.6) * 0.8 + this.spin.x * 0.4) * settle,
        this.spin.y * flightAge,
        (Math.cos(flightAge * 2.2) * 0.7 + this.spin.z * 0.4) * settle,
      ),
    )
    const appear = Math.min(1, age * 4)
    this.matrix.compose(position, tumble, new Vector3().setScalar(this.size * appear))
  }
}
