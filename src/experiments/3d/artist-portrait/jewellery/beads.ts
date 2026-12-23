import { createLoopWalker } from '../../../../components/portrait/jewellery/drape'
import type { DrapedLoop } from '../../../../components/portrait/jewellery/drape'
import type { GlazeCollector, GlazeLook, GlazePattern, MetalCollector } from '../../../../components/portrait/jewellery/jewelMeshes'
import { createLathe, createTube, placePart } from '../../../../components/portrait/jewellery/meshParts'
import type { ProfilePoint } from '../../../../components/portrait/jewellery/meshParts'
import { mix, smoothstep } from '../../../../components/portrait/sculpt/fieldMath'
import type { Point } from '../../../../components/portrait/sculpt/fieldMath'
import { createRandom } from '../../../../components/portrait/sculpt/random'
import { add, normalised, placementFrom, scaled, subtract } from '../../../../components/portrait/sculpt/vectors'
import { restingField, restingNormal } from './bodySurface'
import { JEWEL_COLOURS } from './jewelColours'
import type { JewelColour } from './jewelColours'

const CORD_RADIUS = 0.0125
const HOLE_RADIUS = 0.019

interface BeadShape {
  radius: number
  halfLength: number
  roundness: number
  unevenness: number
}

interface GlazeBead extends BeadShape {
  isMetal: false
  tint: JewelColour
  secondTint: JewelColour
  pattern: GlazePattern
  glassiness: number
  gloss: number
}

interface MetalBead extends BeadShape {
  isMetal: true
}

type Bead = GlazeBead | MetalBead

const ceramic = (
  radius: number,
  halfLength: number,
  tint: JewelColour,
  secondTint: JewelColour,
  pattern: GlazePattern,
  roundness = 2.3,
): GlazeBead => ({ isMetal: false, radius, halfLength, roundness, unevenness: 0.055, tint, secondTint, pattern, glassiness: 0, gloss: 0.85 })

const glass = (radius: number, halfLength: number, tint: JewelColour, secondTint: JewelColour, roundness = 2): GlazeBead => ({
  isMetal: false, radius, halfLength, roundness, unevenness: 0.03, tint, secondTint, pattern: 'plain', glassiness: 1, gloss: 1,
})

const clayDisc = (radius: number, tint: JewelColour): GlazeBead => ({
  isMetal: false, radius, halfLength: 0.0145, roundness: 4, unevenness: 0.05, tint, secondTint: 'rust', pattern: 'speckles', glassiness: 0, gloss: 0.2,
})

const spacer = (radius = 0.036): MetalBead => ({ isMetal: true, radius, halfLength: 0.0135, roundness: 2.4, unevenness: 0.05 })

const CENTRE_BEAD = ceramic(0.088, 0.08, 'cobalt', 'cream', 'strokes', 2.4)

const RIGHT_BEADS: readonly Bead[] = [
  spacer(0.042), glass(0.058, 0.05, 'ochre', 'vermilion'), clayDisc(0.047, 'cream'), clayDisc(0.049, 'vermilion'),
  ceramic(0.076, 0.062, 'cream', 'cobalt', 'speckles', 2.2), spacer(), ceramic(0.05, 0.088, 'vermilion', 'rust', 'bands', 2.8),
  glass(0.05, 0.044, 'cobalt', 'sky'), spacer(), ceramic(0.068, 0.058, 'ochre', 'rust', 'speckles', 2.2),
  clayDisc(0.044, 'cobalt'), clayDisc(0.046, 'cream'), clayDisc(0.044, 'cobalt'), glass(0.054, 0.048, 'vermilion', 'ochre'), spacer(),
  ceramic(0.046, 0.076, 'cream', 'cobalt', 'bands', 2.8), glass(0.044, 0.04, 'sky', 'cobalt'), ceramic(0.058, 0.05, 'cobalt', 'cream', 'speckles', 2.2),
  spacer(), clayDisc(0.042, 'ochre'), clayDisc(0.041, 'vermilion'), glass(0.046, 0.042, 'ochre', 'vermilion'),
]

