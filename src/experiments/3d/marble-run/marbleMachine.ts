import type { RapierContext, RapierRigidBody } from '@react-three/rapier'
import { Quaternion, Vector3 } from 'three'
import { createCourseSurfaces, isOverTray, railFrames, trayFloorHeight } from './course'
import { BASE_CENTER_DEPTH, BASE_RADIUS, EARTH_GRAVITY, MARBLE_RADIUS, MAXIMUM_MARBLES, WHEEL } from './dimensions'

export const STEP_DURATION = 1 / 200

const ROLLING_LOSS = 0.27
const TRAY_LOSS = 0.9
const TRAY_HEIGHT = 1.1
const CUP_REACH = 0.44
const CUP_ENTRY_ANGLE = 0.14
const CUP_SETTLING_RATE = 9
const STALL_DISTANCE = 0.2
const STALL_SECONDS = 4
const RESIZE_RATE = 5
const FALL_LIMIT = -0.05
const DROP_HEIGHT = 0.55
const FULL_TURN = Math.PI * 2
const OPENING_CUP_SHARE = 3

type MarblePhase = 'absent' | 'rolling' | 'riding' | 'leaving' | 'escaped'

export interface Marble {
  body: RapierRigidBody
  phase: MarblePhase
  size: number
  previousSize: number
  position: Vector3
  previousPosition: Vector3
  rotation: Quaternion
  previousRotation: Quaternion
  velocity: Vector3
  cupIndex: number
  cupOffset: Vector3
  stallAnchor: Vector3
  stallSeconds: number
  isInTray: boolean
}

export interface MarbleMachine {
  marbles: readonly Marble[]
  wheelAngle: number
  previousWheelAngle: number
  setGravity: (gravity: number) => void
  setMarbleCount: (count: number) => void
  step: () => void
  dispose: () => void
}

type RapierModule = RapierContext['rapier']
type World = InstanceType<RapierModule['World']>

function createCourseColliders(rapier: RapierModule, world: World) {
  const course = world.createRigidBody(rapier.RigidBodyDesc.fixed())
  for (const { positions, indices } of createCourseSurfaces()) {
    world.createCollider(
      rapier.ColliderDesc.trimesh(
        positions,
        indices,
        rapier.TriMeshFlags.FIX_INTERNAL_EDGES | rapier.TriMeshFlags.ORIENTED
      )
        .setFriction(0.8)
        .setRestitution(0.12),
      course
    )
  }
  world.createCollider(
    rapier.ColliderDesc.cylinder(0.2, BASE_RADIUS).setTranslation(0, -0.2, BASE_CENTER_DEPTH).setFriction(0.6),
    course
  )
}

function createMarble(rapier: RapierModule, world: World): Marble {
  const body = world.createRigidBody(
    rapier.RigidBodyDesc.dynamic().setCcdEnabled(true).setCanSleep(false).setEnabled(false)
  )
  world.createCollider(
    rapier.ColliderDesc.ball(MARBLE_RADIUS).setFriction(0.1).setRestitution(0.3).setDensity(2.5),
    body
  )
  return {
    body,
    phase: 'absent',
    size: 0,
    previousSize: 0,
    position: new Vector3(),
    previousPosition: new Vector3(),
    rotation: new Quaternion(),
    previousRotation: new Quaternion(),
    velocity: new Vector3(),
    cupIndex: -1,
    cupOffset: new Vector3(),
    stallAnchor: new Vector3(),
    stallSeconds: 0,
    isInTray: false,
  }
}

