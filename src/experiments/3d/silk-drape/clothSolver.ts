import type { BakedField } from './bakedField'
import {
  BEND_LINKS,
  BROAD_BEND_LINKS,
  SHEAR_LINKS,
  STRETCH_LIMIT_LINKS,
  STRUCTURAL_LINKS,
  projectLinks,
} from './clothConstraints'
import { CLOTH_POINTS, CLOTH_SIZE, CLOTH_SPACING, CLOTH_THICKNESS } from './clothGrid'
import type { FabricPhysics } from './fabrics'
import { createSelfContacts } from './selfContacts'

const POINT_COUNT = CLOTH_POINTS * CLOTH_POINTS
export const SUBSTEP_TIME = 1 / 480
const MAX_SPEED = 7
const MAX_TRAVEL = MAX_SPEED * SUBSTEP_TIME
const DROP_CLEARANCE = 0.22
const HOME_TURN = 0.5
const HOME_OFFSET_X = 0.3
const HOME_OFFSET_Z = 0.16
const LIFT_SECONDS = 1.15
const HOLD_SECONDS = 0.12
const GRAB_RINGS = 3
const GRAB_SPEED = 5
const STRETCH_PROBE_RINGS = [4, 6, 12, 24]
const COMFORTABLE_STRETCH = 1.04
const GREATEST_STRETCH = 1.14
const TORN_FROM_HAND = 1.7
const SNAG_SHARE = 0.62
const CALM_SPEED = 0.12
const SLEEP_SPEED = 0.012
const SLEEP_SECONDS = 0.6
const ROOM_RADIUS = 5
const WIND_SPEED = 4.3

export interface ClothSolver {
  positions: Float32Array
  advance: (substeps: number) => void
  setField: (field: BakedField, top: number) => void
  setFabric: (fabric: FabricPhysics) => void
  setWind: (strength: number) => void
  placeAtHome: () => void
  liftHome: () => void
  grab: (point: number) => void
  moveGrab: (x: number, y: number, z: number) => void
  release: () => void
  isAsleep: () => boolean
}

function squaredGap(positions: Float32Array, first: number, second: number) {
  const gapX = positions[second] - positions[first]
  const gapY = positions[second + 1] - positions[first + 1]
  const gapZ = positions[second + 2] - positions[first + 2]
  return gapX * gapX + gapY * gapY + gapZ * gapZ
}

