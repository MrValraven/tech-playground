import type { BodySurface } from '../../../../components/portrait/jewellery/bodySurface'
import { createLoopWalker } from '../../../../components/portrait/jewellery/drape'
import type { DrapedLoop } from '../../../../components/portrait/jewellery/drape'
import { createMetalCollector } from '../../../../components/portrait/jewellery/jewelMeshes'
import type { LinkSet } from '../../../../components/portrait/jewellery/jewelMeshes'
import { createTube } from '../../../../components/portrait/jewellery/meshParts'
import { smoothstep } from '../../../../components/portrait/sculpt/fieldMath'
import type { Point } from '../../../../components/portrait/sculpt/fieldMath'
import { createRandom } from '../../../../components/portrait/sculpt/random'
import { add, cross, lengthOf, normalised, scaled, subtract, withoutPart } from '../../../../components/portrait/sculpt/vectors'

export interface CurbStyle {
  pitch: number
  halfWidth: number
  wire: number
  twist: number
  halfThickness: number
  steps: number
  segments: number
  looseness: number
  seed: number
}

const OVAL_POWER = 2.4
const GRIND_SOFTNESS = 0.22

function grindFlat(depth: number, halfThickness: number) {
  const softness = halfThickness * GRIND_SOFTNESS
  const start = halfThickness - softness
  const beyond = Math.abs(depth) - start
  if (beyond <= 0) return { depth, slope: 1 }
  const eased = Math.tanh(beyond / softness)
  return { depth: Math.sign(depth) * (start + softness * eased), slope: 1 - eased * eased }
}

function createCurbLink({ pitch, halfWidth, wire, twist, halfThickness, steps, segments }: CurbStyle) {
  const halfLength = pitch / 2 + wire
  const path = Array.from({ length: steps }, (_, step): Point => {
    const angle = (step / steps) * Math.PI * 2
    const across = Math.cos(angle)
    const upward = Math.sin(angle)
    const reach = (Math.abs(across) ** OVAL_POWER + Math.abs(upward) ** OVAL_POWER) ** (-1 / OVAL_POWER)
    const turn = twist * upward * reach
    const side = across * reach * halfWidth
    return [side * Math.cos(turn), upward * reach * halfLength, side * Math.sin(turn)]
  })
  const link = createTube({ path, segments, isLooped: true, facing: [0, 0, 1], reachAt: () => wire })
  const crevices: number[] = []
  for (let offset = 0; offset < link.points.length; offset += 3) {
    const centre = path[Math.floor(offset / 3 / segments)]
    const inward = -(link.normals[offset] * centre[0] + link.normals[offset + 1] * centre[1]) / (Math.hypot(centre[0], centre[1]) || 1)
    const { depth, slope } = grindFlat(link.points[offset + 2], halfThickness)
    link.points[offset + 2] = depth
    const normal = normalised([link.normals[offset] * slope, link.normals[offset + 1] * slope, link.normals[offset + 2]])
    link.normals.splice(offset, 3, ...normal)
    crevices.push(0.85 * smoothstep(0.1, 0.9, inward) * smoothstep(halfThickness, halfThickness * 0.2, Math.abs(depth)))
  }
  return { link, crevices }
}

const LIFT_SHARES = [-0.5, 0, 0.5]

export function threadCurbChain(loop: DrapedLoop, style: CurbStyle, { restingField, restingNormal }: BodySurface): LinkSet {
  const walker = createLoopWalker(loop.points)
  const random = createRandom(style.seed)
  const count = Math.round(walker.length / style.pitch)
  const step = walker.length / count
  const matrices = new Float32Array(count * 16)
  const outwards = new Float32Array(count * 3)
  for (let index = 0; index < count; index++) {
    const middle = index * step
    const start = walker.pointAt(middle - step / 2)
    const end = walker.pointAt(middle + step / 2)
    const along = normalised(subtract(end, start))
    let centre = scaled(add(start, end), 0.5)
    const outward = normalised(withoutPart(restingNormal(...centre), along))
    let sunken = 0
    for (const share of LIFT_SHARES) {
      const place = add(centre, scaled(along, share * step))
      sunken = Math.max(sunken, style.halfThickness * 0.96 - restingField(...place))
    }
    centre = add(centre, scaled(outward, sunken))
    const across = cross(along, outward)
    const roll = (random() - 0.5) * style.looseness
    const right = add(scaled(across, Math.cos(roll)), scaled(outward, Math.sin(roll)))
    const forward = cross(right, along)
    const stretch = Math.max(lengthOf(subtract(end, start)) / style.pitch, 0.97)
    matrices.set([...right, 0, ...scaled(along, stretch), 0, ...forward, 0, ...centre, 1], index * 16)
    outwards.set(outward, index * 3)
  }
  const { link, crevices } = createCurbLink(style)
  const collector = createMetalCollector()
  collector.add(link, [0, 0, 0], { hammering: 0, creviceAt: vertex => crevices[vertex] })
  return { link: collector.finish(), matrices, outward: outwards }
}
