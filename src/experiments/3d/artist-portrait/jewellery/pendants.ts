import type { GlazeCollector, MetalCollector } from '../../../../components/portrait/jewellery/jewelMeshes'
import { createCast, createPlate, createRing, createSphere, placePart } from '../../../../components/portrait/jewellery/meshParts'
import { hangAgainstBody, pebbleOutline, setStone } from '../../../../components/portrait/jewellery/pendantParts'
import { bump, capsule, smoothUnion } from '../../../../components/portrait/sculpt/fieldMath'
import type { Point } from '../../../../components/portrait/sculpt/fieldMath'
import { UNMOVED, add } from '../../../../components/portrait/sculpt/vectors'
import { painterSurface } from './bodySurface'
import { JEWEL_COLOURS } from './jewelColours'

const ALGAE_LOBES: readonly (readonly [Point, Point, number, number])[] = [
  [[0, -0.02, 0], [0.006, -0.15, 0], 0.024, 0.026],
  [[0.006, -0.15, 0], [-0.012, -0.34, 0], 0.026, 0.03],
  [[-0.012, -0.34, 0], [0.012, -0.47, 0], 0.03, 0.026],
  [[0.012, -0.47, 0], [0.03, -0.57, 0], 0.026, 0.046],
  [[0.004, -0.2, 0], [0.108, -0.115, 0], 0.018, 0.046],
  [[0.0, -0.265, 0], [-0.128, -0.2, 0], 0.018, 0.05],
  [[-0.008, -0.36, 0], [0.15, -0.28, 0], 0.02, 0.054],
  [[0.0, -0.44, 0], [-0.14, -0.385, 0], 0.018, 0.052],
  [[0.014, -0.5, 0], [0.142, -0.45, 0], 0.016, 0.044],
]

const ALGAE_HEART: Point = [-0.004, -0.315, 0]

export function algaeOutline(across: number, upward: number) {
  let outline = Infinity
  for (const [start, end, startRadius, endRadius] of ALGAE_LOBES) {
    const lobe = capsule(across, upward, 0, start, end, startRadius, endRadius)
    outline = outline === Infinity ? lobe : smoothUnion(outline, lobe, 0.028)
  }
  return outline
}

function algaeVein(across: number, upward: number) {
  let nearest = Infinity
  for (const [start, end] of ALGAE_LOBES) {
    nearest = Math.min(nearest, capsule(across, upward, 0, start, end, 0, 0))
  }
  return nearest
}

function algaeField(across: number, upward: number, depth: number) {
  const outline = algaeOutline(across, upward)
  const rounding = 0.019
  const swell = Math.min(Math.max(-outline, 0) * 0.3, 0.011)
  const groove = 0.0035 * bump(algaeVein(across, upward), 0, 0.007)
  const outside = outline + rounding
  const above = Math.abs(depth) - (0.021 + swell - groove) + rounding
  const reach = Math.hypot(Math.max(outside, 0), Math.max(above, 0))
  return (Math.min(Math.max(outside, above), 0) + reach - rounding) * 0.9
}

export const ALGAE_BOX = { length: 0.6, halfWidth: 0.14, halfThickness: 0.026 }

export function forgeAlgaePendant(anchor: Point, metals: MetalCollector, glazes: GlazeCollector) {
  const bailRadius = 0.044
  const bail: Point = add(anchor, [0, -bailRadius + 0.022, 0])
  const top: Point = add(bail, [0, -bailRadius - 0.004, 0.004])
  const placement = hangAgainstBody(painterSurface, { top, ...ALGAE_BOX })
  const outward = placement.forward
  metals.add(
    placePart(createRing(bailRadius, 0.0115, 30, 10), { origin: bail, right: [0, 0, -1], up: [0, 1, 0], forward: [1, 0, 0] }),
    outward,
    { hammering: 0.3 },
  )
  metals.add(
    placePart(placePart(createRing(0.026, 0.0095, 22, 9), { ...UNMOVED, origin: [0, 0.012, 0] }), placement),
    outward,
    { hammering: 0.2 },
  )
  const leaf = createCast({
    field: algaeField, halfDepth: 0.05, acrossFrom: -0.24, acrossTo: 0.23, from: -0.63, to: 0.04, cell: 0.0082,
  })
  metals.add(placePart(leaf, placement), outward, {
    hammering: 0.62,
    creviceAt: vertex => {
      const across = leaf.points[vertex * 3]
      const upward = leaf.points[vertex * 3 + 1]
      const heart = Math.hypot(across - ALGAE_HEART[0], upward - ALGAE_HEART[1])
      return Math.max(bump(algaeVein(across, upward), 0, 0.007) * 0.5, bump(heart, 0.055, 0.012))
    },
  })
  setStone({ origin: add(ALGAE_HEART, [0, 0, 0.026]), radius: 0.046, height: 0.036, placement, metals, glazes, tint: JEWEL_COLOURS.cobalt, secondTint: JEWEL_COLOURS.sky })
  return { placement, bail }
}

const COIN_RADIUS = 0.066
const COIN_CENTRE: Point = [0, -0.012 - COIN_RADIUS, 0]
export const COIN_BOX = { length: 0.15, halfWidth: 0.05, halfThickness: 0.011 }

export function coinDistance(across: number, upward: number) {
  return Math.hypot(across, upward - COIN_CENTRE[1]) - COIN_RADIUS
}

export function forgeCoinPendant(anchor: Point, metals: MetalCollector, glazes: GlazeCollector) {
  const bail: Point = add(anchor, [0, -0.012, 0])
  const top: Point = add(bail, [0, -0.022, 0.003])
  const placement = hangAgainstBody(painterSurface, { top, ...COIN_BOX })
  const outward = placement.forward
  metals.add(
    placePart(createRing(0.021, 0.0058, 20, 8), { origin: bail, right: [0, 0, -1], up: [0, 1, 0], forward: [1, 0, 0] }),
    outward,
    { hammering: 0 },
  )
  metals.add(
    placePart(placePart(createRing(0.0125, 0.0052, 16, 7), { ...UNMOVED, origin: [0, 0.002, 0] }), placement),
    outward,
    { hammering: 0 },
  )
  const coin = createPlate({
    outlineAt: angle => pebbleOutline(angle, COIN_RADIUS, COIN_RADIUS),
    halfThickness: 0.0085, rim: 0.2, segments: 40, rings: 7, dish: -0.006,
  })
  metals.add(placePart(placePart(coin, { ...UNMOVED, origin: COIN_CENTRE }), placement), outward, { hammering: 0.9 })
  setStone({ origin: add(COIN_CENTRE, [0.014, -0.014, 0.007]), radius: 0.02, height: 0.017, placement, metals, glazes, tint: JEWEL_COLOURS.vermilion, secondTint: JEWEL_COLOURS.ochre })
  for (const [x, y] of [[-0.024, 0.02], [-0.034, 0], [-0.03, -0.02]] as const) {
    const grain = placePart(createSphere(0.0065, 9, 6), { ...UNMOVED, origin: add(COIN_CENTRE, [x, y, 0.009]) })
    metals.add(placePart(grain, placement), outward, { hammering: 0 })
  }
  return { placement, bail }
}