export function createMarbleMachine(rapier: RapierModule): MarbleMachine {
  const world = new rapier.World({ x: 0, y: -EARTH_GRAVITY, z: 0 })
  world.timestep = STEP_DURATION
  createCourseColliders(rapier, world)
  const marbles = Array.from({ length: MAXIMUM_MARBLES }, () => createMarble(rapier, world))
  const cupRiders: (Marble | null)[] = Array.from({ length: WHEEL.cupCount }, () => null)
  const cupPosition = new Vector3()
  const wheelSpeed = WHEEL.rimSpeed / WHEEL.carryRadius
  let gravityStrength = EARTH_GRAVITY
  let requestedCount = 0
  let hasOpened = false
  let dropTurn = 0

  const cupAngle = (cupIndex: number) => {
    const angle = machine.wheelAngle + (cupIndex / WHEEL.cupCount) * FULL_TURN
    return ((angle % FULL_TURN) + FULL_TURN) % FULL_TURN
  }

  const placeCup = (angle: number) =>
    cupPosition.set(
      WHEEL.x + Math.sin(angle) * WHEEL.carryRadius,
      WHEEL.y - Math.cos(angle) * WHEEL.carryRadius,
      WHEEL.z
    )

  const applyLoss = ({ body, isInTray }: Marble) => {
    const loss = (isInTray ? TRAY_LOSS : ROLLING_LOSS) * Math.sqrt(gravityStrength / EARTH_GRAVITY)
    body.setLinearDamping(loss)
    body.setAngularDamping(loss)
  }

  const settleInterpolation = (marble: Marble) => {
    marble.previousPosition.copy(marble.position)
    marble.previousRotation.copy(marble.rotation)
  }

  const startRolling = (marble: Marble, position: Vector3) => {
    marble.body.setEnabled(true)
    marble.body.setBodyType(rapier.RigidBodyType.Dynamic, true)
    marble.body.setTranslation(position, true)
    marble.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
    marble.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
    marble.position.copy(position)
    marble.phase = 'rolling'
    marble.stallAnchor.copy(position)
    marble.stallSeconds = 0
    settleInterpolation(marble)
  }

  const boardCup = (marble: Marble, cupIndex: number) => {
    placeCup(cupAngle(cupIndex))
    marble.body.setEnabled(true)
    marble.body.setBodyType(rapier.RigidBodyType.KinematicPositionBased, true)
    marble.phase = 'riding'
    marble.cupIndex = cupIndex
    marble.cupOffset.copy(marble.position).sub(cupPosition)
    cupRiders[cupIndex] = marble
  }

  const leaveCup = (marble: Marble) => {
    if (marble.cupIndex >= 0) cupRiders[marble.cupIndex] = null
    marble.cupIndex = -1
  }

  const dropIntoTray = (marble: Marble) => {
    const angle = dropTurn * 2.4
    const reach = 0.45 + (dropTurn % 3) * 0.4
    dropTurn += 1
    const x = Math.cos(angle) * reach
    const z = WHEEL.z + 1.9 + Math.sin(angle) * reach
    startRolling(marble, cupPosition.set(x, trayFloorHeight(x, z) + MARBLE_RADIUS + DROP_HEIGHT, z))
  }

  const openWithMarbles = (count: number) => {
    const cupMarbles = Math.floor(count / OPENING_CUP_SHARE)
    const railMarbles = count - cupMarbles
    for (let index = 0; index < count; index++) {
      const marble = marbles[index]
      marble.size = 1
      marble.previousSize = 1
      if (index % OPENING_CUP_SHARE === OPENING_CUP_SHARE - 1) {
        const cupIndex = 2 + Math.floor(index / OPENING_CUP_SHARE)
        marble.position.copy(placeCup(cupAngle(cupIndex)))
        marble.body.setTranslation(marble.position, true)
        boardCup(marble, cupIndex)
        settleInterpolation(marble)
      } else {
        const place = index - Math.floor(index / OPENING_CUP_SHARE)
        const frame = railFrames[Math.floor(((place + 0.5) / railMarbles) * (railFrames.length - 1))]
        startRolling(marble, frame.position)
        marble.body.setLinvel(marble.velocity.copy(frame.tangent), true)
      }
    }
  }

  const rideWheel = (marble: Marble) => {
    const angle = cupAngle(marble.cupIndex)
    placeCup(angle)
    marble.cupOffset.multiplyScalar(Math.exp(-CUP_SETTLING_RATE * STEP_DURATION))
    if (angle >= Math.PI + WHEEL.releaseAngle && angle < Math.PI * 1.5) {
      const { x, y, z } = marble.body.translation()
      leaveCup(marble)
      startRolling(marble, cupPosition.set(x, y, z))
      marble.body.setLinvel(
        marble.velocity.set(Math.cos(angle) * WHEEL.rimSpeed, Math.sin(angle) * WHEEL.rimSpeed, 0),
        true
      )
      marble.body.setAngvel({ x: 0, y: 0, z: WHEEL.rimSpeed / MARBLE_RADIUS }, true)
      return
    }
    marble.body.setNextKinematicTranslation(cupPosition.add(marble.cupOffset))
  }

  const collectWaitingMarbles = () => {
    for (let cupIndex = 0; cupIndex < WHEEL.cupCount; cupIndex++) {
      if (cupRiders[cupIndex]) continue
      const angle = cupAngle(cupIndex)
      if (angle > CUP_ENTRY_ANGLE && angle < FULL_TURN - CUP_ENTRY_ANGLE) continue
      placeCup(angle)
      let nearest: Marble | null = null
      let nearestDistance = CUP_REACH
      for (const marble of marbles) {
        if (marble.phase !== 'rolling') continue
        const distance = marble.position.distanceTo(cupPosition)
        if (distance < nearestDistance) {
          nearest = marble
          nearestDistance = distance
        }
      }
      if (nearest) boardCup(nearest, cupIndex)
    }
  }

  const watchForTrouble = (marble: Marble) => {
    const { x, y, z } = marble.position
    const isInTray = y < TRAY_HEIGHT && isOverTray(x, z)
    if (isInTray !== marble.isInTray) {
      marble.isInTray = isInTray
      applyLoss(marble)
    }
    if (isInTray || marble.position.distanceTo(marble.stallAnchor) > STALL_DISTANCE) {
      marble.stallAnchor.copy(marble.position)
      marble.stallSeconds = 0
    } else {
      marble.stallSeconds += STEP_DURATION * Math.sqrt(gravityStrength / EARTH_GRAVITY)
    }
    if (y < FALL_LIMIT || marble.stallSeconds > STALL_SECONDS) marble.phase = 'escaped'
  }

  const resize = (marble: Marble) => {
    const isShrinking = marble.phase === 'leaving' || marble.phase === 'escaped'
    const change = STEP_DURATION * RESIZE_RATE * (isShrinking ? -1 : 1)
    marble.size = Math.min(1, Math.max(0, marble.size + change))
    if (!isShrinking || marble.size > 0) return
    if (marble.phase === 'escaped') {
      dropIntoTray(marble)
      return
    }
    leaveCup(marble)
    marble.body.setEnabled(false)
    marble.phase = 'absent'
  }

  const readPose = (marble: Marble) => {
    const translation = marble.body.translation()
    const rotation = marble.body.rotation()
    marble.position.set(translation.x, translation.y, translation.z)
    marble.rotation.set(rotation.x, rotation.y, rotation.z, rotation.w)
    marble.velocity
      .copy(marble.position)
      .sub(marble.previousPosition)
      .multiplyScalar(1 / STEP_DURATION)
  }

  const machine: MarbleMachine = {
    marbles,
    wheelAngle: 0,
    previousWheelAngle: 0,

    setGravity: gravity => {
      gravityStrength = gravity
      world.gravity.y = -gravity
      marbles.forEach(applyLoss)
    },

    setMarbleCount: count => {
      if (!hasOpened) {
        hasOpened = true
        requestedCount = count
        openWithMarbles(count)
        return
      }
      for (let index = requestedCount; index < count; index++) {
        const marble = marbles[index]
        if (marble.phase === 'leaving') marble.phase = marble.cupIndex >= 0 ? 'riding' : 'rolling'
        else if (marble.phase === 'absent') dropIntoTray(marble)
      }
      for (let index = count; index < requestedCount; index++) {
        if (marbles[index].phase !== 'absent') marbles[index].phase = 'leaving'
      }
      requestedCount = count
    },

    step: () => {
      machine.previousWheelAngle = machine.wheelAngle
      machine.wheelAngle += wheelSpeed * STEP_DURATION
      for (const marble of marbles) {
        marble.previousPosition.copy(marble.position)
        marble.previousRotation.copy(marble.rotation)
        marble.previousSize = marble.size
        if (marble.cupIndex >= 0) rideWheel(marble)
      }
      collectWaitingMarbles()
      world.step()
      for (const marble of marbles) {
        if (marble.phase === 'absent') continue
        readPose(marble)
        if (marble.phase === 'rolling') watchForTrouble(marble)
        resize(marble)
      }
    },

    dispose: () => world.free(),
  }

  return machine
}

