import { Vector3 } from 'three'
import type { ClothSimulation } from '../cloth/clothSimulation'
import { TICK } from '../cloth/clothSimulation'
import { softSine } from '../cloth/softSine'
import { CLOTH_SIZE, SIDE } from '../cloth/weave'
import type { SheetTurn } from './sheetTurn'

const worldUp = new Vector3(0, 1, 0)

export class FlightFrame {
  readonly across = new Vector3(0, 0, 1)
  readonly trailing = new Vector3(1, 0, 0)
  readonly face = new Vector3(0, 1, 0)

  setFrom(travel: Vector3, pitch: number, roll: number, yaw: number) {
    const { across, trailing, face } = this
    trailing.copy(travel).negate()
    trailing.y *= 0.4
    trailing.normalize().applyAxisAngle(worldUp, yaw)
    across.crossVectors(trailing, worldUp).normalize()
    face.crossVectors(across, trailing).normalize()
    trailing.applyAxisAngle(across, -pitch)
    face.applyAxisAngle(across, -pitch)
    across.applyAxisAngle(trailing, roll)
    face.applyAxisAngle(trailing, roll)
  }
}

export interface FlightShape {
  billow: number
  spread: number
  firmness: number
  turn: SheetTurn
}

export function billowInto(cloth: ClothSimulation, frame: FlightFrame, middle: Vector3, velocity: Vector3, seconds: number, shape: FlightShape) {
  const { places, earlier, pushes, weave } = cloth
  const { across, trailing, face } = frame
  const { billow, spread, firmness, turn } = shape
  const { acrossByColumn, acrossByRow, backByColumn, backByRow } = turn
  const stiffness = 46 * firmness
  const drag = 6 * firmness
  const cup = 0.2 * billow * (0.75 + 0.35 * Math.sin(seconds * 1.3 + 0.4))
  const swell = 0.17 * billow
  let sumX = 0
  let sumY = 0
  let sumZ = 0
  for (let slot = 0; slot < weave.count; slot++) {
    const start = slot * 3
    const byColumn = weave.columns[slot] / (SIDE - 1) - 0.5
    const byRow = weave.rows[slot] / (SIDE - 1) - 0.5
    const sideways = (byColumn * acrossByColumn + byRow * acrossByRow) * CLOTH_SIZE * spread
    const share = byColumn * backByColumn + byRow * backByRow + 0.5
    const backward = (share - 0.5) * CLOTH_SIZE * spread
    const edgeShare = (sideways * sideways) / 0.4556
    const wave = softSine(share * 5.4 - seconds * 5.1 + sideways * 1.5) * swell * (0.22 + share)
    const crossWave = softSine(share * 3.1 - seconds * 7.3 - sideways * 6.2) * 0.05 * billow * (0.3 + share)
    const height = wave + crossWave - cup * edgeShare * (1.1 - share * 0.5)
    const x = across.x * sideways + trailing.x * backward + face.x * height
    const y = across.y * sideways + trailing.y * backward + face.y * height
    const z = across.z * sideways + trailing.z * backward + face.z * height
    const pushX = (middle.x + x - places[start]) * stiffness + (velocity.x - (places[start] - earlier[start]) / TICK) * drag
    const pushY = (middle.y + y - places[start + 1]) * stiffness + (velocity.y - (places[start + 1] - earlier[start + 1]) / TICK) * drag
    const pushZ = (middle.z + z - places[start + 2]) * stiffness + (velocity.z - (places[start + 2] - earlier[start + 2]) / TICK) * drag
    pushes[start] += pushX
    pushes[start + 1] += pushY
    pushes[start + 2] += pushZ
    sumX += pushX
    sumY += pushY
    sumZ += pushZ
  }
  const share = 1 / weave.count
  for (let start = 0; start < pushes.length; start += 3) {
    pushes[start] -= sumX * share
    pushes[start + 1] -= sumY * share
    pushes[start + 2] -= sumZ * share
  }
}

export function pushAll({ pushes }: ClothSimulation, x: number, y: number, z: number) {
  for (let start = 0; start < pushes.length; start += 3) {
    pushes[start] += x
    pushes[start + 1] += y
    pushes[start + 2] += z
  }
}
