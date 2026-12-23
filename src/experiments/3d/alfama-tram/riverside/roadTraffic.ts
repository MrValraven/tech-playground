import { Euler, MathUtils, Matrix4, Quaternion, Vector3 } from 'three'
import { routes } from '../neighbourhood'
import { BUS, CAR, VAN } from './cars'
import { advanceCrossing, crossing } from './crossing'
import { createLane, edgeScale } from './lane'
import type { Lane } from './lane'
import type { LightField } from './lightField'
import type { ModelName, RiversideFleet } from './models'
import { BICYCLE, SCOOTER, TUK_TUK } from './smallVehicles'
import type { Spray } from './spray'

interface VehicleKind {
  model: ModelName
  length: number
  frontAxle: number
  rearAxle: number
  wheelRadius: number
  wheelWidth: number
  wheelModel: 'roadWheel' | 'spokedWheel'
  wheelSpots: [number, number][]
  headlight: Vector3
  cruise: number
  kerbShift: number
  isPedalled?: boolean
}

const fourWheels = ({ frontAxle, rearAxle, track }: { frontAxle: number; rearAxle: number; track: number }): [number, number][] => [
  [frontAxle, -track],
  [frontAxle, track],
  [rearAxle, -track],
  [rearAxle, track],
]

const carKind = (model: ModelName, cruise: number): VehicleKind => ({
  model,
  ...CAR,
  wheelWidth: 0.19,
  wheelModel: 'roadWheel',
  wheelSpots: fourWheels(CAR),
  cruise,
  kerbShift: 0,
})

const kinds = {
  familyCar: carKind('familyCar', 5.4),
  holidayCar: carKind('holidayCar', 5),
  taxi: carKind('taxi', 5.8),
  van: { model: 'van', ...VAN, wheelWidth: 0.22, wheelModel: 'roadWheel', wheelSpots: fourWheels(VAN), cruise: 5, kerbShift: 0 },
  bus: { model: 'bus', ...BUS, wheelWidth: 0.28, wheelModel: 'roadWheel', wheelSpots: fourWheels(BUS), cruise: 4.6, kerbShift: 0 },
  tukTuk: {
    model: 'tukTuk',
    ...TUK_TUK,
    wheelWidth: 0.13,
    wheelModel: 'roadWheel',
    wheelSpots: [
      [TUK_TUK.frontAxle, 0],
      [TUK_TUK.rearAxle, -TUK_TUK.track],
      [TUK_TUK.rearAxle, TUK_TUK.track],
    ],
    cruise: 4.4,
    kerbShift: 0,
  },
  scooter: {
    model: 'scooter',
    ...SCOOTER,
    wheelWidth: 0.1,
    wheelModel: 'roadWheel',
    wheelSpots: [
      [SCOOTER.frontAxle, 0],
      [SCOOTER.rearAxle, 0],
    ],
    cruise: 5.2,
    kerbShift: 0.15,
  },
  bicycle: {
    model: 'bicycle',
    ...BICYCLE,
    wheelWidth: 0.34,
    wheelModel: 'spokedWheel',
    wheelSpots: [
      [BICYCLE.frontAxle, 0],
      [BICYCLE.rearAxle, 0],
    ],
    cruise: 3.9,
    kerbShift: 0.45,
    isPedalled: true,
  },
} satisfies Record<string, VehicleKind>

const roster: { kind: VehicleKind; lane: number; share: number; color: string }[] = [
  { kind: kinds.tukTuk, lane: 0, share: 0.36, color: '#ffc21a' },
  { kind: kinds.bus, lane: 1, share: 0.3, color: '#ffffff' },
  { kind: kinds.scooter, lane: 0, share: 0.56, color: '#4fb3a5' },
  { kind: kinds.familyCar, lane: 1, share: 0.56, color: '#c8392e' },
  { kind: kinds.bicycle, lane: 0, share: 0.18, color: '#ffffff' },
  { kind: kinds.taxi, lane: 1, share: 0.76, color: '#ffffff' },
  { kind: kinds.van, lane: 0, share: 0.78, color: '#ffffff' },
  { kind: kinds.holidayCar, lane: 0, share: 0.93, color: '#7fb8c9' },
  { kind: kinds.tukTuk, lane: 1, share: 0.1, color: '#58a86a' },
  { kind: kinds.familyCar, lane: 0, share: 0.05, color: '#e9d9b0' },
  { kind: kinds.scooter, lane: 1, share: 0.92, color: '#e8643f' },
  { kind: kinds.familyCar, lane: 1, share: 0.42, color: '#2f5f8f' },
]

