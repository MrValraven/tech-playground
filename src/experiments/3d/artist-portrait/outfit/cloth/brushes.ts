import type { ClothSampler } from '../../../../../components/portrait/cloth/clothSampler'
import { createGarmentBuilder, moveAlong, normalise } from '../../../../../components/portrait/cloth/garmentBuilder'
import type { GarmentBuilder } from '../../../../../components/portrait/cloth/garmentBuilder'
import type { Point } from '../../../../../components/portrait/sculpt/fieldMath'
import { cross } from '../../../../../components/portrait/sculpt/vectors'
import { POCKET_PLACES } from './pocketPlaces'

interface BrushStop {
  along: number
  radius: number
  tint: Point
  metal: number
  flatness: number
}

interface BrushPlan {
  across: number
  lean: number
  standing: number
  handle: Point
  paint: Point
  size: number
}

const FERRULE: Point = [0.72, 0.6, 0.42]
const HAIR: Point = [0.12, 0.06, 0.03]
const SIDES = 14
const HIDDEN_LENGTH = 0.09
const OPENING_DEPTH = 0.055
const CLOTH_GAP = 0.066
const BRUSH_REACH = 0.07
const PATCH = { left: -0.05, right: 0.8, height: 1.05, step: 0.035 } as const

const BRUSHES: readonly BrushPlan[] = [
  { across: 0.22, lean: -0.1, standing: 0.46, handle: [0.45, 0.02, 0.012], paint: [0.75, 0.05, 0.01], size: 1 },
  { across: 0.42, lean: 0.12, standing: 0.3, handle: [0.62, 0.33, 0.07], paint: [0.02, 0.07, 0.5], size: 0.85 },
]

function brushStops({ handle, paint, size, standing }: BrushPlan): BrushStop[] {
  const stop = (along: number, radius: number, tint: Point, metal = 0, flatness = 1): BrushStop => ({
    along: along * size + standing,
    radius: radius * size,
    tint,
    metal,
    flatness,
  })
  return [
    { along: -HIDDEN_LENGTH, radius: 0.026 * size, tint: handle, metal: 0, flatness: 1 },
    stop(-0.3, 0.034, handle),
    stop(-0.14, 0.031, handle),
    stop(0, 0.025, handle),
    stop(0, 0.029, FERRULE, 1),
    stop(0.05, 0.031, FERRULE, 1),
    stop(0.055, 0.034, FERRULE, 1),
    stop(0.07, 0.034, FERRULE, 1),
    stop(0.075, 0.031, FERRULE, 1),
    stop(0.14, 0.036, FERRULE, 1, 0.8),
    stop(0.14, 0.034, HAIR, 0, 0.78),
    stop(0.2, 0.045, HAIR, 0, 0.66),
    stop(0.25, 0.047, paint, 0, 0.6),
    stop(0.32, 0.036, paint, 0, 0.55),
    stop(0.37, 0.017, paint, 0, 0.5),
    stop(0.39, 0.002, paint, 0, 0.5),
  ].filter((entry, index) => index === 0 || entry.along > 0)
}

function addBrush(builder: GarmentBuilder, base: Point, axis: Point, front: Point, plan: BrushPlan, looseness: number, anchor: Point) {
  const across = normalise(cross(axis, front))
  const stops = brushStops(plan)
  const rings = stops.map((stop, index) => {
    const before = stops[Math.max(index - 1, 0)]
    const after = stops[Math.min(index + 1, stops.length - 1)]
    const taper = (before.radius - after.radius) / Math.max(after.along - before.along, 0.01)
    return Array.from({ length: SIDES + 1 }, (_, side) => {
      const turn = (side / SIDES) * Math.PI * 2
      const outward = moveAlong([across[0] * Math.cos(turn), across[1] * Math.cos(turn), across[2] * Math.cos(turn)], front, Math.sin(turn) * stop.flatness)
      const streak = stop.metal > 0 || stop.along < 0.44 ? 1 : 0.75 + 0.5 * Math.abs(Math.sin(side * 12.9))
      return builder.addVertex({
        point: moveAlong(moveAlong(base, axis, stop.along), outward, stop.radius),
        normal: normalise(moveAlong(outward, axis, taper)),
        lining: stop.metal,
        looseness,
        anchor,
        tint: [stop.tint[0] * streak, stop.tint[1] * streak, stop.tint[2] * streak],
      })
    })
  })
  builder.addGrid(rings, true)
}

function samplePatch(sample: ClothSampler, pocketAcross: number, pocketAlong: number) {
  const patch: Point[] = []
  for (let across = PATCH.left; across <= PATCH.right; across += PATCH.step) {
    for (let rise = 0; rise <= PATCH.height; rise += PATCH.step) patch.push(sample(pocketAcross + across, pocketAlong - rise).point)
  }
  return patch
}

function leanClear(patch: readonly Point[], base: Point, front: Point, plan: BrushPlan) {
  let outward = -0.1
  for (const cloth of patch) {
    const gapX = cloth[0] - base[0]
    const rise = cloth[1] - base[1]
    const gapZ = cloth[2] - base[2]
    if (rise < 0.04 || rise > plan.standing + 0.44) continue
    const sideways = gapX * front[2] - gapZ * front[0]
    if (Math.abs(sideways - plan.lean * rise * front[2]) > BRUSH_REACH) continue
    const clothFront = gapX * front[0] + gapZ * front[2] - plan.lean * rise * front[0]
    outward = Math.max(outward, (clothFront + CLOTH_GAP * Math.min(rise * 5, 1)) / rise)
  }
  return outward
}

export function placeBrushes(sample: ClothSampler, loosenessAt: (particle: number) => number) {
  const builder = createGarmentBuilder()
  const pocket = POCKET_PLACES[0]
  const patch = samplePatch(sample, pocket.across, pocket.along)
  for (const plan of BRUSHES) {
    const { point, normal, particle } = sample(pocket.across + plan.across, pocket.along + 0.03)
    const front = normalise([normal[0], 0, normal[2]])
    const base = moveAlong(point, normal, OPENING_DEPTH)
    const axis = normalise(moveAlong([plan.lean, 1, 0], front, leanClear(patch, base, front, plan)))
    addBrush(builder, base, axis, front, plan, loosenessAt(particle), point)
  }
  return builder.finish()
}
