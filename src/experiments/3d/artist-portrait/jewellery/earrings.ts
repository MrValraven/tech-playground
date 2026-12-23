import { createGlazeCollector, createMetalCollector } from '../../../../components/portrait/jewellery/jewelMeshes'
import type { EarringDrop, EarringTier, GlazeCollector, MetalCollector } from '../../../../components/portrait/jewellery/jewelMeshes'
import { createLathe, createPlate, createRing, createSphere, createTube, placePart } from '../../../../components/portrait/jewellery/meshParts'
import type { MeshPart, OutlinePoint, ProfilePoint } from '../../../../components/portrait/jewellery/meshParts'
import { pebbleOutline, setStone } from '../../../../components/portrait/jewellery/pendantParts'
import type { Point } from '../../../../components/portrait/sculpt/fieldMath'
import { UNMOVED, add, normalised, placed, placementFrom, scaled, subtract } from '../../../../components/portrait/sculpt/vectors'
import type { Placement } from '../../../../components/portrait/sculpt/vectors'
import { fromEarSpace, pointOnEar, skinField } from '../sculpt/figureField'
import { JEWEL_COLOURS } from './jewelColours'
import type { JewelColour } from './jewelColours'

const LEFT_FACING = 0.72
const BODY_NEARNESS = 0.55
const OUTWARD: Point = [Math.cos(LEFT_FACING) * BODY_NEARNESS, 0, Math.sin(LEFT_FACING) * BODY_NEARNESS]
const MIRRORED_OUTWARD: Point = [-OUTWARD[0], 0, OUTWARD[2]]

function onEar(back: number, up: number, mirror: 1 | -1): { point: Point; normal: Point } {
  const { point, normal } = pointOnEar(back, up)
  return { point: [point[0] * mirror, point[1], point[2]], normal: [normal[0] * mirror, normal[1], normal[2]] }
}

function moved(part: MeshPart, origin: Point) {
  return placePart(part, { ...UNMOVED, origin })
}

const SIDEWAYS: Placement = { origin: [0, 0, 0], right: [0, 0, -1], up: [0, 1, 0], forward: [1, 0, 0] }

function crossRing(radius: number, wire: number, origin: Point) {
  return placePart(createRing(radius, wire, 20, 8), { ...SIDEWAYS, origin })
}

function forgeDomeStud(back: number, up: number, radius: number, mirror: 1 | -1, metals: MetalCollector) {
  const { point, normal } = onEar(back, up, mirror)
  const placement = placementFrom(add(point, scaled(normal, 0.004)), [0, 1, 0], normal)
  const dome = createPlate({
    outlineAt: angle => pebbleOutline(angle, radius, radius),
    halfThickness: 0.011, rim: 0.3, segments: 30, rings: 6, dish: -radius * 0.22,
  })
  metals.add(placePart(dome, placement), normal, { hammering: 1 })
  const loopRadius = 0.0145
  const loopPlace: Point = [0, -radius - loopRadius * 0.7, 0.012]
  metals.add(placePart(moved(createRing(loopRadius, 0.0052, 18, 8), loopPlace), placement), normal, { hammering: 0 })
  return placed(placement, [0, loopPlace[1] - loopRadius, loopPlace[2]])
}

function createBead(radius: number, halfLength: number) {
  const profile = Array.from({ length: 13 }, (_, step): ProfilePoint => {
    const angle = Math.PI * (step / 12)
    return [Math.max(Math.sin(angle) ** 0.9 * radius, 0.004), -Math.cos(angle) * halfLength]
  })
  return createLathe({ profile, segments: 20, reachAt: angle => 1 + 0.03 * Math.sin(angle * 2 + 1) })
}

function addBead(glazes: GlazeCollector, origin: Point, radius: number, tint: JewelColour, secondTint: JewelColour, glassiness: number) {
  const local = createBead(radius, radius * 0.94)
  glazes.add(moved(local, origin), local, {
    tint: JEWEL_COLOURS[tint], secondTint: JEWEL_COLOURS[secondTint], glassiness, gloss: 1, pattern: glassiness > 0.5 ? 'plain' : 'speckles', seed: 11.3, size: radius,
  })
}

function leafOutline(angle: number, halfWidth: number, halfHeight: number): OutlinePoint {
  const across = Math.sin(angle)
  const upward = Math.cos(angle)
  return [
    Math.sign(across) * Math.abs(across) ** 1.45 * halfWidth * (1 - 0.32 * upward),
    upward * halfHeight,
  ]
}

