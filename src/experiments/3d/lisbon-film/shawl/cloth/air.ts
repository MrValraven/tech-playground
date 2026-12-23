import { Vector3 } from 'three'
import type { ClothSimulation } from './clothSimulation'
import { TICK } from './clothSimulation'
import { rememberAll, rememberFields, rememberVectors } from '../memory'
import { softSine } from './softSine'

const PRESSURE = 2.6
const SKIN_DRAG = 0.35
const STRONGEST_BRAKE = 0.35
const STEP = 1 / 60

export interface Air {
  flow: Vector3
  liveliness: number
  weight: number
  seconds: number
}

export const createAir = (): Air => ({ flow: new Vector3(), liveliness: 0.3, weight: 9.81, seconds: 0 })

export const rememberAir = (air: Air) => rememberAll(rememberFields(air), rememberVectors(air.flow))

export const gustAt = (seconds: number) =>
  0.86 + Math.sin(seconds * 0.83 + 0.6) * 0.24 + Math.sin(seconds * 1.97 + 2.1) * 0.17 + Math.sin(seconds * 3.71 + 4.4) * 0.09

export function blowGusts(air: Air, wind: Vector3) {
  air.flow.copy(wind).multiplyScalar(gustAt(air.seconds))
  air.liveliness = 0.1 + air.flow.length() * 0.34
}

export function blowOver(cloth: ClothSimulation, air: Air) {
  const { places, earlier, pushes, weave } = cloth
  const { neighbours, count } = weave
  const { x: flowX, y: flowY, z: flowZ } = air.flow
  const strength = Math.hypot(flowX, flowZ)
  const swirl = air.liveliness
  const travel = air.seconds * (1.2 + swirl * 2.2)
  const alongX = strength > 0.01 ? flowX / strength : 1
  const alongZ = strength > 0.01 ? flowZ / strength : 0
  for (let slot = 0; slot < count; slot++) {
    const start = slot * 3
    const around = slot * 4
    const left = neighbours[around]
    const right = neighbours[around + 1]
    const above = neighbours[around + 2]
    const below = neighbours[around + 3]
    const acrossX = places[right] - places[left]
    const acrossY = places[right + 1] - places[left + 1]
    const acrossZ = places[right + 2] - places[left + 2]
    const downX = places[below] - places[above]
    const downY = places[below + 1] - places[above + 1]
    const downZ = places[below + 2] - places[above + 2]
    let normalX = acrossY * downZ - acrossZ * downY
    let normalY = acrossZ * downX - acrossX * downZ
    let normalZ = acrossX * downY - acrossY * downX
    const area = Math.sqrt(normalX * normalX + normalY * normalY + normalZ * normalZ) + 1e-9
    normalX /= area
    normalY /= area
    normalZ /= area
    const x = places[start]
    const y = places[start + 1]
    const z = places[start + 2]
    const stream = (x * alongX + z * alongZ) * 4.1 - travel * 3.3
    const beside = (z * alongX - x * alongZ) * 3.3 + y * 2.3
    const firstEddy = softSine(stream + beside * 0.7) * swirl
    const secondEddy = softSine(stream * 1.9 - beside * 1.3 + travel) * swirl * 0.6
    const towardX = flowX + (firstEddy * -alongZ + secondEddy * alongX) - (x - earlier[start]) / TICK
    const towardY = flowY + secondEddy * 0.8 - (y - earlier[start + 1]) / TICK
    const towardZ = flowZ + (firstEddy * alongX + secondEddy * alongZ) - (z - earlier[start + 2]) / TICK
    const facing = towardX * normalX + towardY * normalY + towardZ * normalZ
    const brake = Math.min(STRONGEST_BRAKE / STEP, PRESSURE * Math.abs(facing))
    const push = facing * brake
    pushes[start] = normalX * push + towardX * SKIN_DRAG
    pushes[start + 1] = normalY * push + towardY * SKIN_DRAG - air.weight
    pushes[start + 2] = normalZ * push + towardZ * SKIN_DRAG
  }
}
