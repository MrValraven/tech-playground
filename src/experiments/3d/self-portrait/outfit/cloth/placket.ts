import type { ClothSampler } from '../../../../../components/portrait/cloth/clothSampler'
import { createGarmentBuilder, moveAlong, normalise } from '../../../../../components/portrait/cloth/garmentBuilder'
import type { GarmentBuilder } from '../../../../../components/portrait/cloth/garmentBuilder'
import { smoothstep } from '../../../../../components/portrait/sculpt/fieldMath'
import type { Point } from '../../../../../components/portrait/sculpt/fieldMath'
import { cross } from '../../../../../components/portrait/sculpt/vectors'
import { OVERLAP, SHIRT_CUT, SHIRT_PANELS } from './shirtPattern'

export const PLACKET = { centre: OVERLAP, halfWidth: 0.15, firstButton: 0.17, buttonGap: 0.78, buttonCount: 6 } as const

const RIDGE = 0.03
const FLAT = 0.012
const PROFILE: readonly [across: number, lift: number][] = [
  [-1, FLAT],
  [-0.985, RIDGE * 0.85],
  [-0.92, RIDGE],
  [-0.5, RIDGE],
  [0, RIDGE],
  [0.5, RIDGE * 0.9],
  [0.92, RIDGE * 0.75],
  [0.985, RIDGE * 0.65],
  [1, FLAT],
]
const ROWS = 72

export function sewPlacket(sample: ClothSampler, loosenessAt: (particle: number) => number) {
  const builder = createGarmentBuilder()
  const length = SHIRT_CUT.hem - SHIRT_CUT.opening
  const spots = Array.from({ length: ROWS + 1 }, (_, row) => {
    const along = SHIRT_CUT.opening + (row / ROWS) * length
    const rise = smoothstep(0, 0.06, along - SHIRT_CUT.opening)
    return PROFILE.map(([share, lift]) => {
      const across = PLACKET.centre + share * PLACKET.halfWidth
      const { point, normal, particle } = sample(across, along)
      return { point: moveAlong(point, normal, lift * rise), across, along, looseness: loosenessAt(particle), side: share }
    })
  })
  const rows = spots.map((line, row) =>
    line.map((spot, column) => {
      const before = line[Math.max(column - 1, 0)].point
      const after = line[Math.min(column + 1, line.length - 1)].point
      const above = spots[Math.max(row - 1, 0)][column].point
      const below = spots[Math.min(row + 1, ROWS)][column].point
      const normal = normalise(cross([below[0] - above[0], below[1] - above[1], below[2] - above[2]], [after[0] - before[0], after[1] - before[1], after[2] - before[2]]))
      return builder.addVertex({
        point: spot.point,
        normal,
        pattern: [spot.across, spot.along],
        looseness: spot.looseness,
        openness: Math.abs(spot.side) > 0.99 ? 0.6 : 0.95,
        panel: SHIRT_PANELS.placket,
      })
    }),
  )
  builder.addGrid(rows)
  return builder.finish()
}

const BUTTON_RADIUS = 0.066
const BUTTON_SIDES = 28
const BUTTON_PROFILE: readonly [radius: number, height: number, tilt: number][] = [
  [0, 0.016, 0],
  [0.5, 0.016, 0],
  [0.62, 0.018, -0.5],
  [0.74, 0.026, -0.3],
  [0.86, 0.028, 0.15],
  [0.96, 0.022, 0.8],
  [1, 0.012, 1.4],
  [0.97, 0, 1.6],
]
const HOLE_PLACES = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const
const PEARL: Point = [0.86, 0.8, 0.68]
const HOLE: Point = [0.09, 0.07, 0.05]
const THREAD: Point = [0.8, 0.7, 0.52]

interface ButtonPlace {
  centre: Point
  normal: Point
  right: Point
  up: Point
  looseness: number
}

function buildButton(builder: GarmentBuilder, { centre, normal, right, up, looseness }: ButtonPlace) {
  const spot = (across: number, along: number, lift: number): Point => [
    centre[0] + right[0] * across + up[0] * along + normal[0] * lift,
    centre[1] + right[1] * across + up[1] * along + normal[1] * lift,
    centre[2] + right[2] * across + up[2] * along + normal[2] * lift,
  ]
  const addVertex = (across: number, along: number, lift: number, facing: Point, tint: Point) =>
    builder.addVertex({ point: spot(across, along, lift), normal: facing, looseness, anchor: centre, tint })
  const leaning = (turn: number, tilt: number): Point => {
    const across = Math.cos(turn) * Math.sin(tilt)
    const along = Math.sin(turn) * Math.sin(tilt)
    const lift = Math.cos(tilt)
    return [
      right[0] * across + up[0] * along + normal[0] * lift,
      right[1] * across + up[1] * along + normal[1] * lift,
      right[2] * across + up[2] * along + normal[2] * lift,
    ]
  }
  const addDisc = (centreAcross: number, centreAlong: number, radius: number, profile: typeof BUTTON_PROFILE, sides: number, tint: Point) => {
    builder.addGrid(
      profile.map(([share, height, tilt]) =>
        Array.from({ length: sides + 1 }, (_, side) => {
          const turn = (side / sides) * Math.PI * 2
          return addVertex(centreAcross + Math.cos(turn) * radius * share, centreAlong + Math.sin(turn) * radius * share, height, leaning(turn, tilt), tint)
        }),
      ),
    )
  }
  addDisc(0, 0, BUTTON_RADIUS, BUTTON_PROFILE, BUTTON_SIDES, PEARL)
  for (const [across, along] of HOLE_PLACES) {
    addDisc(across * 0.0145, along * 0.0145, 0.0085, [[0, 0.0168, 0], [1, 0.0168, 0]], 10, HOLE)
  }
  for (const across of [-0.0145, 0.0145]) {
    builder.addGrid(
      [-1, -0.6, 0.6, 1].map(along =>
        [-1, 0, 1].map(edge => addVertex(across + edge * 0.0048, along * 0.0145, 0.0172 + (Math.abs(along) < 1 ? 0.004 : 0) + (edge === 0 ? 0.003 : 0), leaning(0, edge * 0.8), THREAD)),
      ),
      true,
    )
  }
}

export function sewButtons(sample: ClothSampler, loosenessAt: (particle: number) => number) {
  const builder = createGarmentBuilder()
  for (let index = 0; index < PLACKET.buttonCount; index++) {
    const along = SHIRT_CUT.opening + PLACKET.firstButton + index * PLACKET.buttonGap
    if (along > SHIRT_CUT.hem - 0.2) break
    const { point, normal, particle } = sample(PLACKET.centre, along)
    const above = sample(PLACKET.centre, along - 0.05).point
    const below = sample(PLACKET.centre, along + 0.05).point
    const right = normalise(cross([above[0] - below[0], above[1] - below[1], above[2] - below[2]], normal))
    buildButton(builder, {
      centre: moveAlong(point, normal, RIDGE - 0.002),
      normal,
      right,
      up: normalise(cross(normal, right)),
      looseness: loosenessAt(particle),
    })
  }
  return builder.finish()
}