const ACCELERATION = 1.8
const BRAKING = 2.6
const FIRMEST_BRAKING = 5.5
const FOLLOWING_GAP = 1.1
const STOP_LINE_GAP = 0.7
const SPRAY_SPEED = 4.5

const front = new Vector3()
const rear = new Vector3()
const heading = new Vector3()
const spot = new Vector3()
const size = new Vector3()
const turned = new Quaternion()
const attitude = new Euler()
const pose = new Matrix4()
const part = new Matrix4()
const local = new Matrix4()
const upward = new Vector3(0, 1, 0)
const hip = new Vector3()
const knee = new Vector3()
const ankle = new Vector3()
const along = new Vector3()

interface Vehicle {
  kind: VehicleKind
  lane: Lane
  laneIndex: number
  threshold: number
  distance: number
  velocity: number
  rolled: number
  presence: number
  nod: number
  braking: number
  body: number
  wheels: number[]
  crank: number
  limbs: number[]
  halos: { light: number; side: number }[]
  tail: number
  pool: number
}

export function createRoadTraffic(fleet: RiversideFleet, lights: LightField, spray: Spray) {
  const lanes = routes.filter(({ kind }) => kind === 'road').map(({ points }) => createLane(points))
  if (lanes.length === 0) return { advance: () => undefined }
  const zebraCentres = lanes.map(lane => lane.nearestTo(crossing.x))
  const stopLines = zebraCentres.map(centre => centre - crossing.halfWidth - STOP_LINE_GAP)

  const vehicles: Vehicle[] = roster.map(({ kind, lane, share, color }, index) => {
    const laneIndex = lane % lanes.length
    return {
      kind,
      lane: lanes[laneIndex],
      laneIndex,
      threshold: (index + 0.4) / roster.length,
      distance: lanes[laneIndex].length * share,
      velocity: kind.cruise * 0.8,
      rolled: 0,
      presence: 0,
      nod: 0,
      braking: 0,
      body: fleet.add(kind.model, color),
      wheels: kind.wheelSpots.map(() => fleet.add(kind.wheelModel)),
      crank: kind.isPedalled ? fleet.add('pedalCrank') : -1,
      limbs: kind.isPedalled ? (['thigh', 'shin', 'thigh', 'shin'] as const).map(name => fleet.add(name)) : [],
      halos: (kind.headlight.z > 0 ? [-kind.headlight.z, kind.headlight.z] : [0]).map(side => ({ side, light: lights.add({ color: '#ffe0a6', size: 1.4 }) })),
      tail: lights.add({ color: '#ff2a18', size: 0.9 }),
      pool: lights.add({ color: '#ffd590', size: 3.4, isPool: true, stretch: 1.9 }),
    }
  })

  const zebraGap = ({ kind, laneIndex }: Vehicle, distance: number) => Math.abs(distance - zebraCentres[laneIndex]) - crossing.halfWidth - kind.length / 2

  const isZebraOccupied = () => vehicles.some(vehicle => vehicle.presence > 0 && zebraGap(vehicle, vehicle.distance) < 0.1)

  function gapAhead(vehicle: Vehicle) {
    let nearest = Infinity
    for (const other of vehicles) {
      if (other === vehicle || other.lane !== vehicle.lane || other.presence < 0.05) continue
      const { length } = vehicle.lane
      const apart = (((other.distance - vehicle.distance) % length) + length) % length
      nearest = Math.min(nearest, apart - (other.kind.length + vehicle.kind.length) / 2)
    }
    return nearest
  }

  function findOpening(vehicle: Vehicle) {
    const { length } = vehicle.lane
    let widest = -Infinity
    for (let candidate = 0; candidate < 22; candidate++) {
      const distance = ((candidate + 0.5) / 22) * length
      let room = Math.min(Math.min(distance, length - distance) * 0.5, zebraGap(vehicle, distance))
      for (const other of vehicles) {
        if (other === vehicle || other.lane !== vehicle.lane || other.presence < 0.05) continue
        room = Math.min(room, Math.abs(other.distance - distance) - (other.kind.length + vehicle.kind.length) / 2)
      }
      if (room > widest) {
        widest = room
        vehicle.distance = distance
      }
    }
  }

  function hide(vehicle: Vehicle) {
    for (const instance of [vehicle.body, vehicle.crank, vehicle.limbs[0], vehicle.limbs[1], vehicle.limbs[2], vehicle.limbs[3]]) {
      if (instance !== undefined && instance >= 0) fleet.mesh.setVisibleAt(instance, false)
    }
    for (const wheel of vehicle.wheels) fleet.mesh.setVisibleAt(wheel, false)
    for (const { light } of vehicle.halos) lights.set(light, 0, 0, 0, 0)
    lights.set(vehicle.tail, 0, 0, 0, 0)
    lights.set(vehicle.pool, 0, 0, 0, 0)
  }

  function show(vehicle: Vehicle) {
    fleet.mesh.setVisibleAt(vehicle.body, true)
    for (const wheel of vehicle.wheels) fleet.mesh.setVisibleAt(wheel, true)
    for (const limb of vehicle.limbs) fleet.mesh.setVisibleAt(limb, true)
    if (vehicle.crank >= 0) fleet.mesh.setVisibleAt(vehicle.crank, true)
  }

  function drive(vehicle: Vehicle, frameTime: number) {
    const { kind, lane, laneIndex } = vehicle
    const room = Math.max(0, gapAhead(vehicle) - FOLLOWING_GAP)
    let allowed = Math.min(kind.cruise, Math.sqrt(2 * BRAKING * room))
    const toLine = stopLines[laneIndex] - vehicle.distance - kind.length / 2
    const canStop = toLine > -0.3 && toLine > vehicle.velocity ** 2 / (2 * FIRMEST_BRAKING) - 0.05
    if (crossing.isTrafficStopping && canStop) allowed = Math.min(allowed, Math.sqrt(2 * BRAKING * Math.max(0, toLine)))
    const before = vehicle.velocity
    vehicle.velocity = Math.min(allowed, vehicle.velocity + ACCELERATION * frameTime)
    if (vehicle.velocity < 0.03) vehicle.velocity = 0
    const pull = frameTime > 0 ? (vehicle.velocity - before) / frameTime : 0
    vehicle.nod = MathUtils.damp(vehicle.nod, MathUtils.clamp(pull, -3, 2) * 0.006, 6, frameTime)
    vehicle.braking = MathUtils.damp(vehicle.braking, pull < -0.35 || vehicle.velocity === 0 ? 1 : 0, 12, frameTime)
    const step = vehicle.velocity * frameTime
    vehicle.distance += step
    vehicle.rolled += step
    if (vehicle.distance > lane.length) vehicle.distance -= lane.length
  }

  function poseLimb(instance: number, from: Vector3, to: Vector3) {
    along.subVectors(to, from)
    const reach = along.length()
    turned.setFromUnitVectors(upward, along.divideScalar(reach))
    local.compose(from, turned, size.set(1, reach, 1))
    fleet.mesh.setMatrixAt(instance, part.multiplyMatrices(pose, local))
  }

  function pedal(vehicle: Vehicle) {
    const { crank, crankLength, legSpread, thigh, shin } = BICYCLE
    const angle = -vehicle.rolled / 0.92
    local.makeRotationZ(angle).setPosition(crank)
    fleet.mesh.setMatrixAt(vehicle.crank, part.multiplyMatrices(pose, local))
    for (let leg = 0; leg < 2; leg++) {
      const side = leg === 0 ? -1 : 1
      hip.copy(BICYCLE.hip).setZ(side * legSpread * 0.8)
      ankle.set(crank.x + side * Math.cos(angle) * crankLength - 0.02, crank.y + side * Math.sin(angle) * crankLength + 0.05, side * legSpread)
      const reach = Math.min(hip.distanceTo(ankle), thigh + shin - 0.002)
      const share = (reach * reach + thigh * thigh - shin * shin) / (2 * reach)
      const bend = Math.sqrt(Math.max(0, thigh * thigh - share * share))
      along.subVectors(ankle, hip).divideScalar(reach)
      knee.set(hip.x + along.x * share - along.y * bend, hip.y + along.y * share + along.x * bend, side * legSpread)
      poseLimb(vehicle.limbs[leg * 2], hip, knee)
      poseLimb(vehicle.limbs[leg * 2 + 1], knee, ankle)
    }
  }

  function placeVehicle(vehicle: Vehicle, index: number) {
    const { kind, lane } = vehicle
    lane.pointAt(vehicle.distance + kind.frontAxle, front)
    lane.pointAt(vehicle.distance + kind.rearAxle, rear)
    heading.subVectors(front, rear).normalize()
    const scale = Math.max(0.0001, edgeScale(vehicle.distance, lane.length, kind.length / 2) * vehicle.presence)
    const turn = Math.atan2(-heading.z, heading.x)
    const centering = kind.rearAxle / (kind.rearAxle - kind.frontAxle)
    spot.lerpVectors(rear, front, centering)
    spot.x -= heading.z * kind.kerbShift
    spot.z += heading.x * kind.kerbShift
    turned.setFromEuler(attitude.set(0, turn, Math.asin(heading.y) + vehicle.nod, 'YZX'))
    pose.compose(spot, turned, size.setScalar(scale))
    fleet.mesh.setMatrixAt(vehicle.body, pose)
    fleet.brake(vehicle.body, vehicle.braking)

    const spin = -vehicle.rolled / kind.wheelRadius
    kind.wheelSpots.forEach(([x, z], wheel) => {
      local.makeRotationZ(spin).scale(size.set(kind.wheelRadius, kind.wheelRadius, kind.wheelWidth)).setPosition(x, kind.wheelRadius, z)
      fleet.mesh.setMatrixAt(vehicle.wheels[wheel], part.multiplyMatrices(pose, local))
    })
    if (kind.isPedalled) pedal(vehicle)

    const { headlight, length } = kind
    const lampReach = (headlight.x + 0.12) * scale
    for (const { light, side } of vehicle.halos) {
      const aside = side * scale
      lights.set(light, spot.x + heading.x * lampReach - heading.z * aside, spot.y + headlight.y * scale, spot.z + heading.z * lampReach + heading.x * aside, scale)
    }
    lights.set(vehicle.tail, spot.x - heading.x * length * 0.5 * scale, spot.y + headlight.y * scale, spot.z - heading.z * length * 0.5 * scale, scale * (0.5 + vehicle.braking * 0.5))
    const throwLength = length * 0.5 + 2.6
    lights.set(vehicle.pool, spot.x + heading.x * throwLength * scale, spot.y + 0.05, spot.z + heading.z * throwLength * scale, scale * 0.9, turn)

    const reach = kind.rearAxle
    spray.emit(
      index,
      spot.x + heading.x * reach * scale,
      spot.y,
      spot.z + heading.z * reach * scale,
      heading.x,
      heading.z,
      kind.wheelSpots.length > 2 ? Math.abs(kind.wheelSpots[kind.wheelSpots.length - 1][1]) : 0.05,
      scale * MathUtils.smoothstep(vehicle.velocity, 0.6, SPRAY_SPEED) * (length > 4 ? 1 : 0.7)
    )
  }

  return {
    advance(frameTime: number, traffic: number) {
      advanceCrossing(frameTime, isZebraOccupied())
      vehicles.forEach((vehicle, index) => {
        const isOut = traffic > vehicle.threshold
        const wasHidden = vehicle.presence < 0.01
        if (isOut && wasHidden && gapAhead(vehicle) < FOLLOWING_GAP) findOpening(vehicle)
        vehicle.presence = MathUtils.damp(vehicle.presence, isOut ? 1 : 0, 4, frameTime)
        if (vehicle.presence < 0.01) {
          vehicle.presence = 0
          hide(vehicle)
          spray.emit(index, 0, -100, 0, 1, 0, 0, 0)
          return
        }
        if (wasHidden) show(vehicle)
        drive(vehicle, frameTime)
        placeVehicle(vehicle, index)
      })
    },
  }
}

export const VEHICLE_COUNT = roster.length