function addEnamelLeaf(metals: MetalCollector, glazes: GlazeCollector, top: Point, halfWidth: number, halfHeight: number, tint: JewelColour) {
  const centre: Point = [top[0], top[1] - halfHeight, top[2]]
  const tray = createPlate({
    outlineAt: angle => leafOutline(angle, halfWidth, halfHeight),
    halfThickness: 0.0105, rim: 0.12, segments: 44, rings: 6,
  })
  metals.add(moved(tray, centre), OUTWARD, { hammering: 0.5 })
  const enamel = createPlate({
    outlineAt: angle => leafOutline(angle, halfWidth * 0.84, halfHeight * 0.9),
    halfThickness: 0.021, rim: 0.9, segments: 44, rings: 9,
  })
  glazes.add(moved(enamel, centre), enamel, {
    tint: JEWEL_COLOURS[tint], secondTint: JEWEL_COLOURS.sky, glassiness: 0.12, gloss: 1, pattern: 'ombre', seed: 21.4, size: halfHeight,
  })
}

function forgeUpperTier(): EarringTier {
  const metals = createMetalCollector()
  metals.add(crossRing(0.0155, 0.0052, [0, -0.0125, 0]), OUTWARD, { hammering: 0 })
  metals.add(moved(createRing(0.0135, 0.0055, 18, 8), [0, -0.037, 0]), OUTWARD, { hammering: 0 })
  const pebble = createPlate({
    outlineAt: angle => pebbleOutline(angle, 0.082, 0.094),
    halfThickness: 0.0095, rim: 0.16, segments: 48, rings: 9, dish: 0.014,
  })
  metals.add(moved(pebble, [0, -0.139, 0]), OUTWARD, { hammering: 1.15 })
  metals.add(moved(createRing(0.0125, 0.0052, 18, 8), [0.006, -0.241, 0]), OUTWARD, { hammering: 0 })
  return { metal: metals.finish(), glaze: null, hangFrom: [0, 0, 0], swingLength: 0.24 }
}

function curveThrough(points: readonly Point[], steps: number) {
  const spans = points.length - 1
  return Array.from({ length: steps + 1 }, (_, step): Point => {
    const place = Math.min((step / steps) * spans, spans - 1e-6)
    const span = Math.floor(place)
    const share = place - span
    const before = points[Math.max(span - 1, 0)]
    const start = points[span]
    const end = points[span + 1]
    const after = points[Math.min(span + 2, spans)]
    const blend = (axis: 0 | 1 | 2) =>
      0.5 *
      (2 * start[axis] +
        (end[axis] - before[axis]) * share +
        (2 * before[axis] - 5 * start[axis] + 4 * end[axis] - after[axis]) * share * share +
        (3 * start[axis] - before[axis] - 3 * end[axis] + after[axis]) * share * share * share)
    return [blend(0), blend(1), blend(2)]
  })
}

const BEAM: readonly Point[] = [
  [-0.074, -0.058, 0], [-0.088, -0.074, 0], [-0.104, -0.062, 0], [-0.094, -0.04, 0], [-0.045, -0.024, 0],
  [0.0, -0.028, 0], [0.06, -0.05, 0], [0.104, -0.056, 0], [0.118, -0.072, 0], [0.104, -0.084, 0], [0.09, -0.074, 0],
]

function forgeLowerTier(): EarringTier {
  const metals = createMetalCollector()
  const glazes = createGlazeCollector()
  metals.add(crossRing(0.0155, 0.005, [0, -0.0125, 0]), OUTWARD, { hammering: 0 })
  metals.add(
    createTube({ path: curveThrough(BEAM, 54), segments: 9, facing: [0, 0, 1], reachAt: share => (0.0062 + 0.0022 * Math.sin(share * Math.PI)) * Math.sqrt(Math.min(Math.min(share, 1 - share) * 26 + 0.02, 1)) }),
    OUTWARD,
    { hammering: 0.35 },
  )
  metals.add(crossRing(0.0135, 0.0046, [-0.088, -0.083, 0]), OUTWARD, { hammering: 0 })
  metals.add(moved(createRing(0.0105, 0.0046, 16, 7), [-0.088, -0.102, 0]), OUTWARD, { hammering: 0 })
  addEnamelLeaf(metals, glazes, [-0.088, -0.106, 0], 0.056, 0.155, 'cobalt')

  const rightEnd = 0.104
  metals.add(crossRing(0.0125, 0.0044, [rightEnd, -0.093, 0]), OUTWARD, { hammering: 0 })
  metals.add(
    createTube({ path: [[rightEnd, -0.103, 0], [rightEnd, -0.16, 0], [rightEnd, -0.262, 0]], segments: 7, reachAt: () => 0.0046 }),
    OUTWARD,
    { hammering: 0 },
  )
  metals.add(moved(createSphere(0.0105, 12, 8), [rightEnd, -0.146, 0]), OUTWARD, { hammering: 0 })
  addBead(glazes, [rightEnd, -0.186, 0], 0.034, 'vermilion', 'rust', 0)
  metals.add(moved(createSphere(0.0105, 12, 8), [rightEnd, -0.226, 0]), OUTWARD, { hammering: 0 })
  const crescent = createPlate({
    outlineAt: angle => pebbleOutline(angle, 0.037, 0.04), halfThickness: 0.0075, rim: 0.22, segments: 30, rings: 6, dish: 0.006,
  })
  metals.add(moved(crescent, [rightEnd, -0.296, 0]), OUTWARD, { hammering: 1 })
  return { metal: metals.finish(), glaze: glazes.finish(), hangFrom: [0.006, -0.2525, 0], swingLength: 0.26 }
}

