import { Euler, MathUtils, Matrix4, Quaternion, Vector3, Vector4 } from 'three'
import { ambience } from '../ambience'
import { DISTRICT_BOUNDS, QUAY, RIVER } from '../neighbourhood'
import { FERRY } from './ferry'
import { CABIN_BOAT } from './fishingBoats'
import { edgeScale } from './lane'
import type { LightField } from './lightField'
import type { RiversideFleet } from './models'
import { BOLLARD_HEIGHT } from './quayModels'
import { bollardZ, mooringBollards, moorings } from './quayPlan'
import type { BoatPaint, FloatingShape, RiverWater } from './riverWater'
import { BARGE } from './sailingBarge'
import { waveHeight } from './waves'

const { left, right } = DISTRICT_BOUNDS
const riverLength = right - left
const FERRY_LANE = RIVER.to - FERRY.beam / 2 - 0.5
const SAIL_LANE = FERRY_LANE - FERRY.beam / 2 - BARGE.beam / 2 - 0.3
const FERRY_SPEED = 2.6
const FERRY_BRAKING = 0.42
const FERRY_PAUSE = 4
const FERRY_END_GAP = 0.9
const FERRY_THRESHOLD = 0.02

interface Sailing {
  model: 'barge' | 'cabinBoat'
  halfLength: number
  halfWidth: number
  height: number
  speed: number
  threshold: number
  start: number
  livery: string
  lantern: Vector3
}

const sailings: Sailing[] = [
  { model: 'barge', halfLength: BARGE.length / 2, halfWidth: BARGE.beam / 2, height: BARGE.height, speed: 1.15, threshold: 0.2, start: 0.34, livery: '#ffffff', lantern: BARGE.lantern },
  { model: 'cabinBoat', halfLength: CABIN_BOAT.length / 2, halfWidth: CABIN_BOAT.beam / 2, height: CABIN_BOAT.height, speed: 1.15, threshold: 0.45, start: 0.84, livery: '#c9402f', lantern: CABIN_BOAT.lantern },
]

export const boatPaints: BoatPaint[] = [
  { hull: '#f0641e', upper: '#f7f4ea' },
  { hull: '#1b3a55', upper: '#9c3f24' },
  { hull: '#c9402f', upper: '#f6f1e6' },
  ...moorings.map(({ livery }) => ({ hull: livery, upper: '#f4efe2' })),
]

const spot = new Vector3()
const size = new Vector3()
const turned = new Quaternion()
const attitude = new Euler()
const pose = new Matrix4()
const part = new Matrix4()
const lanternSpot = new Vector3()
const cleat = new Vector3()
const bollard = new Vector3()
const span = new Vector3()
const upward = new Vector3(0, 1, 0)
const sideways = new Vector3(0, 0, 1)

function ride(x: number, z: number, turn: number, halfLength: number, halfWidth: number, liveliness: number, lean: number, scale: number) {
  const forwardX = Math.cos(turn) * halfLength * 0.7
  const forwardZ = -Math.sin(turn) * halfLength * 0.7
  const ahead = waveHeight(x + forwardX, z + forwardZ)
  const astern = waveHeight(x - forwardX, z - forwardZ)
  const near = waveHeight(x, z + halfWidth)
  const far = waveHeight(x, z - halfWidth)
  const facing = Math.cos(turn) >= 0 ? 1 : -1
  const pitch = Math.atan2(ahead - astern, halfLength * 1.4) * liveliness
  const roll = Math.atan2((far - near) * facing, halfWidth * 2) * liveliness * 0.8 + lean
  spot.set(x, RIVER.level + (ahead + astern + near + far) * 0.25 * Math.min(1, liveliness), z)
  turned.setFromEuler(attitude.set(roll, turn, pitch, 'YZX'))
  return pose.compose(spot, turned, size.setScalar(Math.max(scale, 0.0001)))
}

