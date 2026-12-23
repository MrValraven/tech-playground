import type { createShadeCollector } from '../../../../components/portrait/jewellery/contactShade'
import type { MetalCollector } from '../../../../components/portrait/jewellery/jewelMeshes'
import { createSphere, createTube, placePart } from '../../../../components/portrait/jewellery/meshParts'
import type { Point } from '../../../../components/portrait/sculpt/fieldMath'
import { UNMOVED, placed, placementFrom } from '../../../../components/portrait/sculpt/vectors'
import type { Placement } from '../../../../components/portrait/sculpt/vectors'
import { skinField } from '../sculpt/figureField'

const RING_RADIUS = 0.0575
const WIRE = 0.0062
const BALL_RADIUS = 0.0152
const OPEN_ANGLE = 2.34
const SEPTUM_HALF_WIDTH = 0.045
const RING_STEPS = 72
const PREFERRED = { height: -0.47, depth: 0.945, swingForward: 0.35 }

function onRing(angle: number): Point {
  return [Math.sin(angle) * RING_RADIUS, (Math.cos(angle) - 1) * RING_RADIUS, 0]
}

function hangFrom(height: number, depth: number, swingForward: number) {
  return placementFrom([0, height, depth], [0, Math.cos(swingForward), -Math.sin(swingForward)], [0, Math.sin(swingForward), Math.cos(swingForward)])
}

function troubleOf(placement: Placement) {
  let trouble = 0
  for (let step = 0; step <= 28; step++) {
    const angle = (step / 28) * OPEN_ANGLE
    const [x, y, z] = placed(placement, onRing(angle))
    const field = skinField(x, y, z)
    const isPiercing = angle < Math.PI / 2 && x < SEPTUM_HALF_WIDTH
    if (isPiercing) {
      if (x < 0.02) trouble += Math.max(field + WIRE + 0.003, 0) * 4
      continue
    }
    const clearance = angle > OPEN_ANGLE - 0.3 ? BALL_RADIUS + 0.028 : WIRE + 0.002
    trouble += Math.max(clearance - field, 0)
  }
  return trouble
}

function findPiercing() {
  let best = hangFrom(PREFERRED.height, PREFERRED.depth, PREFERRED.swingForward)
  let leastTrouble = Infinity
  for (let height = -0.49; height <= -0.45; height += 0.003) {
    for (let depth = 0.93; depth <= 1.005; depth += 0.005) {
      for (let swingForward = 0.1; swingForward <= 0.7; swingForward += 0.1) {
        const placement = hangFrom(height, depth, swingForward)
        const distance = Math.abs(height - PREFERRED.height) + Math.abs(depth - PREFERRED.depth) * 0.6 + Math.abs(swingForward - PREFERRED.swingForward) * 0.05
        const trouble = troubleOf(placement) + distance * 0.25
        if (trouble >= leastTrouble) continue
        leastTrouble = trouble
        best = placement
      }
    }
  }
  return best
}

function findSkinEntry(placement: Placement, side: number) {
  let angle = 0.35
  while (angle < Math.PI / 2 && skinField(...placed(placement, onRing(angle))) < 0) angle += 0.02
  return placed(placement, onRing(angle * side))
}

export function forgeHorseshoeRing(metals: MetalCollector, shades: ReturnType<typeof createShadeCollector>) {
  const placement = findPiercing()
  const outward: Point = [0, -0.3, 0.8]
  const path = Array.from({ length: RING_STEPS + 1 }, (_, step) => onRing(((step / RING_STEPS) * 2 - 1) * OPEN_ANGLE))
  metals.add(placePart(createTube({ path, segments: 14, facing: [0, 0, 1], reachAt: () => WIRE }), placement), outward, { hammering: 0 })
  for (const side of [-1, 1]) {
    const [x, y] = onRing((OPEN_ANGLE + 0.16) * side)
    const ball = placePart(createSphere(BALL_RADIUS, 28, 20), { ...UNMOVED, origin: [x, y, 0] })
    metals.add(placePart(ball, placement), outward, { hammering: 0 })
  }
  for (const side of [-1, 1]) {
    const entry = findSkinEntry(placement, side)
    shades.addShape(
      placementFrom(entry, [0, 1, 0], [side * 0.5, -0.45, 0.6]),
      { length: 0, halfWidth: 0.02, halfThickness: 0 },
      (across, upward) => Math.hypot(across, upward) - WIRE * 1.3,
      0.75,
    )
  }
}
