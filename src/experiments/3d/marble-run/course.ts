import { MathUtils, Vector3 } from 'three'
import { EARTH_GRAVITY, MARBLE_RADIUS, RAIL_SPREAD_ANGLE, RAIL_WIRE_RADIUS, TRAY, WHEEL } from './dimensions'
import { revolveSurface, sweepSurface } from './sweep'
import type { ProfilePoint, SurfaceData, TrackFrame } from './sweep'

interface PlanSegment {
  length: number
  turn: number
  slope: number
}

const INTEGRATION_STEP = 0.02
const SAMPLES_PER_FRAME = 2
const EASING_LENGTH = 0.6
const DESIGN_SPEED_SQUARED = 4.4
const BANKING_SHARE = 0.85
const VERTICAL = new Vector3(0, 1, 0)

const FIRST_CURVE_RADIUS = 1.5
export const HELIX_RADIUS = 1.25
const HELIX_TURNS = 2.5

const arc = (radius: number, turn: number, slope: number): PlanSegment => ({
  length: radius * Math.abs(turn),
  turn,
  slope,
})
const straight = (length: number, slope: number): PlanSegment => ({ length, turn: 0, slope })

const RAIL_PLAN: readonly PlanSegment[] = [
  straight(1.9, 0.1),
  arc(FIRST_CURVE_RADIUS, Math.PI, 0.075),
  straight(0.2, 0.07),
  arc(1.8, -0.55, 0.075),
  arc(1.8, 1.1, 0.075),
  arc(1.8, -0.55, 0.075),
  straight(0.9, 0.08),
  arc(HELIX_RADIUS, Math.PI * 2 * HELIX_TURNS, 0.118),
  straight(4.55, 0.085),
]

function smooth(values: readonly number[], sampleSpan: number) {
  const half = Math.floor(sampleSpan / 2)
  return values.map((_, index) => {
    let total = 0
    for (let offset = -half; offset <= half; offset++) {
      total += values[Math.min(values.length - 1, Math.max(0, index + offset))]
    }
    return total / (half * 2 + 1)
  })
}

function tracePlan(plan: readonly PlanSegment[], start: Vector3, startHeading: number): TrackFrame[] {
  const samples = plan.flatMap(({ length, turn, slope }) => {
    const count = Math.round(length / INTEGRATION_STEP)
    return Array.from({ length: count }, () => ({ turn: turn / count, slope }))
  })
  const sampleSpan = Math.round(EASING_LENGTH / INTEGRATION_STEP)
  const turns = smooth(samples.map(({ turn }) => turn), sampleSpan)
  const slopes = smooth(samples.map(({ slope }) => slope), sampleSpan)
  const position = start.clone()
  let heading = startHeading
  const frames: TrackFrame[] = []
  turns.forEach((turn, index) => {
    if (index % SAMPLES_PER_FRAME === 0) {
      const tangent = new Vector3(Math.cos(heading), -slopes[index], -Math.sin(heading)).normalize()
      const levelSide = tangent.clone().cross(VERTICAL).normalize()
      const levelUp = levelSide.clone().cross(tangent)
      const curvature = turn / INTEGRATION_STEP
      const bank = Math.atan((curvature * DESIGN_SPEED_SQUARED) / EARTH_GRAVITY) * BANKING_SHARE
      frames.push({
        position: position.clone(),
        tangent,
        side: levelSide.clone().multiplyScalar(Math.cos(bank)).addScaledVector(levelUp, Math.sin(bank)),
        up: levelUp.clone().multiplyScalar(Math.cos(bank)).addScaledVector(levelSide, -Math.sin(bank)),
        distance: index * INTEGRATION_STEP,
      })
    }
    heading += turn
    position.x += Math.cos(heading) * INTEGRATION_STEP
    position.y -= slopes[index] * INTEGRATION_STEP
    position.z -= Math.sin(heading) * INTEGRATION_STEP
  })
  return frames
}