export function createClothSolver(initialFabric: FabricPhysics): ClothSolver {
  const positions = new Float32Array(POINT_COUNT * 3)
  const previous = new Float32Array(POINT_COUNT * 3)
  const velocities = new Float32Array(POINT_COUNT * 3)
  const frameStart = new Float32Array(POINT_COUNT * 3)
  const normals = new Float32Array(POINT_COUNT * 3)
  const home = new Float32Array(POINT_COUNT * 3)
  const liftStart = new Float32Array(POINT_COUNT * 3)
  const inverseMasses = new Float32Array(POINT_COUNT).fill(1)
  const windPush = new Float32Array(POINT_COUNT)
  const clearances = new Float32Array(POINT_COUNT)
  const contactNormal = new Float32Array(3)
  const selfContacts = createSelfContacts()

  const grabbedPoints: number[] = []
  const grabbedOffsets: number[] = []
  const grabAnchor = [0, 0, 0]
  const grabTarget = [0, 0, 0]
  let grabCentre = -1
  let worstStretch = 1

  let fabric = initialFabric
  let field: BakedField | null = null
  let formTop = 2.2
  let windStrength = 0
  let clock = 0
  let calmSeconds = 0
  let isSleeping = false
  let liftProgress = -1

  const wake = () => {
    isSleeping = false
    calmSeconds = 0
  }

  const layOutHome = () => {
    const cosine = Math.cos(HOME_TURN)
    const sine = Math.sin(HOME_TURN)
    for (let row = 0; row < CLOTH_POINTS; row++) {
      for (let column = 0; column < CLOTH_POINTS; column++) {
        const across = column * CLOTH_SPACING - CLOTH_SIZE / 2
        const along = row * CLOTH_SPACING - CLOTH_SIZE / 2
        const offset = (row * CLOTH_POINTS + column) * 3
        const ripple =
          0.03 * Math.sin(across * 2.3 + along * 1.1) + 0.02 * Math.sin(along * 3.7 - across * 1.9 + 0.8)
        home[offset] = across * cosine - along * sine + HOME_OFFSET_X
        home[offset + 1] = formTop + DROP_CLEARANCE + ripple
        home[offset + 2] = across * sine + along * cosine + HOME_OFFSET_Z
      }
    }
  }

  const placeAtHome = () => {
    layOutHome()
    positions.set(home)
    previous.set(home)
    velocities.fill(0)
    clearances.fill(0)
    liftProgress = -1
    wake()
  }

  const release = () => {
    for (const point of grabbedPoints) inverseMasses[point] = 1
    grabbedPoints.length = 0
    grabbedOffsets.length = 0
    grabCentre = -1
    wake()
  }

  const liftHome = () => {
    release()
    layOutHome()
    liftStart.set(positions)
    liftProgress = 0
  }

  const advanceLift = (elapsed: number) => {
    liftProgress += elapsed
    const share = Math.min(liftProgress / LIFT_SECONDS, 1)
    for (let row = 0; row < CLOTH_POINTS; row++) {
      for (let column = 0; column < CLOTH_POINTS; column++) {
        const reach =
          Math.hypot(column - (CLOTH_POINTS - 1) / 2, row - (CLOTH_POINTS - 1) / 2) / (CLOTH_POINTS * 0.71)
        const localShare = Math.min(Math.max(share * 1.35 - reach * 0.35, 0), 1)
        const eased = localShare * localShare * localShare * (localShare * (localShare * 6 - 15) + 10)
        const offset = (row * CLOTH_POINTS + column) * 3
        for (let axis = 0; axis < 3; axis++) {
          const index = offset + axis
          positions[index] = liftStart[index] + (home[index] - liftStart[index]) * eased
        }
      }
    }
    if (liftProgress >= LIFT_SECONDS + HOLD_SECONDS) placeAtHome()
  }

  const refreshNormalsAndWind = () => {
    const last = CLOTH_POINTS - 1
    const gustClock = clock * 1.7
    const heading = 0.5 + 0.5 * Math.sin(clock * 0.47)
    const headingX = Math.cos(heading)
    const headingZ = -Math.sin(heading)
    for (let row = 0; row < CLOTH_POINTS; row++) {
      const rowBefore = Math.max(row - 1, 0) * CLOTH_POINTS
      const rowAfter = Math.min(row + 1, last) * CLOTH_POINTS
      for (let column = 0; column < CLOTH_POINTS; column++) {
        const west = (row * CLOTH_POINTS + Math.max(column - 1, 0)) * 3
        const east = (row * CLOTH_POINTS + Math.min(column + 1, last)) * 3
        const north = (rowBefore + column) * 3
        const south = (rowAfter + column) * 3
        const acrossX = positions[east] - positions[west]
        const acrossY = positions[east + 1] - positions[west + 1]
        const acrossZ = positions[east + 2] - positions[west + 2]
        const alongX = positions[south] - positions[north]
        const alongY = positions[south + 1] - positions[north + 1]
        const alongZ = positions[south + 2] - positions[north + 2]
        const normalX = alongY * acrossZ - alongZ * acrossY
        const normalY = alongZ * acrossX - alongX * acrossZ
        const normalZ = alongX * acrossY - alongY * acrossX
        const length = Math.sqrt(normalX * normalX + normalY * normalY + normalZ * normalZ) + 1e-12
        const point = row * CLOTH_POINTS + column
        const offset = point * 3
        normals[offset] = normalX / length
        normals[offset + 1] = normalY / length
        normals[offset + 2] = normalZ / length
        if (windStrength <= 0) {
          windPush[point] = 0
          continue
        }
        const x = positions[offset]
        const y = positions[offset + 1]
        const z = positions[offset + 2]
        const downwind = x * headingX + z * headingZ
        const gust =
          0.5 +
          0.55 * Math.sin(gustClock * 1.3 - downwind * 1.6 + Math.sin(z * 1.7 + clock * 0.9)) +
          0.35 * Math.sin(gustClock * 2.9 - downwind * 3.1 + y * 2.2)
        const nearFloor = Math.min(0.25 + y * 1.1, 1)
        const speed = windStrength * WIND_SPEED * gust * nearFloor
        const lift = speed * (0.16 + 0.22 * Math.sin(gustClock * 0.8 + x * 1.1 - z * 1.6))
        windPush[point] =
          (headingX * speed * normalX + lift * normalY + headingZ * speed * normalZ) / length
      }
    }
  }

  const integrate = () => {
    const air = 1 - Math.exp(-fabric.airGrip * SUBSTEP_TIME)
    const calmDrag = calmSeconds > 0 ? Math.min(calmSeconds * 5, 14) : 0
    const keep = Math.exp(-(fabric.drag + calmDrag) * SUBSTEP_TIME)
    for (let point = 0; point < POINT_COUNT; point++) {
      const x = point * 3
      const y = x + 1
      const z = x + 2
      previous[x] = positions[x]
      previous[y] = positions[y]
      previous[z] = positions[z]
      if (inverseMasses[point] === 0) continue
      const through = velocities[x] * normals[x] + velocities[y] * normals[y] + velocities[z] * normals[z]
      const push = (windPush[point] - through) * air
      const speedX = (velocities[x] + normals[x] * push) * keep
      const speedY = (velocities[y] + normals[y] * push) * keep - fabric.gravity * SUBSTEP_TIME
      const speedZ = (velocities[z] + normals[z] * push) * keep
      const speed = Math.sqrt(speedX * speedX + speedY * speedY + speedZ * speedZ)
      const travel = speed > MAX_SPEED ? (MAX_SPEED / speed) * SUBSTEP_TIME : SUBSTEP_TIME
      positions[x] += speedX * travel
      positions[y] += speedY * travel
      positions[z] += speedZ * travel
    }
  }

  const probeStretch = (probe: number, rings: number) => {
    const centre = grabCentre * 3
    const offset = probe * 3
    const distance = Math.hypot(
      positions[offset] - positions[centre],
      positions[offset + 1] - positions[centre + 1],
      positions[offset + 2] - positions[centre + 2],
    )
    return distance / (rings * CLOTH_SPACING)
  }

  const followHand = () => {
    const row = Math.floor(grabCentre / CLOTH_POINTS)
    const column = grabCentre % CLOTH_POINTS
    let stretch = Math.max(worstStretch * SNAG_SHARE, 1)
    let tightestProbe = -1
    for (const rings of STRETCH_PROBE_RINGS) {
      for (let side = 0; side < 4; side++) {
        const probeRow = row + (side === 0 ? rings : side === 1 ? -rings : 0)
        const probeColumn = column + (side === 2 ? rings : side === 3 ? -rings : 0)
        if (probeRow < 0 || probeColumn < 0 || probeRow >= CLOTH_POINTS || probeColumn >= CLOTH_POINTS) continue
        const probe = probeRow * CLOTH_POINTS + probeColumn
        const probed = probeStretch(probe, rings)
        if (probed > stretch) {
          stretch = probed
          tightestProbe = probe
        }
      }
    }
    const freedom = Math.min(
      Math.max((GREATEST_STRETCH - stretch) / (GREATEST_STRETCH - COMFORTABLE_STRETCH), 0),
      1,
    )
    const reach = GRAB_SPEED * SUBSTEP_TIME
    const gap = Math.hypot(
      grabTarget[0] - grabAnchor[0],
      grabTarget[1] - grabAnchor[1],
      grabTarget[2] - grabAnchor[2],
    )
    const follow = gap > 1e-6 ? (Math.min(gap * 0.06, reach) * freedom) / gap : 0
    const retreat = tightestProbe >= 0 && stretch > GREATEST_STRETCH ? Math.min((stretch - GREATEST_STRETCH) * 0.05, 0.05) : 0
    for (let axis = 0; axis < 3; axis++) {
      grabAnchor[axis] += (grabTarget[axis] - grabAnchor[axis]) * follow
      if (retreat > 0) grabAnchor[axis] += (positions[tightestProbe * 3 + axis] - grabAnchor[axis]) * retreat
    }
    return stretch
  }

  const pullGrabbed = () => {
    if (grabCentre < 0) return
    if (followHand() > TORN_FROM_HAND) {
      release()
      return
    }
    grabAnchor[1] = Math.max(grabAnchor[1], CLOTH_THICKNESS)
    if (field) {
      const distance = field.sampleWithNormal(grabAnchor[0], grabAnchor[1], grabAnchor[2], contactNormal)
      if (distance < CLOTH_THICKNESS * 2) {
        for (let axis = 0; axis < 3; axis++) {
          grabAnchor[axis] += contactNormal[axis] * (CLOTH_THICKNESS * 2 - distance)
        }
      }
    }
    for (let index = 0; index < grabbedPoints.length; index++) {
      const offset = grabbedPoints[index] * 3
      for (let axis = 0; axis < 3; axis++) {
        const wantedPosition = grabAnchor[axis] + grabbedOffsets[index * 3 + axis]
        const move = wantedPosition - positions[offset + axis]
        positions[offset + axis] += Math.min(Math.max(move, -MAX_TRAVEL), MAX_TRAVEL)
      }
    }
  }

  const resolveContacts = () => {
    if (!field) return
    for (let point = 0; point < POINT_COUNT; point++) {
      const x = point * 3
      const y = x + 1
      const z = x + 2
      const moveX = positions[x] - previous[x]
      const moveY = positions[y] - previous[y]
      const moveZ = positions[z] - previous[z]
      clearances[point] -= Math.sqrt(moveX * moveX + moveY * moveY + moveZ * moveZ)
      if (clearances[point] <= CLOTH_THICKNESS) {
        const distance = field.sampleWithNormal(positions[x], positions[y], positions[z], contactNormal)
        clearances[point] = distance
        const depth = CLOTH_THICKNESS - distance
        if (depth > 0) {
          const normalX = contactNormal[0]
          const normalY = contactNormal[1]
          const normalZ = contactNormal[2]
          positions[x] += normalX * depth
          positions[y] += normalY * depth
          positions[z] += normalZ * depth
          applyFriction(x, normalX, normalY, normalZ, depth * fabric.formFriction)
          clearances[point] = CLOTH_THICKNESS
        }
      }
      if (positions[y] < CLOTH_THICKNESS) {
        const depth = CLOTH_THICKNESS - positions[y]
        positions[y] = CLOTH_THICKNESS
        applyFriction(x, 0, 1, 0, depth * fabric.floorFriction)
      }
    }
  }

  const applyFriction = (
    offset: number,
    normalX: number,
    normalY: number,
    normalZ: number,
    grip: number,
  ) => {
    const moveX = positions[offset] - previous[offset]
    const moveY = positions[offset + 1] - previous[offset + 1]
    const moveZ = positions[offset + 2] - previous[offset + 2]
    const along = moveX * normalX + moveY * normalY + moveZ * normalZ
    const slideX = moveX - normalX * along
    const slideY = moveY - normalY * along
    const slideZ = moveZ - normalZ * along
    const slide = Math.sqrt(slideX * slideX + slideY * slideY + slideZ * slideZ)
    if (slide < 1e-9) return
    const hold = Math.min(grip / slide, 1)
    positions[offset] -= slideX * hold
    positions[offset + 1] -= slideY * hold
    positions[offset + 2] -= slideZ * hold
  }

  const updateVelocities = () => {
    const limit = ROOM_RADIUS
    for (let index = 0; index < POINT_COUNT * 3; index++) {
      if (index % 3 !== 1) {
        if (positions[index] > limit) positions[index] = limit
        else if (positions[index] < -limit) positions[index] = -limit
      }
      velocities[index] = (positions[index] - previous[index]) / SUBSTEP_TIME
    }
  }

  const measureWorstStretch = () => {
    let longest = 0
    for (let row = 0; row < CLOTH_POINTS - 1; row++) {
      for (let column = 0; column < CLOTH_POINTS - 1; column++) {
        const point = (row * CLOTH_POINTS + column) * 3
        longest = Math.max(
          longest,
          squaredGap(positions, point, point + 3),
          squaredGap(positions, point, point + CLOTH_POINTS * 3),
        )
      }
    }
    return Math.sqrt(longest) / CLOTH_SPACING
  }

  const visibleSpeed = (elapsed: number) => {
    let travelSquared = 0
    for (let index = 0; index < POINT_COUNT * 3; index++) {
      const travel = positions[index] - frameStart[index]
      travelSquared += travel * travel
    }
    return Math.sqrt(travelSquared / POINT_COUNT) / elapsed
  }

  const projectFamily = (families: typeof STRUCTURAL_LINKS, compliance: number, isStretchLimit = false) => {
    const softness = compliance / (SUBSTEP_TIME * SUBSTEP_TIME)
    for (const family of families) {
      projectLinks(positions, inverseMasses, family, softness, isStretchLimit)
    }
  }

  const advance = (substeps: number) => {
    const elapsed = substeps * SUBSTEP_TIME
    clock += elapsed
    if (liftProgress >= 0) {
      advanceLift(elapsed)
      return
    }
    if (isSleeping) return
    refreshNormalsAndWind()
    selfContacts.findPairs(positions)
    frameStart.set(positions)
    if (grabCentre >= 0) worstStretch = measureWorstStretch()
    for (let substep = 0; substep < substeps; substep++) {
      integrate()
      pullGrabbed()
      if (substep % 2 === 0) projectFamily(BROAD_BEND_LINKS, fabric.broadBendCompliance)
      projectFamily(BEND_LINKS, fabric.bendCompliance)
      projectFamily(SHEAR_LINKS, fabric.shearCompliance)
      if (substep % 2 === 1) projectFamily(STRETCH_LIMIT_LINKS, 0, true)
      selfContacts.separate(positions, previous)
      projectFamily(STRUCTURAL_LINKS, 0)
      resolveContacts()
      updateVelocities()
    }
    const meanSpeed = visibleSpeed(elapsed)
    const isUndisturbed = windStrength <= 0 && grabCentre < 0
    calmSeconds = isUndisturbed && meanSpeed < CALM_SPEED ? calmSeconds + elapsed : 0
    isSleeping = calmSeconds > SLEEP_SECONDS && meanSpeed < SLEEP_SPEED
  }

  const grab = (point: number) => {
    release()
    if (liftProgress >= 0) return
    grabCentre = point
    const row = Math.floor(point / CLOTH_POINTS)
    const column = point % CLOTH_POINTS
    for (let axis = 0; axis < 3; axis++) {
      grabAnchor[axis] = positions[point * 3 + axis]
      grabTarget[axis] = grabAnchor[axis]
    }
    for (let rowStep = -GRAB_RINGS; rowStep <= GRAB_RINGS; rowStep++) {
      for (let columnStep = -GRAB_RINGS; columnStep <= GRAB_RINGS; columnStep++) {
        const nearRow = row + rowStep
        const nearColumn = column + columnStep
        if (Math.hypot(rowStep, columnStep) > GRAB_RINGS) continue
        if (nearRow < 0 || nearColumn < 0 || nearRow >= CLOTH_POINTS || nearColumn >= CLOTH_POINTS) continue
        const near = nearRow * CLOTH_POINTS + nearColumn
        inverseMasses[near] = 0
        grabbedPoints.push(near)
        for (let axis = 0; axis < 3; axis++) {
          grabbedOffsets.push(positions[near * 3 + axis] - grabAnchor[axis])
        }
      }
    }
  }

  return {
    positions,
    advance,
    setField: (nextField, top) => {
      field = nextField
      formTop = top
      clearances.fill(0)
      wake()
    },
    setFabric: nextFabric => {
      fabric = nextFabric
      wake()
    },
    setWind: strength => {
      windStrength = strength
      wake()
    },
    placeAtHome,
    liftHome,
    grab,
    moveGrab: (x, y, z) => {
      grabTarget[0] = x
      grabTarget[1] = y
      grabTarget[2] = z
    },
    release,
    isAsleep: () => isSleeping && liftProgress < 0,
  }
}