export function createRiverTraffic(fleet: RiversideFleet, lights: LightField, water: RiverWater, lamps: Vector4[], firstLamp: number) {
  const ferry = {
    instance: fleet.add('ferry'),
    x: left + riverLength * 0.4,
    velocity: 1.6,
    direction: 1,
    pause: 0,
    presence: 0,
    halos: [-4, 0, 4].map(offset => ({ offset, light: lights.add({ color: '#ffbe6a', size: 4.6 }) })),
    mast: lights.add({ color: '#fff0cf', size: 1.4 }),
  }
  const sailors = sailings.map(sailing => ({
    ...sailing,
    distance: riverLength * sailing.start,
    presence: 0,
    instance: fleet.add(sailing.model, sailing.livery),
    sails: sailing.model === 'barge' ? fleet.add('bargeSails') : -1,
    halo: lights.add({ color: '#ffc06a', size: 1.7 }),
  }))
  const moored = moorings.map(mooring => ({
    ...mooring,
    instance: fleet.add(mooring.model, mooring.livery),
    ropes: [fleet.add('rope'), fleet.add('rope')],
    halo: mooring.model === 'cabinBoat' ? lights.add({ color: '#ffc06a', size: 1.9 }) : -1,
  }))
  const floats = moorings.slice(0, 3).map(({ x, z, halfLength }, index) => ({
    x: x + halfLength + 1.1,
    z: z + 0.45,
    instance: fleet.add('floatBuoy', index % 2 ? '#e8c02f' : '#ff6a1c'),
  }))
  const floating: FloatingShape = { x: 0, z: 0, turn: 0, halfLength: 0, halfWidth: 0, height: 0, wake: 0 }

  function floatOn(index: number, x: number, z: number, turn: number, halfLength: number, halfWidth: number, height: number, wake: number, scale: number) {
    floating.x = x
    floating.z = z
    floating.turn = turn
    floating.halfLength = halfLength * scale
    floating.halfWidth = halfWidth * scale
    floating.height = height * scale
    floating.wake = wake * scale
    water.floatBoat(index, floating)
  }

  function sailFerry(frameTime: number, traffic: number) {
    ferry.presence = MathUtils.damp(ferry.presence, traffic > FERRY_THRESHOLD ? 1 : 0, 3, frameTime)
    if (ferry.presence < 0.01) ferry.presence = 0
    const limit = riverLength / 2 - FERRY.length / 2 - FERRY_END_GAP
    const middle = (left + right) / 2
    if (ferry.pause > 0) {
      ferry.pause -= frameTime
      ferry.velocity = 0
      if (ferry.pause <= 0) ferry.direction *= -1
    } else {
      const remaining = Math.max(0, limit - (ferry.x - middle) * ferry.direction)
      const allowed = Math.min(FERRY_SPEED, Math.sqrt(2 * FERRY_BRAKING * remaining) + 0.02)
      ferry.velocity = Math.min(allowed, ferry.velocity + 0.4 * frameTime)
      ferry.x += ferry.velocity * ferry.direction * frameTime
      if (remaining < 0.03) ferry.pause = FERRY_PAUSE
    }
    fleet.mesh.setVisibleAt(ferry.instance, ferry.presence > 0)
    const matrix = ride(ferry.x, FERRY_LANE, 0, FERRY.length / 2, FERRY.beam / 2, 0.55, 0, ferry.presence)
    fleet.mesh.setMatrixAt(ferry.instance, matrix)
    const turn = ferry.direction === 1 ? 0 : Math.PI
    floatOn(0, ferry.x, FERRY_LANE, turn, FERRY.length / 2, FERRY.beam / 2, FERRY.height, ferry.velocity / FERRY_SPEED, ferry.presence)
    for (const { offset, light } of ferry.halos) lights.set(light, ferry.x + offset * ferry.presence, RIVER.level + 2.05, FERRY_LANE + 1.2, 0.42 * ferry.presence)
    lights.set(ferry.mast, ferry.x, RIVER.level + 7.02, FERRY_LANE, ferry.presence)
    lamps[firstLamp].set(ferry.x, RIVER.level + 2, FERRY_LANE + FERRY.beam / 2, ferry.presence * 0.5)
  }

  function sail(frameTime: number, traffic: number) {
    const breeze = ambience.breeze.value
    sailors.forEach((sailor, index) => {
      sailor.presence = MathUtils.damp(sailor.presence, traffic > sailor.threshold ? 1 : 0, 3, frameTime)
      if (sailor.presence < 0.01) sailor.presence = 0
      sailor.distance = (sailor.distance + sailor.speed * frameTime) % riverLength
      const scale = edgeScale(sailor.distance, riverLength, sailor.halfLength) * sailor.presence
      const x = left + sailor.distance
      const isShown = scale > 0.001
      const isBarge = sailor.sails >= 0
      const lean = isBarge ? 0.015 + breeze * 0.06 : 0
      const matrix = ride(x, SAIL_LANE, 0, sailor.halfLength, sailor.halfWidth, isBarge ? 0.7 : 1, lean, scale)
      fleet.mesh.setVisibleAt(sailor.instance, isShown)
      fleet.mesh.setMatrixAt(sailor.instance, matrix)
      lanternSpot.copy(sailor.lantern).applyMatrix4(matrix)
      lights.set(sailor.halo, lanternSpot.x, lanternSpot.y, lanternSpot.z, scale)
      lamps[firstLamp + 1 + index].set(lanternSpot.x, lanternSpot.y, lanternSpot.z, scale * 0.45)
      if (isBarge) {
        const belly = 0.35 + breeze * 1.15 + Math.sin(ambience.gustPhase.value * 1.3) * 0.08 * (0.3 + breeze)
        fleet.mesh.setVisibleAt(sailor.sails, isShown)
        fleet.mesh.setMatrixAt(sailor.sails, part.copy(matrix).scale(size.set(1, 1, belly)))
      }
      floatOn(1 + index, x, SAIL_LANE, 0, sailor.halfLength, sailor.halfWidth, sailor.height, 0.5, scale)
    })
  }

  function tieRope(instance: number, from: Vector3, to: Vector3) {
    span.subVectors(to, from)
    part.makeBasis(span, upward, sideways).setPosition(from)
    fleet.mesh.setMatrixAt(instance, part)
  }

  function rockMoored() {
    const elapsed = ambience.elapsed.value
    moored.forEach((boat, index) => {
      const turn = (boat.isTurned ? Math.PI : 0) + Math.sin(elapsed * 0.31 + index * 2.1) * 0.018
      const z = boat.z + 0.07 + Math.sin(elapsed * 0.43 + index * 1.7) * 0.07
      const matrix = ride(boat.x, z, turn, boat.halfLength, boat.halfWidth, 1.25, 0, 1)
      fleet.mesh.setMatrixAt(boat.instance, matrix)
      floatOn(1 + sailings.length + index, boat.x, z, turn, boat.halfLength, boat.halfWidth, boat.height, 0, 1)
      if (boat.halo >= 0) {
        lanternSpot.copy(CABIN_BOAT.lantern).applyMatrix4(matrix)
        lights.set(boat.halo, lanternSpot.x, lanternSpot.y, lanternSpot.z, 0.9)
      }
      const facing = boat.isTurned ? -1 : 1
      for (let end = 0; end < 2; end++) {
        const direction = end === 0 ? -1 : 1
        const isBow = direction * facing > 0
        cleat.set(direction * facing * boat.halfLength * (isBow ? 0.93 : 0.96), boat.model === 'cabinBoat' ? (isBow ? 1.26 : 0.8) : isBow ? 0.82 : 0.58, 0).applyMatrix4(matrix)
        bollard.set(mooringBollards[index][end], QUAY.level + BOLLARD_HEIGHT * 0.45, bollardZ + 0.1)
        tieRope(boat.ropes[end], cleat, bollard)
      }
    })
    for (const { x, z, instance } of floats) {
      fleet.mesh.setMatrixAt(instance, ride(x + Math.sin(elapsed * 0.4 + x) * 0.12, z, 0, 0.3, 0.3, 1.6, 0, 1))
    }
  }

  function rewind(traffic: number) {
    ferry.x = left + riverLength * 0.4
    ferry.velocity = 1.6
    ferry.direction = 1
    ferry.pause = 0
    ferry.presence = traffic > FERRY_THRESHOLD ? 1 : 0
    sailors.forEach(sailor => {
      sailor.distance = riverLength * sailor.start
      sailor.presence = traffic > sailor.threshold ? 1 : 0
    })
  }

  return {
    rewind,
    advance(frameTime: number, traffic: number) {
      sailFerry(frameTime, traffic)
      sail(frameTime, traffic)
      rockMoored()
    },
  }
}

export const MOVING_LANTERNS = 1 + sailings.length