const LEFT_BEADS: readonly Bead[] = [
  spacer(0.042), clayDisc(0.05, 'vermilion'), clayDisc(0.047, 'ochre'), ceramic(0.07, 0.06, 'vermilion', 'cream', 'strokes', 2.3),
  glass(0.05, 0.044, 'sky', 'cobalt'), spacer(), ceramic(0.048, 0.09, 'cream', 'cobalt', 'bands', 2.9),
  glass(0.06, 0.052, 'cobalt', 'deepCobalt'), clayDisc(0.045, 'ochre'), clayDisc(0.046, 'cobalt'), spacer(),
  ceramic(0.066, 0.056, 'cream', 'vermilion', 'speckles', 2.2), glass(0.046, 0.042, 'vermilion', 'ochre'), spacer(),
  ceramic(0.056, 0.05, 'ochre', 'rust', 'speckles', 2.3), clayDisc(0.043, 'cream'), clayDisc(0.041, 'cobalt'), clayDisc(0.043, 'cream'),
  glass(0.048, 0.042, 'cobalt', 'sky'), ceramic(0.044, 0.07, 'vermilion', 'rust', 'bands', 2.8), spacer(), glass(0.042, 0.038, 'ochre', 'vermilion'),
]

const FILLER_BEADS: readonly Bead[] = [
  clayDisc(0.039, 'cobalt'), glass(0.04, 0.036, 'ochre', 'vermilion'), clayDisc(0.038, 'cream'), ceramic(0.044, 0.04, 'vermilion', 'rust', 'speckles', 2.2),
  spacer(0.032), glass(0.038, 0.035, 'cobalt', 'sky'), clayDisc(0.038, 'ochre'), ceramic(0.042, 0.038, 'cream', 'cobalt', 'speckles', 2.2),
]

export function beadReachAt(share: number) {
  return mix(CORD_RADIUS, mix(0.045, 0.068, smoothstep(0.55, 1, share)), smoothstep(0.24, 0.34, share))
}

function beadProfile({ radius, halfLength, roundness }: BeadShape) {
  const outerSteps = halfLength < 0.02 ? 9 : 15
  const profile: ProfilePoint[] = []
  for (let step = 0; step <= outerSteps; step++) {
    const angle = Math.PI * (step / outerSteps)
    const height = -Math.cos(angle)
    const swell = Math.max(1 - Math.abs(height) ** roundness, 0) ** (1 / roundness)
    const mouth = HOLE_RADIUS * 1.25
    profile.push([mouth + (radius - mouth) * swell, height * halfLength])
  }
  const inset = Math.min(halfLength * 0.35, 0.012)
  profile.push([HOLE_RADIUS, halfLength - inset], [HOLE_RADIUS, -halfLength + inset])
  return profile
}

function shapeBead(shape: BeadShape, random: () => number) {
  const firstPhase = random() * 6.28
  const secondPhase = random() * 6.28
  const slant = (random() - 0.5) * shape.unevenness * 4
  return createLathe({
    profile: beadProfile(shape),
    segments: shape.halfLength < 0.02 ? 16 : 22,
    isLooped: true,
    reachAt: (angle, height) =>
      1 +
      shape.unevenness * Math.sin(angle * 2 + firstPhase + height * 12) +
      shape.unevenness * 0.5 * Math.sin(angle * 3 + secondPhase) +
      slant * (height / shape.halfLength) * Math.cos(angle + secondPhase),
  })
}

interface PlacedBead {
  bead: Bead
  distance: number
}