const releasePoint = new Vector3(
  WHEEL.x - Math.sin(WHEEL.releaseAngle) * WHEEL.carryRadius,
  WHEEL.y + Math.cos(WHEEL.releaseAngle) * WHEEL.carryRadius,
  WHEEL.z
)

const railStart = releasePoint.clone().add(new Vector3(0.35, 0.035, 0))
export const railFrames = tracePlan(RAIL_PLAN, railStart, Math.PI)
const railEnd = railFrames[railFrames.length - 1]

const contactSide = Math.sin(RAIL_SPREAD_ANGLE)
const contactUp = -Math.cos(RAIL_SPREAD_ANGLE)
const wireReach = MARBLE_RADIUS + RAIL_WIRE_RADIUS
export const RAIL_WIRE_CENTERS: readonly ProfilePoint[] = [
  [-contactSide * wireReach, contactUp * wireReach],
  [contactSide * wireReach, contactUp * wireReach],
]

const GROOVE_EDGE = 0.3
const grooveSlope = Math.tan(RAIL_SPREAD_ANGLE)
const grooveDepth = -MARBLE_RADIUS / Math.cos(RAIL_SPREAD_ANGLE)
const grooveEdgeHeight = grooveDepth + GROOVE_EDGE * grooveSlope
export const GUARD_WIRE_CENTER: ProfilePoint = [0.315, 0.06]
export const TIE_PATH: readonly ProfilePoint[] = [
  RAIL_WIRE_CENTERS[0],
  [-0.12, -0.285],
  [0, -0.32],
  [0.12, -0.285],
  [0.215, -0.19],
  [0.29, -0.07],
  GUARD_WIRE_CENTER,
]

const railColliderProfile: readonly ProfilePoint[] = [
  [-0.36, 0.6],
  [-GROOVE_EDGE, grooveEdgeHeight],
  [0, grooveDepth],
  [GROOVE_EDGE, grooveEdgeHeight],
  [0.36, 0.6],
]

export const FUNNEL = {
  rimRadius: 1.95,
  throatRadius: 0.49,
  throatLength: 0.34,
  steepness: 0.52,
  entryRadius: 1.55,
}

export const funnelCenter = new Vector3(
  railEnd.position.x,
  railEnd.position.y - 0.36,
  railEnd.position.z + FUNNEL.entryRadius
)

const funnelDepthAt = (radius: number) => FUNNEL.steepness * (1 / FUNNEL.rimRadius - 1 / radius)

export const funnelProfile: readonly ProfilePoint[] = Array.from({ length: 49 }, (_, index) => {
  const progress = index / 48
  const eased = 1 - (1 - progress) ** 1.6
  const radius = FUNNEL.rimRadius + (FUNNEL.throatRadius - FUNNEL.rimRadius) * eased
  return [radius, funnelDepthAt(radius)] as const
})

const funnelThroatHeight = funnelCenter.y + funnelDepthAt(FUNNEL.throatRadius)
export const funnelOutletHeight = funnelThroatHeight - FUNNEL.throatLength

const CHANNEL_RADIUS = 0.34
const CHANNEL_CENTER_HEIGHT = CHANNEL_RADIUS - MARBLE_RADIUS
const CHANNEL_THICKNESS = 0.045
const CHANNEL_HALF_ANGLE = 1.45

const channelArc = (radius: number, halfAngle: number, count: number): ProfilePoint[] =>
  Array.from({ length: count }, (_, index) => {
    const angle = -halfAngle + (index / (count - 1)) * halfAngle * 2
    return [Math.sin(angle) * radius, CHANNEL_CENTER_HEIGHT - Math.cos(angle) * radius] as const
  })

export const channelSolidProfile: readonly ProfilePoint[] = [
  ...channelArc(CHANNEL_RADIUS, CHANNEL_HALF_ANGLE, 25).reverse(),
  ...channelArc(CHANNEL_RADIUS + CHANNEL_THICKNESS, CHANNEL_HALF_ANGLE, 25),
].reverse()

