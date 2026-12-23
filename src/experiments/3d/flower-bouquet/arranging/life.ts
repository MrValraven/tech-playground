import { Matrix4, Quaternion, Ray, Sphere, Vector3 } from 'three'
import type { PlacedFlower } from '../engine/assembly'
import type { BloomTable } from '../engine/bloomTable'
import { CardFlight } from './cardFlight'
import { DriftingPetal } from './loosePetals'

const OPENING_SECONDS = 6.2
const REBLOOM_SECONDS = 3.4
const REBLOOM_DEPTH = 0.62

function easeInOut(share: number) {
  return share * share * (3 - 2 * share)
}

interface LivingFlower {
  index: number
  flower: PlacedFlower
  openness: number
  flutter: number
  rebloomAge: number
}

interface LivingPetal {
  index: number
  kind: string
  petal: DriftingPetal
}

export class BouquetLife {
  private readonly blooming: LivingFlower[] = []
  private readonly touchable: LivingFlower[] = []
  private readonly drifting: LivingPetal[] = []
  private readonly blooms: BloomTable
  private card: { index: number; flight: CardFlight } | null = null
  private age = 0
  private openingAge = 0

  constructor(flowers: PlacedFlower[], blooms: BloomTable) {
    this.blooms = blooms
    flowers.forEach((flower, index) => {
      const living = { index, flower, openness: 0, flutter: 0, rebloomAge: Infinity }
      if (flower.model.touchRadius > 0) this.touchable.push(living)
      if (flower.name === 'card') {
        this.card = { index, flight: new CardFlight(flower.matrix) }
      } else if (flower.isLoose) {
        this.drifting.push({ index, kind: flower.name, petal: new DriftingPetal(index) })
      } else {
        this.blooming.push(living)
      }
    })
  }

  step(seconds: number) {
    this.age += seconds
    this.openingAge += seconds
    for (const living of this.blooming) {
      const share = Math.min(1, Math.max(0, (this.openingAge - living.flower.opensAfter) / OPENING_SECONDS))
      const { budOpenness, fullness } = living.flower
      living.openness = budOpenness + (fullness - budOpenness) * (1 - Math.pow(1 - share, 1.7))
      living.flutter *= Math.exp(-seconds * 2.4)
      if (living.rebloomAge < REBLOOM_SECONDS) {
        living.rebloomAge += seconds
        const progress = Math.min(1, living.rebloomAge / REBLOOM_SECONDS)
        const closed = progress < 0.3 ? easeInOut(progress / 0.3) : 1 - easeInOut((progress - 0.3) / 0.7)
        living.openness *= 1 - REBLOOM_DEPTH * closed
      }
      this.blooms.write(living.index, {
        matrix: this.nod(living),
        openness: living.openness,
        flutter: living.flutter,
        seed: living.flower.seed,
        attachment: 1,
      })
    }
    for (const { index, petal } of this.drifting) {
      petal.step(seconds)
      this.blooms.write(index, { matrix: petal.matrix, openness: 1, flutter: 0, seed: index, attachment: 0 })
    }
    if (this.card) {
      this.blooms.write(this.card.index, {
        matrix: this.card.flight.matrix,
        openness: 1,
        flutter: 0,
        seed: 1,
        attachment: 1 - this.card.flight.raised,
      })
    }
    this.blooms.commit()
  }

  openAgain() {
    this.openingAge = 0
  }

  get cardFlight() {
    return this.card?.flight ?? null
  }

  touch(ray: Ray) {
    if (this.card?.flight.isOut) {
      this.card.flight.putBack()
      return 'card'
    }
    const touched = this.findTouched(ray)
    if (!touched) return null
    if (this.card && touched.index === this.card.index) {
      this.card.flight.bringOut()
      return 'card'
    }
    if (touched.rebloomAge < REBLOOM_SECONDS * 0.5) return touched.flower.name
    touched.rebloomAge = 0
    touched.flutter = 1
    this.shed(touched)
    return touched.flower.name
  }

  private findTouched(ray: Ray) {
    let nearest: LivingFlower | null = null
    let nearestDistance = Infinity
    const hit = new Vector3()
    for (const living of this.touchable) {
      const { model, matrix } = living.flower
      const centre = new Vector3(0, model.touchHeight, 0).applyMatrix4(matrix)
      const sphere = new Sphere(centre, model.touchRadius * matrix.getMaxScaleOnAxis())
      if (!ray.intersectSphere(sphere, hit)) continue
      const distance = hit.distanceTo(ray.origin)
      if (distance < nearestDistance) {
        nearest = living
        nearestDistance = distance
      }
    }
    return nearest
  }

  private shed({ flower }: LivingFlower) {
    const centre = new Vector3(0, flower.model.touchHeight, 0).applyMatrix4(flower.matrix)
    const outward = centre.clone().setY(0).normalize()
    const size = flower.matrix.getMaxScaleOnAxis()
    this.drifting
      .filter(({ kind }) => kind === flower.name)
      .sort((first, second) => first.petal.releasedAt - second.petal.releasedAt)
      .slice(0, 3)
      .forEach(({ petal }, order) => {
        const from = centre.clone().addScaledVector(outward, flower.model.touchRadius * size * 0.8)
        petal.release(from, outward, size, this.age, 0.2 + order * 0.55)
      })
  }

  private nod({ flower, flutter }: LivingFlower) {
    if (flower.model.petals.length === 0 || flutter < 0.01) return flower.matrix
    const bow = flutter * 0.1 * Math.sin(flutter * 11)
    const lean = new Matrix4().makeRotationFromQuaternion(
      new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), bow),
    )
    return flower.matrix.clone().multiply(lean)
  }
}
