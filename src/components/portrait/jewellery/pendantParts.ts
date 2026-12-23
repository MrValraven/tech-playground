import type { Point } from '../sculpt/fieldMath'
import { UNMOVED, add, placed, placementFrom, scaled } from '../sculpt/vectors'
import type { Placement } from '../sculpt/vectors'
import type { BodySurface } from './bodySurface'
import type { GlazeCollector, MetalCollector } from './jewelMeshes'
import { createLathe, createRing, placePart } from './meshParts'
import type { OutlinePoint, ProfilePoint } from './meshParts'

export interface HangingBox {
  top: Point
  length: number
  halfWidth: number
  halfThickness: number
}

export function hangAgainstBody({ restingField }: BodySurface, { top, length, halfWidth, halfThickness }: HangingBox): Placement {
  for (let tilt = 0; tilt < 1; tilt += 0.01) {
    const down: Point = [0, -Math.cos(tilt), Math.sin(tilt)]
    const placement = placementFrom(top, scaled(down, -1), [0, Math.sin(tilt), Math.cos(tilt)])
    let isClear = true
    for (let share = 0.25; share <= 1.001 && isClear; share += 0.125) {
      for (const side of [-1, 0, 1]) {
        const point = placed(placement, [side * halfWidth, -length * share, -halfThickness])
        if (restingField(...point) < -0.001) isClear = false
      }
    }
    if (isClear) return placement
  }
  return placementFrom(top, [0, 1, 0], [0, 0, 1])
}

function createCabochon(radius: number, height: number) {
  const profile = Array.from({ length: 9 }, (_, step): ProfilePoint => {
    const angle = (step / 8) * Math.PI * 0.5
    return [Math.max(Math.cos(angle) * radius, radius * 0.004), Math.sin(angle) * height]
  })
  return createLathe({ profile, segments: 24 })
}

function layFlat(origin: Point): Placement {
  return { origin, right: [1, 0, 0], up: [0, 0, 1], forward: [0, -1, 0] }
}

export function pebbleOutline(angle: number, halfWidth: number, halfHeight: number): OutlinePoint {
  const waver = 1 + 0.035 * Math.sin(angle * 3 + 1) + 0.025 * Math.sin(angle * 5 + 2)
  return [Math.sin(angle) * halfWidth * waver, Math.cos(angle) * halfHeight * waver]
}

interface StoneSetting {
  origin: Point
  radius: number
  height: number
  placement: Placement
  metals: MetalCollector
  glazes: GlazeCollector
  tint: Point
  secondTint: Point
}

export function setStone({ origin, radius, height, placement, metals, glazes, tint, secondTint }: StoneSetting) {
  const local = createCabochon(radius, height)
  const stone = placePart(placePart(local, layFlat(origin)), placement)
  glazes.add(stone, local, {
    tint,
    secondTint,
    glassiness: 0.75,
    gloss: 1,
    pattern: 'plain',
    seed: 7.7,
    size: radius,
  })
  const bezel = placePart(createRing(radius * 1.03, radius * 0.17, 32, 8), { ...UNMOVED, origin: add(origin, [0, 0, 0.004]) })
  metals.add(placePart(bezel, placement), placement.forward, { hammering: 0.1 })
}
