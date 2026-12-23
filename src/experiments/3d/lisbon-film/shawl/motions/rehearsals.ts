import { Vector3 } from 'three'
import { CLOTH_SIZE, SIDE } from '../cloth/weave'
import type { FlightPath } from './flight'
import type { SettledShape } from './settledShape'
import { keepShape } from './settledShape'
import type { Sheet } from './sheet'

const HIGH_UP = 40
const HANGING_REACH = 0.6
const CRUISE_SPEED = 3
const CRUISE_STEPS = 110
const TICKS_PER_REHEARSAL = 5
const TICKS_PER_SECOND = 300
const HANGING_STEPS = 200
const LAST = SIDE - 1

export interface SettledShapes {
  hanging: SettledShape
  flying: SettledShape
  snagged: SettledShape
}

const steadyCourse: FlightPath = (seconds, target) => target.set(-seconds * CRUISE_SPEED, HIGH_UP, 0)

export function rehearseSheet(sheet: Sheet): SettledShapes {
  const { cloth, fringe } = sheet
  const origin = new Vector3(0, HIGH_UP, 0)

  const lay = (spotAt: (across: number, down: number) => readonly [number, number, number]) => {
    for (let slot = 0; slot < cloth.weave.count; slot++) cloth.places.set(spotAt(cloth.weave.columns[slot] / LAST, cloth.weave.rows[slot] / LAST), slot * 3)
    cloth.rest()
    fringe.hangFrom(cloth.places)
  }
  const play = (steps: number) => {
    for (let step = 0; step < steps; step++) sheet.advance(TICKS_PER_REHEARSAL, [])
  }

  sheet.holdLine(new Vector3(-HANGING_REACH, HIGH_UP, 0), new Vector3(HANGING_REACH, HIGH_UP, 0))
  lay((across, down) => [(across - 0.5) * HANGING_REACH * 2, HIGH_UP - down * CLOTH_SIZE, Math.sin(across * 22.4) * 0.03])
  play(HANGING_STEPS)
  const hanging = keepShape(cloth, fringe, origin)

  sheet.takeOff(steadyCourse)
  lay((across, down) => [(down - 0.5) * CLOTH_SIZE * 0.96, HIGH_UP, (across - 0.5) * CLOTH_SIZE * 0.96])
  play(CRUISE_STEPS)
  const arrival = new Vector3()
  steadyCourse((CRUISE_STEPS * TICKS_PER_REHEARSAL) / TICKS_PER_SECOND, arrival)
  const flying = keepShape(cloth, fringe, arrival)

  sheet.wind.set(-2.6, 0, -0.4)
  sheet.catchOn(origin)
  lay((across, down) => [-(across + down) * 0.5, HIGH_UP - (across + down) * 0.75, (across - down) * 0.7])
  play(HANGING_STEPS)
  const snagged = keepShape(cloth, fringe, origin)

  return { hanging, flying, snagged }
}
