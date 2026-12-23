import type { MetalCollector } from '../../../../components/portrait/jewellery/jewelMeshes'
import { createLathe, createSphere, createTube, placePart } from '../../../../components/portrait/jewellery/meshParts'
import type { MeshPart, ProfilePoint } from '../../../../components/portrait/jewellery/meshParts'
import { smoothPath } from '../../../../components/portrait/sculpt/fieldMath'
import type { Point } from '../../../../components/portrait/sculpt/fieldMath'
import { UNMOVED, add, placementFrom, scaled } from '../../../../components/portrait/sculpt/vectors'
import { RIM_WIRE, lensNormal, lensOutline, placedOnLens, rimPoint, traceTemple } from './glassesShape'
import { mirroredPart } from './mirrored'
import { placeNosePad } from './nosePads'

const FRONT_OUTWARD: Point = [0, 0, 0.45]
const TEMPLE_OUTWARD: Point = [0.75, 0, 0]
const BRIDGE_ANGLE = -64
const HINGE_ANGLE = 76
const BRIDGE_TOP: Point = [0, 0.068, 0.91]

function curvedWire(points: readonly Point[], reach: number, segments: number, stepsPerSpan = 8) {
  const { path } = smoothPath(points, points.map(() => reach), stepsPerSpan)
  return createTube({ path, segments, reachAt: () => reach })
}

function roundedBarrel(radius: number, height: number): MeshPart {
  const half = height / 2
  const bevel = Math.min(radius, half) * 0.24
  const profile: ProfilePoint[] = [
    [radius * 0.01, -half],
    [radius - bevel, -half],
    [radius - bevel * 0.3, -half + bevel * 0.3],
    [radius, -half + bevel],
    [radius, half - bevel],
    [radius - bevel * 0.3, half - bevel * 0.3],
    [radius - bevel, half],
    [radius * 0.01, half],
  ]
  return createLathe({ profile, segments: 20 })
}

function createSlot(length: number, width: number): MeshPart {
  return createTube({
    path: [[-length, 0, 0], [length, 0, 0]],
    segments: 4,
    facing: [0, 1, 0],
    reachAt: () => width,
  })
}

