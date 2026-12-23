import { clamp, mix, smoothstep } from '../../../../../components/portrait/sculpt/fieldMath'
import type { DistanceField, Point } from '../../../../../components/portrait/sculpt/fieldMath'
import { JOINTS } from '../../sculpt/bodyShape'
import { cutGarment } from './panelCutter'
import type { PatternPlace } from './panelCutter'

export const SHIRT_CELL = 0.21
export const SHIRT_PANELS = { body: 0, sleeve: 1, collar: 2, placket: 3 } as const

const BODY_COLUMNS = 10
const SLEEVE_COLUMNS = 29
const BODY_ROWS = 29
const ARMHOLE_ROW = 9
const BREAK_ROW = 8
const NAPE_ROW = 4
export const NECK_HALF_WIDTH = 0.7
export const NECK_CURVE = 0.7
const NAPE_DROP = 0.09
const CUFF_TAPER = 0.6
export const OVERLAP = 0.14

export const SHIRT_CUT = {
  sleeve: BODY_COLUMNS * SHIRT_CELL,
  cuff: (BODY_COLUMNS + SLEEVE_COLUMNS) * SHIRT_CELL,
  hem: BODY_ROWS * SHIRT_CELL,
  armhole: ARMHOLE_ROW * SHIRT_CELL,
  opening: BREAK_ROW * SHIRT_CELL,
} as const

function neckEdge(row: number): PatternPlace {
  if (row >= 0) {
    const share = Math.min(row / BREAK_ROW, 1)
    return [NECK_HALF_WIDTH * (1 - mix(share, share * share, NECK_CURVE)), row * SHIRT_CELL]
  }
  const back = -row
  if (back <= NAPE_ROW) {
    const turn = (back / NAPE_ROW) * (Math.PI / 2)
    return [NECK_HALF_WIDTH * Math.cos(turn), -NAPE_DROP * Math.sin(turn)]
  }
  const missing = NAPE_ROW * SHIRT_CELL - NAPE_DROP
  return [0, -(back * SHIRT_CELL - missing * (1 - smoothstep(NAPE_ROW - 2, NAPE_ROW + 11, back)) / (1 - smoothstep(NAPE_ROW - 2, NAPE_ROW + 11, NAPE_ROW)))]
}

export function distanceFromNeckline(across: number, along: number) {
  const row = along / SHIRT_CELL
  if (row >= BREAK_ROW || row <= -NAPE_ROW) return across
  return row >= 0 ? across - neckEdge(row)[0] : Math.hypot(across, Math.max(-along - NAPE_DROP, 0) + NECK_HALF_WIDTH) - NECK_HALF_WIDTH
}

export function sleeveNarrowing(side: number) {
  return mix(1, CUFF_TAPER, smoothstep(SHIRT_CUT.sleeve - 0.4, SHIRT_CUT.cuff, side))
}

export function bodyEase(along: number) {
  const down = Math.abs(along)
  const hipFullness = along > 0 ? 0.14 : 0.02
  return 0.12 * smoothstep(0.5, SHIRT_CUT.armhole, down) + hipFullness * smoothstep(SHIRT_CUT.armhole, SHIRT_CUT.hem, down)
}

function patternPlace(column: number, row: number): PatternPlace {
  if (column >= BODY_COLUMNS) return [column * SHIRT_CELL, row * SHIRT_CELL * (column > BODY_COLUMNS ? sleeveNarrowing(column * SHIRT_CELL) : 1)]
  const [across, along] = neckEdge(row)
  const share = column / BODY_COLUMNS
  return [mix(across, SHIRT_CUT.sleeve, share), mix(along, row * SHIRT_CELL, share)]
}

export const SHIRT_ARM_RADII = [0.5, 0.39, 0.27] as const

function turnAboutShoulder(point: Point, lift: number): Point {
  const [pivotX, pivotY] = JOINTS.shoulder
  const fromX = point[0] - pivotX
  const fromY = point[1] - pivotY
  return [pivotX + fromX * Math.cos(lift) - fromY * Math.sin(lift), pivotY + fromX * Math.sin(lift) + fromY * Math.cos(lift), point[2]]
}

export function liftedArm(lift: number): readonly Point[] {
  return [JOINTS.shoulder, turnAboutShoulder(JOINTS.elbow, lift), turnAboutShoulder(JOINTS.wrist, lift)]
}

