import type { MetalCollector } from '../../../../components/portrait/jewellery/jewelMeshes'
import { createSphere, createTube, placePart } from '../../../../components/portrait/jewellery/meshParts'
import { mix } from '../../../../components/portrait/sculpt/fieldMath'
import type { Point } from '../../../../components/portrait/sculpt/fieldMath'
import { UNMOVED, placed, placementFrom } from '../../../../components/portrait/sculpt/vectors'
import type { Placement } from '../../../../components/portrait/sculpt/vectors'
import { skinField } from '../sculpt/figureField'

const RING_RADIUS = 0.0675
const TOP_WIRE = 0.0105
const LOWER_WIRE = 0.0172
const RING_STEPS = 84
const SEPTUM_HALF_WIDTH = 0.034

function wireAt(angle: number) {
  const low = (1 - Math.cos(angle)) / 2
  return mix(TOP_WIRE, LOWER_WIRE, low ** 1.6)
}

function onRing(angle: number, radius: number, forward = 0): Point {
  return [Math.sin(angle) * radius, Math.cos(angle) * radius, forward]
}

function ringPlacement(height: number, depth: number, tilt: number) {
  const up: Point = [0, Math.cos(tilt), -Math.sin(tilt)]
  const forward: Point = [0, Math.sin(tilt), Math.cos(tilt)]
  return placementFrom([0, height, depth], up, forward)
}

function troubleOf(placement: Placement) {
  let trouble = 0
  for (let step = 0; step <= 32; step++) {
    const angle = (step / 32) * Math.PI
    const [x, y, z] = placed(placement, onRing(angle, RING_RADIUS))
    const isInsideSeptum = Math.abs(x) < SEPTUM_HALF_WIDTH && angle < Math.PI / 2
    const field = skinField(x, y, z)
    if (isInsideSeptum) {
      if (Math.abs(x) < 0.012) trouble += Math.max(field + 0.0085, 0) * 3
      continue
    }
    const clearance = wireAt(angle) + (angle > 2 ? 0.02 : 0.0025)
    trouble += Math.max(clearance - field, 0) ** 2 * 60
  }
  return trouble
}

function findSeptumPlacement() {
  let best = ringPlacement(-0.52, 0.96, 0)
  let leastTrouble = Infinity
  for (let height = -0.545; height <= -0.48; height += 0.0025) {
    for (let depth = 0.925; depth <= 1; depth += 0.0025) {
      for (let tilt = -0.1; tilt <= 0.36; tilt += 0.06) {
        const placement = ringPlacement(height, depth, tilt)
        const trouble = troubleOf(placement) + Math.abs(tilt - 0.08) * 0.004 + Math.abs(depth - 0.966) * 0.12 + Math.abs(height + 0.517) * 0.06
        if (trouble >= leastTrouble) continue
        leastTrouble = trouble
        best = placement
      }
    }
  }
  return best
}

const GRANULE_ANGLES = [0, 0.27, 0.5, 0.7, 0.87]
const GRANULE_SIZES = [0.0155, 0.0128, 0.0106, 0.0088, 0.0072]
const SEED_COUNT = 17

export function forgeSeptumRing(metals: MetalCollector) {
  const placement = findSeptumPlacement()
  const outward: Point = [0, -0.25, 0.97]
  const granuleCentres: Point[] = []
  const path = Array.from({ length: RING_STEPS }, (_, step) => onRing((step / RING_STEPS) * Math.PI * 2, RING_RADIUS))
  const ring = createTube({
    path,
    segments: 18,
    isLooped: true,
    facing: [0, 0, 1],
    reachAt: share => wireAt(share * Math.PI * 2),
  })

  GRANULE_ANGLES.forEach((offset, index) => {
    for (const mirror of index === 0 ? [1] : [-1, 1]) {
      const angle = Math.PI + offset * mirror
      const size = GRANULE_SIZES[index]
      const centre = onRing(angle, RING_RADIUS + wireAt(angle) + size * 0.62)
      granuleCentres.push(centre)
      const granule = placePart(createSphere(size, 14, 9), { ...UNMOVED, origin: centre })
      metals.add(placePart(granule, placement), outward, { hammering: 0 })
    }
  })
  for (let seed = 0; seed < SEED_COUNT; seed++) {
    const angle = Math.PI + (seed / (SEED_COUNT - 1) - 0.5) * 1.9
    const size = 0.0048
    const centre = onRing(angle, RING_RADIUS + wireAt(angle) * 0.35, wireAt(angle) * 0.92)
    granuleCentres.push(centre)
    metals.add(placePart(placePart(createSphere(size, 9, 6), { ...UNMOVED, origin: centre }), placement), outward, { hammering: 0 })
  }

  metals.add(placePart(ring, placement), outward, {
    hammering: 0.22,
    creviceAt: vertex => {
      let nearest = Infinity
      for (const centre of granuleCentres) {
        nearest = Math.min(
          nearest,
          Math.hypot(
            ring.points[vertex * 3] - centre[0],
            ring.points[vertex * 3 + 1] - centre[1],
            ring.points[vertex * 3 + 2] - centre[2],
          ),
        )
      }
      return Math.max(1 - nearest / 0.022, 0) * 1.5
    },
  })
}
