import { Vector3 } from 'three'
import type { Air } from '../cloth/air'
import { blowOver } from '../cloth/air'
import type { ClothSimulation } from '../cloth/clothSimulation'
import { TICK } from '../cloth/clothSimulation'
import { softSine } from '../cloth/softSine'
import { CELL, CLOTH_SIZE, SIDE } from '../cloth/weave'
import { eased } from '../../screenplay/easing'
import { rememberAll, rememberVectors } from '../memory'
import { TramNose } from './tramNose'

const ARRIVES = 1.05
const COMES_TO_REST = 2.1
const SLIDE = 0.1

const ON_THE_GLASS = 0.034
const holds = [
  { column: 1, row: 1, across: -0.55, up: 0.27 },
  { column: 11, row: 0, across: -0.24, up: 0.45 },
  { column: 19, row: 0, across: 0.05, up: 0.48 },
  { column: 28, row: 1, across: 0.37, up: 0.36 },
]

export class Settling {
  readonly nose = new TramNose()
  private readonly centre = new Vector3()
  private seconds = 0
  private slide = 0

  begin(centre: Vector3, outward: Vector3) {
    this.centre.copy(centre)
    this.nose.place(centre, outward)
    this.seconds = 0
  }

  remember() {
    const { seconds, slide } = this
    const restorePlace = rememberAll(this.nose.remember(), rememberVectors(this.centre))
    return () => {
      restorePlace()
      this.seconds = seconds
      this.slide = slide
    }
  }

  steer(cloth: ClothSimulation, air: Air, span: number) {
    this.seconds += span
    const { seconds, centre, nose } = this
    const { across, upward, outward: normal } = nose
    const arrival = eased(seconds, -0.5, ARRIVES)
    const calm = eased(seconds, ARRIVES - 0.15, COMES_TO_REST)
    this.slide = eased(seconds, ARRIVES, COMES_TO_REST) * SLIDE
    nose.setGrip(0.03 + calm * 0.1)
    air.flow.copy(normal).multiplyScalar(-1.1 - arrival * 1.4 + calm * 2.1)
    air.flow.y += (1 - arrival) * 0.5
    air.liveliness = 0.7 - calm * 0.45
    air.weight = 2.6 + calm * 7.2
    blowOver(cloth, air)
    const { places, earlier, pushes, weave } = cloth
    const away = (1 - arrival) * 1.25
    const lift = (1 - arrival) ** 1.4 * 0.95 - this.slide
    const sideways = (1 - arrival) * 0.55 + Math.sin(seconds * 2.4) * 0.05 * (1 - calm)
    const guiding = 1 - calm
    const turn = 0.1 + (1 - arrival) * 0.55
    const cosine = Math.cos(turn)
    const sine = Math.sin(turn)
    const stiffness = 60 * guiding
    const drag = 9 * guiding + 0.8
    for (let slot = 0; slot < weave.count; slot++) {
      const start = slot * 3
      const over = weave.columns[slot] * CELL - CLOTH_SIZE / 2
      const down = weave.rows[slot] / (SIDE - 1)
      const billow = (softSine(down * 5 - seconds * 5.2 + over * 2.4) * 0.12 * (0.3 + down) - over * over * 0.4) * (1 - arrival)
      const drop = (down - 0.5) * CLOTH_SIZE * (0.84 + 0.06 * arrival)
      const onAcross = over * 0.84 * cosine - drop * sine + sideways
      const height = lift - 0.14 - drop * cosine - over * 0.84 * sine
      const outward = 0.02 + away * (0.55 + down * 0.7) + billow
      pushes[start] += (centre.x + across.x * onAcross + upward.x * height + normal.x * outward - places[start]) * stiffness - ((places[start] - earlier[start]) / TICK) * drag
      pushes[start + 1] += (centre.y + upward.y * height + normal.y * outward - places[start + 1]) * stiffness - ((places[start + 1] - earlier[start + 1]) / TICK) * drag + air.weight * guiding
      pushes[start + 2] += (centre.z + across.z * onAcross + upward.z * height + normal.z * outward - places[start + 2]) * stiffness - ((places[start + 2] - earlier[start + 2]) / TICK) * drag
    }
  }

  cling({ places, weave }: ClothSimulation) {
    const calm = eased(this.seconds, ARRIVES - 0.15, COMES_TO_REST - 0.3)
    if (calm === 0) return
    const { centre, slide } = this
    const { across, upward, outward } = this.nose
    const strength = 0.3 * calm * calm
    for (const { column, row, across: over, up } of holds) {
      for (let nearby = 0; nearby < 2; nearby++) {
        const start = weave.slots[row * SIDE + column + nearby] * 3
        const height = up - slide
        const besides = over + nearby * CELL
        places[start] += (centre.x + across.x * besides + upward.x * height + outward.x * ON_THE_GLASS - places[start]) * strength
        places[start + 1] += (centre.y + upward.y * height + outward.y * ON_THE_GLASS - places[start + 1]) * strength
        places[start + 2] += (centre.z + across.z * besides + upward.z * height + outward.z * ON_THE_GLASS - places[start + 2]) * strength
      }
    }
  }

  spread(cloth: ClothSimulation) {
    const { places, earlier, weave } = cloth
    const { centre } = this
    const { across, outward: normal } = this.nose
    for (let slot = 0; slot < weave.count; slot++) {
      const start = slot * 3
      const over = weave.columns[slot] * CELL - CLOTH_SIZE / 2 + 0.6
      const upward = 0.47 - weave.rows[slot] * CELL * 0.8 + 1.1
      const outward = 1.3 + weave.rows[slot] * CELL * 0.5
      places[start] = centre.x + across.x * over + normal.x * outward
      places[start + 1] = centre.y + upward
      places[start + 2] = centre.z + across.z * over + normal.z * outward
    }
    earlier.set(places)
  }
}