function forgeSmallTier(): EarringTier {
  const metals = createMetalCollector()
  const glazes = createGlazeCollector()
  metals.add(crossRing(0.0155, 0.0052, [0, -0.0125, 0]), MIRRORED_OUTWARD, { hammering: 0 })
  metals.add(
    createTube({ path: [[0, -0.026, 0], [0, -0.07, 0], [0, -0.128, 0]], segments: 7, reachAt: () => 0.0048 }), MIRRORED_OUTWARD, { hammering: 0 },
  )
  metals.add(moved(createSphere(0.011, 12, 8), [0, -0.036, 0]), MIRRORED_OUTWARD, { hammering: 0 })
  addBead(glazes, [0, -0.078, 0], 0.036, 'vermilion', 'rust', 0)
  metals.add(moved(createSphere(0.011, 12, 8), [0, -0.12, 0]), MIRRORED_OUTWARD, { hammering: 0 })
  const drop = createPlate({
    outlineAt: angle => leafOutline(angle, 0.05, 0.085), halfThickness: 0.0085, rim: 0.2, segments: 40, rings: 7, dish: 0.008,
  })
  metals.add(moved(drop, [0, -0.206, 0]), MIRRORED_OUTWARD, { hammering: 1 })
  return { metal: metals.finish(), glaze: glazes.finish(), hangFrom: [0, 0, 0], swingLength: 0.2 }
}

function findInwardLimit(pivot: Point, length: number, halfWidth: number) {
  const mirror = Math.sign(pivot[0])
  for (let tilt = 0; tilt < 0.6; tilt += 0.02) {
    for (let share = 0.3; share <= 1; share += 0.1) {
      const x = pivot[0] - mirror * (tilt * length * share + halfWidth)
      if (skinField(x, pivot[1] - length * share, pivot[2]) < 0.015) return Math.max(tilt - 0.02, 0)
    }
  }
  return 0.6
}

function forgeHelixHoop(metals: MetalCollector) {
  const rim = fromEarSpace(0.19, 0.115, 0.066)
  const along = normalised(subtract(fromEarSpace(0.172, 0.18, 0.066), fromEarSpace(0.186, 0.05, 0.066)))
  const outward = normalised(subtract(fromEarSpace(0.19, 0.115, 0.1), rim))
  const hoop = createRing(0.045, 0.0082, 40, 12)
  metals.add(placePart(hoop, { ...placementFrom(rim, outward, along) }), outward, { hammering: 0.35 })
  const beadPlace = add(rim, add(scaled(outward, 0.03), scaled(normalised(subtract(rim, fromEarSpace(0, 0.115, 0.066))), 0.034)))
  metals.add(moved(createSphere(0.0125, 14, 9), beadPlace), outward, { hammering: 0 })
}

export function forgeEarrings(metals: MetalCollector, glazes: GlazeCollector): EarringDrop[] {
  const leftPivot = forgeDomeStud(-0.004, -0.232, 0.044, 1, metals)
  const rightPivot = forgeDomeStud(-0.004, -0.232, 0.034, -1, metals)
  const { point, normal } = onEar(0.052, -0.158, 1)
  setStone({
    origin: [0, 0, 0.002], radius: 0.0195, height: 0.015,
    placement: placementFrom(add(point, scaled(normal, 0.004)), [0, 1, 0], normal),
    metals, glazes, tint: JEWEL_COLOURS.cobalt, secondTint: JEWEL_COLOURS.sky,
  })
  forgeHelixHoop(metals)
  return [
    {
      pivot: leftPivot, facing: LEFT_FACING, inwardLimit: findInwardLimit(leftPivot, 0.68, 0.11),
      tiers: [forgeUpperTier(), forgeLowerTier()],
    },
    {
      pivot: rightPivot, facing: -LEFT_FACING, inwardLimit: findInwardLimit(rightPivot, 0.3, 0.05),
      tiers: [forgeSmallTier()],
    },
  ]
}