const channelColliderProfile: readonly ProfilePoint[] = [
  [-CHANNEL_RADIUS - 0.03, 0.75],
  ...channelArc(CHANNEL_RADIUS, 1.4, 21),
  [CHANNEL_RADIUS + 0.03, 0.75],
]

const TURN_RADIUS = 0.42
const CATCH_RADIUS = 0.85
const FLARE_LENGTH = 2.4
const RAMP_SLOPE = 0.1
const RAMP_HEIGHT_STEP = 0.74
const TURN_GAP = 0.62

interface RampPlan {
  wallX: number
  endX: number
  floorHeight: number
  wallHeight: number
  turnRadius: number
  startFlare?: number
}

function traceRamp({ wallX, endX, floorHeight, wallHeight, turnRadius, startFlare = 1 }: RampPlan, depth: number): TrackFrame[] {
  const direction = Math.sign(endX - wallX)
  const side = new Vector3(0, 0, direction)
  const slopeAngle = Math.atan(RAMP_SLOPE)
  const frames: TrackFrame[] = []
  const addFrame = (x: number, y: number, angleBelowLevel: number) => {
    const tangent = new Vector3(direction * Math.cos(angleBelowLevel), -Math.sin(angleBelowLevel), 0)
    const position = new Vector3(x, y, depth)
    const previous = frames[frames.length - 1]
    const distance = previous ? previous.distance + previous.position.distanceTo(position) : 0
    const flareShare = 1 - MathUtils.smoothstep(distance, 0.9, FLARE_LENGTH)
    frames.push({
      position,
      tangent,
      side: side.clone(),
      up: side.clone().cross(tangent),
      distance,
      flare: 1 + (startFlare - 1) * flareShare,
    })
  }
  const turnCenterX = wallX + direction * turnRadius
  const turnCenterY = floorHeight + turnRadius
  const wallSteps = Math.max(2, Math.round(wallHeight / 0.08))
  for (let step = 0; step < wallSteps; step++) {
    addFrame(wallX, turnCenterY + wallHeight * (1 - step / wallSteps), Math.PI / 2)
  }
  const arcSteps = 16
  for (let step = 0; step <= arcSteps; step++) {
    const angle = Math.PI / 2 + (slopeAngle - Math.PI / 2) * (step / arcSteps)
    addFrame(
      turnCenterX - direction * Math.sin(angle) * turnRadius,
      turnCenterY - Math.cos(angle) * turnRadius,
      angle
    )
  }
  const arcEnd = frames[frames.length - 1].position
  const runLength = Math.abs(endX - arcEnd.x)
  const runSteps = Math.ceil(runLength / 0.15)
  for (let step = 1; step <= runSteps; step++) {
    const travelled = (step / runSteps) * runLength
    addFrame(arcEnd.x + direction * travelled, arcEnd.y - travelled * RAMP_SLOPE, slopeAngle)
  }
  return frames
}

const lastOf = (frames: readonly TrackFrame[]) => frames[frames.length - 1].position

function planRamps() {
  const depth = funnelCenter.z
  const rightEnd = 1.75
  const leftEnd = -1.9
  const first = traceRamp(
    {
      wallX: funnelCenter.x - 0.5,
      endX: rightEnd,
      floorHeight: funnelOutletHeight - 0.72,
      wallHeight: 0.06,
      turnRadius: CATCH_RADIUS,
      startFlare: 1.6,
    },
    depth
  )
  const second = traceRamp(
    {
      wallX: rightEnd + TURN_GAP,
      endX: leftEnd,
      floorHeight: lastOf(first).y - RAMP_HEIGHT_STEP,
      wallHeight: RAMP_HEIGHT_STEP - TURN_RADIUS + 0.3,
      turnRadius: TURN_RADIUS,
    },
    depth
  )
  const third = traceRamp(
    {
      wallX: leftEnd - TURN_GAP,
      endX: 0.7,
      floorHeight: lastOf(second).y - RAMP_HEIGHT_STEP,
      wallHeight: RAMP_HEIGHT_STEP - TURN_RADIUS + 0.3,
      turnRadius: TURN_RADIUS,
    },
    depth
  )
  return [first, second, third]
}