const SHOULDER_LINE_Z = -0.52
const SHOULDER_TURN = 1.9
const SLEEVE_TOP = 0.6
const SLEEVE_HALF_HEIGHT = 0.82
const SLEEVE_HALF_DEPTH = 0.5

function createPlacement(body: DistanceField, lift: number) {
  const heights = Array.from({ length: 46 }, (_, step) => {
    const side = Math.max(step * 0.05, NECK_HALF_WIDTH)
    let y = -0.95
    while (y > -2.6 && body(side, y, SHOULDER_LINE_Z) > 0.07) y -= 0.02
    return y
  })
  const shoulderHeight = (side: number) => heights[clamp(Math.round(side / 0.05), 0, 45)]
  const arm = liftedArm(lift)

  const placeOnBody = (side: number, along: number): Point => {
    const reach = Math.abs(along)
    const isFront = along > 0
    const outward = Math.min(Math.sqrt(reach / 0.95), 1)
    const depth = (isFront ? 1.3 : 0.84) * outward
    const closing = mix(1, Math.sqrt(Math.max(1 - (side / SHIRT_CUT.sleeve) ** 3, 0)), smoothstep(0.8, 1.6, reach))
    return [side, shoulderHeight(side) - Math.max(reach - 0.42 * outward, 0), SHOULDER_LINE_Z + (isFront ? depth : -depth) * closing]
  }

  const placeOnSleeve = (side: number, along: number): Point => {
    const upperLength = Math.hypot(arm[1][0] - arm[0][0], arm[1][1] - arm[0][1], arm[1][2] - arm[0][2])
    const lowerLength = Math.hypot(arm[2][0] - arm[1][0], arm[2][1] - arm[1][1], arm[2][2] - arm[1][2])
    const travelled = side - SHOULDER_TURN
    const bone = travelled > upperLength ? 1 : 0
    const share = bone === 0 ? travelled / upperLength : (travelled - upperLength) / lowerLength
    const length = bone === 0 ? upperLength : lowerLength
    const directionX = (arm[bone + 1][0] - arm[bone][0]) / length
    const directionY = (arm[bone + 1][1] - arm[bone][1]) / length
    const narrowing = sleeveNarrowing(side)
    const turn = (Math.PI * along) / (SHIRT_CUT.armhole * narrowing)
    const halfHeight = SLEEVE_HALF_HEIGHT * narrowing
    const rise = SLEEVE_TOP * narrowing - halfHeight + halfHeight * Math.cos(turn)
    return [
      mix(arm[bone][0], arm[bone + 1][0], share) - directionY * rise,
      mix(arm[bone][1], arm[bone + 1][1], share) + directionX * rise,
      mix(arm[bone][2], arm[bone + 1][2], share) + SLEEVE_HALF_DEPTH * narrowing * Math.sin(turn),
    ]
  }

  return ([side, along]: PatternPlace, isBelowArmhole: boolean): Point => {
    const share = isBelowArmhole ? 0 : smoothstep(1.3, 2.3, side)
    if (share === 0) return placeOnBody(side, along)
    const onBody = placeOnBody(Math.min(side, SHIRT_CUT.sleeve), along)
    const onSleeve = placeOnSleeve(side, along)
    return [mix(onBody[0], onSleeve[0], share), mix(onBody[1], onSleeve[1], share), mix(onBody[2], onSleeve[2], share)]
  }
}

export function cutShirt(body: DistanceField, lift: number, jitter: () => number) {
  const placeAt = createPlacement(body, lift)
  return cutGarment({
    bodyColumns: BODY_COLUMNS,
    sleeveColumns: SLEEVE_COLUMNS,
    frontRows: BODY_ROWS,
    backRows: BODY_ROWS,
    armholeRow: ARMHOLE_ROW,
    neckFrontRow: BREAK_ROW,
    neckBackRow: NAPE_ROW,
    pattern: patternPlace,
    place: (column, row) => {
      const [x, y, z] = placeAt(patternPlace(column, row), column <= BODY_COLUMNS && Math.abs(row) > ARMHOLE_ROW)
      return [x + jitter() * 0.03, y, z + jitter() * 0.05]
    },
    centreAt: row => -OVERLAP * smoothstep(0.2 * BREAK_ROW, BREAK_ROW, row),
  })
}
