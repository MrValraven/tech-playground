import { clamp, mix, smoothstep } from '../sculpt/fieldMath'
import type { Point } from '../sculpt/fieldMath'
import type { CollisionBody } from './bodyCollision'
import { refineCloth } from './clothMesh'
import type { ClothMesh } from './clothMesh'
import { createRelaxation } from './clothRelaxation'
import { createGrowthNoise } from './growthNoise'
import { createTube, forEachSheetPoint } from './tubeMesh'
import { BODY_CENTRE_Z } from './waist'
import type { Waist } from './waist'

const COLUMNS = 104
const PATTERN_AROUND = 8.5
const WAIST_OFFSET = 0.05
const TUCK_ADVANCES = [0.8, 0.5, 0.4, 0.3, 0.06] as const
const TUCK_RISES = [0, 0.04, 0.085, 0.125, 0.13, 0] as const

export interface TrouserPlan {
  waistHeight: number
  length: number
  rows: number
  hipAround: number
  hemAround: number
  tuckStarts: readonly number[]
}

const TROUSER_PLAN: TrouserPlan = { waistHeight: -4.84, length: 4.4, rows: 40, hipAround: 8.5, hemAround: 9.1, tuckStarts: [5, 13, 24, 34, 43] }

function planTucks(tuckStarts: readonly number[]) {
  const advances = new Float32Array(COLUMNS).fill(1)
  const rises = new Float32Array(COLUMNS + 1)
  const layTuck = (start: number, heading: number) => {
    TUCK_ADVANCES.forEach((advance, cell) => {
      advances[(start + (heading > 0 ? cell : TUCK_ADVANCES.length - 1 - cell) + COLUMNS) % COLUMNS] = advance
    })
    TUCK_RISES.forEach((rise, cell) => {
      rises[(start + (heading > 0 ? cell : TUCK_RISES.length - 1 - cell) + COLUMNS) % COLUMNS] = rise
    })
  }
  for (const start of tuckStarts) {
    layTuck(start, 1)
    layTuck(COLUMNS - start - TUCK_ADVANCES.length, -1)
  }
  rises[COLUMNS] = rises[0]
  return { advances, rises }
}

const crumpleNoise = createGrowthNoise(57)

function growTrousers(_panel: number, across: number, along: number) {
  return 1 + 0.012 * crumpleNoise(across * 1.1, along * 0.9) * smoothstep(0.3, 1.2, along)
}

export function relaxTrousers(hips: CollisionBody, { createWaistRing, waistRadius }: Waist, plan = TROUSER_PLAN) {
  const { waistHeight, length, rows, hipAround, hemAround } = plan
  const ring = createWaistRing(waistHeight, WAIST_OFFSET)
  const { advances, rises } = planTucks(plan.tuckStarts)
  const steps = advances.reduce((sum, advance) => sum + advance, 0)
  const waistCell = ring.around / steps
  const waistDistances = [0]
  for (let column = 0; column < COLUMNS; column++) waistDistances.push(waistDistances[column] + advances[column] * waistCell)
  const hipCell = hipAround / COLUMNS
  const patternCell = PATTERN_AROUND / COLUMNS
  const rowLength = length / rows

  const place = (column: number, row: number): Point => {
    const down = row * rowLength
    const [x, , z] = ring.at(waistDistances[column])
    const share = smoothstep(0, 1.6, down)
    const turn = (column / COLUMNS) * Math.PI * 2
    const looseReach = waistRadius(turn, Math.max(waistHeight - down, -7.2), 0.16)
    const layer = rises[column] * (0.12 + 1.3 * smoothstep(0.13, 0.55, down)) * smoothstep(1.6, 0.4, down)
    const reach = Math.hypot(x, z - BODY_CENTRE_Z)
    const waistX = x * (1 + layer / reach)
    const waistZ = BODY_CENTRE_Z + (z - BODY_CENTRE_Z) * (1 + layer / reach)
    return [
      mix(waistX, Math.sin(turn) * looseReach, share),
      waistHeight - down,
      mix(waistZ, BODY_CENTRE_Z + Math.cos(turn) * looseReach, share),
    ]
  }
  let mesh: ClothMesh = createTube({
    columns: COLUMNS,
    rows,
    place,
    rest: (column, row) => {
      const down = row * rowLength
      const width = mix(mix(waistCell, hipCell, smoothstep(0, 1.7, down)), hemAround / COLUMNS, smoothstep(1.7, length, down))
      return [column * width, -row * rowLength, 0]
    },
    pattern: (column, row) => [column * patternCell, row * rowLength],
  })
  for (const [stepsToRun, layerRefines] of [[380, true], [50, false]] as const) {
    const pointCount = mesh.positions.length / 3
    const order = new Float32Array(pointCount)
    const holds = new Float32Array(pointCount)
    const clearances = new Float32Array(pointCount).fill(0.04)
    forEachSheetPoint(mesh, (particle, _across, down) => {
      order[particle] = down
      holds[particle] = down < 0.02 ? 1 : 0.25 * smoothstep(0.32, 0.05, down)
    })
    const relaxation = createRelaxation({
      mesh,
      body: hips,
      order,
      clearances,
      holds,
      gravity: 14,
      friction: 0.15,
      drag: 2.4,
      layerGap: 0.045,
      pairRefreshSteps: 12,
      softness: { shear: 1.5e-4, bendAt: () => 3e-5 },
      growthAt: growTrousers,
    })
    relaxation.advance(stepsToRun)
    if (layerRefines) mesh = refineCloth(mesh)
  }
  return mesh
}

export function profileTrousers(positions: Float32Array, waistHeight = TROUSER_PLAN.waistHeight) {
  const turns = 72
  const heights = 48
  const top = waistHeight + 0.2
  const cell = 0.09
  const reaches = new Float32Array(turns * heights)
  for (let offset = 0; offset < positions.length; offset += 3) {
    const fromZ = positions[offset + 2] - BODY_CENTRE_Z
    const turn = Math.round((Math.atan2(positions[offset], fromZ) / (Math.PI * 2) + 1) * turns)
    const row = Math.round((top - positions[offset + 1]) / cell)
    const reach = Math.hypot(positions[offset], fromZ)
    for (let rowStep = -1; rowStep <= 1; rowStep++) {
      for (let turnStep = -1; turnStep <= 1; turnStep++) {
        const spot = clamp(row + rowStep, 0, heights - 1) * turns + ((turn + turnStep + turns) % turns)
        reaches[spot] = Math.max(reaches[spot], reach)
      }
    }
  }
  return (x: number, y: number, z: number) => {
    if (y > top) return Infinity
    const fromZ = z - BODY_CENTRE_Z
    const turn = (Math.atan2(x, fromZ) / (Math.PI * 2) + 1) * turns
    const row = clamp((top - y) / cell, 0, heights - 1.01)
    const column = Math.floor(turn)
    const line = Math.floor(row)
    const read = (rowAt: number, turnAt: number) => reaches[rowAt * turns + (turnAt % turns)]
    const upper = mix(read(line, column), read(line, column + 1), turn - column)
    const lower = mix(read(line + 1, column), read(line + 1, column + 1), turn - column)
    return (Math.hypot(x, fromZ) - mix(upper, lower, row - line)) * 0.85
  }
}