function lineUpBeads(length: number) {
  const placedBeads: PlacedBead[] = [{ bead: CENTRE_BEAD, distance: length / 2 }]
  const gap = 0.002
  const beadedHalf = length * 0.36
  for (const [direction, beads] of [[1, RIGHT_BEADS], [-1, LEFT_BEADS]] as const) {
    let edge = CENTRE_BEAD.halfLength + gap
    for (let index = 0; edge < beadedHalf; index++) {
      const bead = index < beads.length ? beads[index] : FILLER_BEADS[(index - beads.length) % FILLER_BEADS.length]
      placedBeads.push({ bead, distance: length / 2 + direction * (edge + bead.halfLength) })
      edge += bead.halfLength * 2 + gap
    }
  }
  return placedBeads.sort((first, second) => first.distance - second.distance)
}

export function threadBeads(loop: DrapedLoop, glazes: GlazeCollector, metals: MetalCollector) {
  const random = createRandom(4177)
  const walker = createLoopWalker(loop.points)
  const placedBeads = lineUpBeads(walker.length)
  const centres = placedBeads.map(({ bead, distance }) => {
    const point = walker.pointAt(distance)
    const normal = restingNormal(...point)
    const gap = restingField(...point)
    const target = bead.radius * 1.01
    const move = gap - target
    return add(point, scaled(normal, -Math.max(Math.min(move, 0.03), -0.05)))
  })
  const evened = centres.map((centre, index) => {
    const before = centres[Math.max(index - 1, 0)]
    const after = centres[Math.min(index + 1, centres.length - 1)]
    const between = scaled(add(before, after), 0.5)
    const relaxed = add(scaled(centre, 0.7), scaled(between, 0.3))
    const sunken = placedBeads[index].bead.radius * 0.98 - restingField(...relaxed)
    return sunken > 0 ? add(relaxed, scaled(restingNormal(...relaxed), sunken)) : relaxed
  })
  placedBeads.forEach(({ bead }, index) => {
    const before = evened[Math.max(index - 1, 0)]
    const after = evened[Math.min(index + 1, evened.length - 1)]
    const outward = restingNormal(...evened[index])
    const along = normalised(subtract(after, before))
    const local = shapeBead(bead, random)
    const spin = random() * 6.28
    const facing = add(scaled(outward, Math.cos(spin)), scaled(normalised([outward[2], 0, -outward[0]]), Math.sin(spin)))
    const part = placePart(local, placementFrom(evened[index], along, facing))
    if (bead.isMetal) {
      metals.add(part, outward, { hammering: 0.5 })
      return
    }
    const look: GlazeLook = {
      tint: varied(JEWEL_COLOURS[bead.tint], random),
      secondTint: JEWEL_COLOURS[bead.secondTint],
      glassiness: bead.glassiness,
      gloss: bead.gloss,
      pattern: bead.pattern,
      seed: random() * 40,
      size: Math.max(bead.radius, bead.halfLength),
    }
    glazes.add(part, local, look)
  })

  const firstDistance = placedBeads[0].distance
  const lastDistance = placedBeads[placedBeads.length - 1].distance
  const bareSpan = walker.length - lastDistance + firstDistance
  const bareSteps = 46
  const bare = Array.from({ length: bareSteps - 1 }, (_, step) => {
    const point = walker.pointAt(lastDistance + (bareSpan * (step + 1)) / bareSteps)
    const gap = restingField(...point) - CORD_RADIUS
    return gap < 0.03 ? add(point, scaled(restingNormal(...point), -gap)) : point
  })
  const cordPath = [...evened, ...bare]
  const cord = createTube({ path: cordPath, segments: 7, isLooped: true, reachAt: () => CORD_RADIUS })
  glazes.add(cord, cord, {
    tint: JEWEL_COLOURS.cord, secondTint: JEWEL_COLOURS.ink, glassiness: 0, gloss: 0, pattern: 'plain', seed: 3, size: 0.05,
  })
}

function varied(colour: Point, random: () => number): Point {
  const lightness = 0.82 + random() * 0.36
  return [
    colour[0] * lightness * (0.95 + random() * 0.1),
    colour[1] * lightness * (0.92 + random() * 0.16),
    colour[2] * lightness * (0.95 + random() * 0.1),
  ]
}
