import type { Point } from '../sculpt/fieldMath'
import { add, cross, lengthOf, normalised, scaled, subtract, withoutPart } from '../sculpt/vectors'
import type { BodySurface } from './bodySurface'
import { createLoopWalker } from './drape'
import type { DrapedLoop } from './drape'
import { createMetalCollector } from './jewelMeshes'
import type { LinkSet } from './jewelMeshes'
import { createLink } from './meshParts'

export interface ChainStyle {
  linkLength: number
  linkWidth: number
  wire: number
  steps: number
  segments: number
  hammering: number
}

export function chainReach({ linkWidth, wire }: ChainStyle) {
  return (linkWidth / 2) * Math.SQRT1_2 + wire
}

const LIFT_REACHES = [-0.5, 0.5]

export function threadChain(loop: DrapedLoop, style: ChainStyle, { restingField, restingNormal }: BodySurface): LinkSet {
  const walker = createLoopWalker(loop.points)
  const pitch = style.linkLength - style.wire * 2
  const pairs = Math.round(walker.length / pitch / 2)
  const count = pairs * 2
  const step = walker.length / count
  const matrices = new Float32Array(count * 16)
  const outwards = new Float32Array(count * 3)
  const reach = chainReach(style)
  for (let index = 0; index < count; index++) {
    const middle = index * step
    const start = walker.pointAt(middle - step / 2)
    const end = walker.pointAt(middle + step / 2)
    const along = normalised(subtract(end, start))
    let centre = scaled(add(start, end), 0.5)
    const outward = normalised(withoutPart(restingNormal(...centre), along))
    let sunken = 0
    for (const share of LIFT_REACHES) {
      const tip = add(centre, scaled(along, share * step))
      sunken = Math.max(sunken, reach * 0.94 - restingField(...tip))
    }
    centre = add(centre, scaled(outward, sunken))
    const across = cross(along, outward)
    const lean = index % 2 === 0 ? 1 : -1
    const right = normalised(add(across, scaled(outward, lean)))
    const forward = cross(right, along)
    const stretch = Math.max(lengthOf(subtract(end, start)) / pitch, 0.96)
    matrices.set(
      [...right, 0, ...scaled(along, stretch), 0, ...forward, 0, ...centre, 1],
      index * 16,
    )
    outwards.set(outward, index * 3)
  }
  const collector = createMetalCollector()
  const noOutward: Point = [0, 0, 0]
  collector.add(createLink(style.linkLength, style.linkWidth, style.wire, style.steps, style.segments), noOutward, {
    hammering: style.hammering,
  })
  return { link: collector.finish(), matrices, outward: outwards }
}