export function forgeFrame(metals: MetalCollector) {
  const addPair = (part: MeshPart, outward: Point, crevice: number | ((vertex: number) => number) = 0) => {
    const creviceAt = typeof crevice === 'number' ? () => crevice : crevice
    metals.add(part, outward, { hammering: 0, creviceAt })
    metals.add(mirroredPart(part), [-outward[0], outward[1], outward[2]], { hammering: 0, creviceAt })
  }
  const addAt = (part: MeshPart, origin: Point, outward: Point, crevice = 0) =>
    addPair(placePart(part, { ...UNMOVED, origin }), outward, crevice)

  const rimSteps = 150
  const rim = createTube({
    path: Array.from({ length: rimSteps }, (_, step) => placedOnLens(...lensOutline((step / rimSteps) * Math.PI * 2))),
    segments: 12,
    isLooped: true,
    facing: lensNormal(0, 0),
    reachAt: (_, angle) => RIM_WIRE * (1 + 0.14 * Math.cos(angle) ** 2),
  })
  addPair(rim, FRONT_OUTWARD)

  const bridgeStart = rimPoint(BRIDGE_ANGLE)
  const shoulder: Point = [bridgeStart[0] * 0.62, bridgeStart[1] + 0.016, bridgeStart[2] + 0.013]
  const bridge = curvedWire(
    [bridgeStart, shoulder, BRIDGE_TOP, [-shoulder[0], shoulder[1], shoulder[2]], [-bridgeStart[0], bridgeStart[1], bridgeStart[2]]],
    0.0072,
    12,
    12,
  )
  metals.add(bridge, FRONT_OUTWARD, { hammering: 0 })
  addAt(createSphere(0.0098, 14, 10), add(bridgeStart, [-0.003, 0.0015, 0.001]), FRONT_OUTWARD)

  const temple = traceTemple()
  const corner = rimPoint(HINGE_ANGLE)
  const [hingeX, hingeY] = temple.hinge
  const hingeCentre: Point = [hingeX - 0.002, hingeY, temple.path[0][2] + 0.012]
  const endPiece = createTube({
    path: smoothPath(
      [corner, [corner[0] + 0.019, hingeY, corner[2] + 0.004], [hingeX - 0.004, hingeY, corner[2] - 0.004], [hingeX, hingeY, hingeCentre[2] + 0.004]],
      [1, 1, 1, 1],
      7,
    ).path,
    segments: 14,
    facing: [0, 1, 0],
    reachAt: (_, angle) => 0.0108 / Math.hypot(Math.cos(angle), Math.sin(angle) * 2.3),
  })
  addPair(endPiece, FRONT_OUTWARD)
  const lockCentre = add(corner, [0.0085, 0, -0.004])
  addAt(roundedBarrel(0.0088, 0.036), lockCentre, FRONT_OUTWARD)
  for (const knuckle of [-1, 0, 1]) addAt(roundedBarrel(0.0098, 0.0112), add(hingeCentre, [0, knuckle * 0.012, 0]), TEMPLE_OUTWARD, 0.05)
  addAt(roundedBarrel(0.0078, 0.0355), hingeCentre, TEMPLE_OUTWARD, 0.8)
  for (const [screwPlace, side] of [[add(hingeCentre, [0, 0.0185, 0]), 1], [add(lockCentre, [0, -0.0185, 0]), -1]] as const) {
    addAt(roundedBarrel(0.0066, 0.004), screwPlace, FRONT_OUTWARD, 0.1)
    addAt(createSlot(0.0052, 0.0012), add(screwPlace, [0, side * 0.0018, 0]), FRONT_OUTWARD, 1)
  }

  const templeSegments = 12
  const tipStart = temple.isTip.indexOf(true)
  const bareWire = createTube({
    path: temple.path.slice(0, tipStart + 1),
    segments: templeSegments,
    facing: [0, 1, 0],
    reachAt: share => temple.reaches[0] * (1 + 0.55 * Math.max(1 - share * 14, 0)),
  })
  addPair(bareWire, TEMPLE_OUTWARD)
  const tipPath = temple.path.slice(tipStart)
  const tipReaches = temple.reaches.slice(tipStart)
  const tip = createTube({
    path: tipPath,
    segments: templeSegments,
    facing: [0, 1, 0],
    reachAt: share => tipReaches[Math.round(share * (tipReaches.length - 1))],
  })
  addPair(tip, TEMPLE_OUTWARD, 1)
  addPair(placePart(createLathe({ profile: [[0.006, -0.006], [0.0094, -0.005], [0.0094, 0.005], [0.006, 0.006]], segments: 16 }), placementFrom(temple.path[tipStart], [0.15, 0.1, -1], [0, 1, 0])), TEMPLE_OUTWARD)

  const pad = placeNosePad()
  const armStart = rimPoint(-104)
  const padBack = add(pad.origin, scaled(pad.forward, 0.011))
  const padArm = curvedWire(
    [
      armStart,
      add(armStart, [0.002, 0.012, -0.02]),
      add(armStart, [0.018, 0.014, -0.036]),
      add(padBack, [0.012, 0.03, 0.008]),
      add(padBack, scaled(pad.forward, 0.006)),
    ],
    0.0036,
    8,
  )
  addPair(padArm, FRONT_OUTWARD)
  const padMount = createLathe({ profile: [[0.0095, -0.005], [0.0098, 0], [0.0085, 0.0035], [0.0052, 0.0062], [0.0001, 0.0072]], segments: 20 })
  addPair(placePart(padMount, placementFrom(padBack, pad.forward, pad.up)), FRONT_OUTWARD)
}
