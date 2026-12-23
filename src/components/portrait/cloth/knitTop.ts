import { mix, smoothstep } from '../sculpt/fieldMath'
import type { DistanceField, Point } from '../sculpt/fieldMath'
import type { CollisionBody } from './bodyCollision'
import { refineCloth } from './clothMesh'
import { createRelaxation } from './clothRelaxation'
import { createGrowthNoise } from './growthNoise'
import { createTube, forEachSheetPoint } from './tubeMesh'

const COLUMNS = 34
const ROWS = 15
const CENTRE = [0, -3.4, -0.2] as const
const REST_OFFSET = 0.03
const TUCK_HEIGHT = -4.95
const TOP_AROUND = 6.4

export interface Neckline {
  halfWidth: number
  shoulderHeight: number
  frontHeight: number
  backHeight: number
}

export interface KnitTopPlan {
  torso: CollisionBody
  neckAndTorsoField: DistanceField
  neckline: Neckline
}

function necklinePoint(turn: number, neckline: Neckline, torsoGap: DistanceField): Point {
  const x = Math.sin(turn) * neckline.halfWidth
  const isFront = Math.cos(turn) >= 0
  const lowest = isFront ? neckline.frontHeight : neckline.backHeight
  const scoop = Math.pow(Math.max(1 - Math.abs(Math.sin(turn)) ** 2.7, 0), 0.62)
  const y = mix(neckline.shoulderHeight, lowest, scoop)
  let z = isFront ? 1.2 : -1.5
  for (let step = 0; step < 160 && torsoGap(x, y, z) > 0.004; step++) {
    z += (isFront ? -1 : 1) * Math.max(torsoGap(x, y, z) * 0.6, 0.004)
    if (isFront ? z < -0.34 : z > -0.34) return [x, y, -0.34]
  }
  return [x, y, z]
}

function castToTorso(direction: Point, torsoGap: DistanceField): Point {
  let reach = 2.4
  for (let step = 0; step < 90; step++) {
    const gap = torsoGap(CENTRE[0] + direction[0] * reach, CENTRE[1] + direction[1] * reach, CENTRE[2] + direction[2] * reach)
    if (gap < 0.003) break
    reach -= Math.max(gap * 0.55, 0.002)
  }
  return [CENTRE[0] + direction[0] * reach, CENTRE[1] + direction[1] * reach, CENTRE[2] + direction[2] * reach]
}

function directionTo(point: Point): Point {
  const x = point[0] - CENTRE[0]
  const y = point[1] - CENTRE[1]
  const z = point[2] - CENTRE[2]
  const length = Math.hypot(x, y, z)
  return [x / length, y / length, z / length]
}

function traceGore(turn: number, neckline: Neckline, torsoGap: DistanceField) {
  const start = necklinePoint(turn, neckline, torsoGap)
  const startDirection = directionTo(start)
  const endDirection = directionTo([Math.sin(turn) * 1.02, TUCK_HEIGHT, CENTRE[2] + Math.cos(turn) * 0.66])
  const startLift = Math.asin(startDirection[1])
  const endLift = Math.asin(endDirection[1])
  const startTurn = Math.atan2(startDirection[0], startDirection[2])
  let turnGap = Math.atan2(endDirection[0], endDirection[2]) - startTurn
  if (turnGap > Math.PI) turnGap -= Math.PI * 2
  if (turnGap < -Math.PI) turnGap += Math.PI * 2
  const samples = 40
  const path: Point[] = [start]
  const lengths = [0]
  for (let step = 1; step <= samples; step++) {
    const share = step / samples
    const lift = mix(startLift, endLift, share)
    const heading = startTurn + turnGap * smoothstep(0, 1, share)
    const point = castToTorso([Math.sin(heading) * Math.cos(lift), Math.sin(lift), Math.cos(heading) * Math.cos(lift)], torsoGap)
    const before = path[path.length - 1]
    lengths.push(lengths[step - 1] + Math.hypot(point[0] - before[0], point[1] - before[1], point[2] - before[2]))
    path.push(point)
  }
  const total = lengths[samples]
  return Array.from({ length: ROWS + 1 }, (_, row): Point => {
    const wanted = (row / ROWS) * total
    let span = 0
    while (span < samples - 1 && lengths[span + 1] < wanted) span++
    const share = (wanted - lengths[span]) / (lengths[span + 1] - lengths[span] + 1e-6)
    return [
      mix(path[span][0], path[span + 1][0], share),
      mix(path[span][1], path[span + 1][1], share),
      mix(path[span][2], path[span + 1][2], share),
    ]
  })
}

const stretchNoise = createGrowthNoise(17)

function growTop(_panel: number, across: number, along: number) {
  const slack = smoothstep(0.25, 1.1, along)
  return 1.012 + slack * (0.03 + 0.055 * stretchNoise(across * 1.3, along * 2.6)) + 0.05 * smoothstep(1.4, 2.4, along)
}

export function relaxTop({ torso, neckAndTorsoField, neckline }: KnitTopPlan) {
  const torsoGap: DistanceField = (x, y, z) => neckAndTorsoField(Math.abs(x), y, z) - REST_OFFSET
  const gores = Array.from({ length: COLUMNS }, (_, column) => traceGore((column / COLUMNS) * Math.PI * 2 + Math.PI, neckline, torsoGap))
  const along = 2.6 / ROWS
  let mesh = createTube({
    columns: COLUMNS,
    rows: ROWS,
    place: (column, row) => gores[column % COLUMNS][row],
    pattern: (column, row) => [(column / COLUMNS - 0.5) * TOP_AROUND, row * along],
  })
  for (const [steps, layerRefines] of [[60, true], [110, true], [40, false]] as const) {
    const pointCount = mesh.positions.length / 3
    const order = new Float32Array(pointCount)
    const clearances = new Float32Array(pointCount).fill(REST_OFFSET)
    const ceilings = new Float32Array(pointCount)
    const holds = new Float32Array(pointCount)
    forEachSheetPoint(mesh, (particle, _across, down) => {
      order[particle] = down
      ceilings[particle] = REST_OFFSET + 0.012 + 0.05 * smoothstep(0.6, 2.2, down)
      holds[particle] = Math.max(smoothstep(0.14, 0.02, down), smoothstep(2.35, 2.55, down))
    })
    createRelaxation({
      mesh,
      body: torso,
      order,
      clearances,
      ceilings,
      holds,
      gravity: 3,
      friction: 0.5,
      drag: 5,
      layerGap: 0,
      pairRefreshSteps: 1000,
      softness: { shear: 2e-4, bendAt: () => 1.6e-3 },
      growthAt: growTop,
    }).advance(steps)
    if (layerRefines) mesh = refineCloth(mesh)
  }
  return mesh
}