export const rampFrames = planRamps()

export function trayFloorHeight(x: number, z: number) {
  const forward = z - WHEEL.z
  const sweep = x ** 2 / (2 * TRAY.sweepRadius)
  const slope = forward > 0 ? 0.13 * (Math.hypot(forward, 0.2) - 0.2) : 1.4 * forward ** 2
  return TRAY.floorHeight + sweep + slope
}

export function trayOutline(angle: number) {
  const cosine = Math.cos(angle)
  const sine = Math.sin(angle)
  const roundness = 2.6
  const reach = (Math.abs(cosine) ** roundness + Math.abs(sine) ** roundness) ** (-1 / roundness)
  return { x: cosine * reach * TRAY.halfWidth, z: WHEEL.z + TRAY.centerDepth + sine * reach * TRAY.halfDepth }
}

export function trayRimHeight(z: number) {
  return 0.03 + 0.24 * MathUtils.smoothstep(Math.abs(z - WHEEL.z), 0.3, 1.1)
}

export function isOverTray(x: number, z: number) {
  const across = Math.abs(x - WHEEL.x) / TRAY.halfWidth
  const along = Math.abs(z - WHEEL.z - TRAY.centerDepth) / TRAY.halfDepth
  return across ** 2.6 + along ** 2.6 < 1.05
}

function createTraySurface(): SurfaceData {
  const segments = 72
  const rings = 14
  const positions: number[] = []
  for (let segment = 0; segment < segments; segment++) {
    const edge = trayOutline((segment / segments) * Math.PI * 2)
    for (let ring = 0; ring <= rings; ring++) {
      const share = ring / rings
      const x = edge.x * share
      const z = WHEEL.z + (edge.z - WHEEL.z) * share
      positions.push(x, trayFloorHeight(x, z), z)
    }
    positions.push(edge.x * 1.02, trayFloorHeight(edge.x, edge.z) + 1.3, WHEEL.z + (edge.z - WHEEL.z) * 1.02)
  }
  const columns = rings + 2
  const indices: number[] = []
  for (let segment = 0; segment < segments; segment++) {
    for (let column = 0; column < columns - 1; column++) {
      const here = segment * columns + column
      const following = ((segment + 1) % segments) * columns + column
      indices.push(here, following, here + 1)
      indices.push(following, following + 1, here + 1)
    }
  }
  return { positions: new Float32Array(positions), indices: new Uint32Array(indices) }
}

function createFunnelCollarSurface(): SurfaceData {
  const entryAngle = Math.atan2(railEnd.position.z - funnelCenter.z, railEnd.position.x - funnelCenter.x)
  const gapStart = entryAngle - 0.15
  const gapEnd = entryAngle + 1.25
  const span = Math.PI * 2 - (gapEnd - gapStart)
  const steps = 56
  const positions: number[] = []
  for (let step = 0; step <= steps; step++) {
    const angle = gapEnd + (step / steps) * span
    for (const height of [-0.1, 0.8]) {
      positions.push(
        funnelCenter.x + Math.cos(angle) * FUNNEL.rimRadius,
        funnelCenter.y + height,
        funnelCenter.z + Math.sin(angle) * FUNNEL.rimRadius
      )
    }
  }
  const indices: number[] = []
  for (let step = 0; step < steps; step++) {
    const here = step * 2
    indices.push(here, here + 2, here + 1, here + 2, here + 3, here + 1)
  }
  return { positions: new Float32Array(positions), indices: new Uint32Array(indices) }
}

export function createCourseSurfaces(): SurfaceData[] {
  const throat: readonly ProfilePoint[] = [
    ...funnelProfile,
    [FUNNEL.throatRadius, funnelOutletHeight - funnelCenter.y],
  ]
  return [
    sweepSurface(railFrames, railColliderProfile),
    ...rampFrames.map(frames => sweepSurface(frames, channelColliderProfile)),
    revolveSurface(throat, funnelCenter, 96),
    createFunnelCollarSurface(),
    createTraySurface(),
  ]
}
