import type { ClothMesh } from '../../../../../components/portrait/cloth/clothMesh'
import { mix, smoothstep } from '../../../../../components/portrait/sculpt/fieldMath'
import type { DistanceField, Point } from '../../../../../components/portrait/sculpt/fieldMath'
import { JOINTS } from '../../sculpt/bodyShape'

export const COAT_PANELS = { body: 0, sleeve: 1, band: 2 } as const

export const COAT_CELL = 0.2
const SLEEVE_COLUMN = 11
const CUFF_COLUMN = 33
const FRONT_EDGE_COLUMN = 4
const HEM_ROW = 31
const ARMHOLE_ROW = 9
const NAPE_ROW = -1
const BAND_CELLS = 2

export const COAT_CUT = {
  sleeve: SLEEVE_COLUMN * COAT_CELL,
  cuff: CUFF_COLUMN * COAT_CELL,
  frontEdge: FRONT_EDGE_COLUMN * COAT_CELL,
  hem: HEM_ROW * COAT_CELL,
  armhole: ARMHOLE_ROW * COAT_CELL,
  band: BAND_CELLS * COAT_CELL,
} as const

const SLEEVE_FLARE = 0.55

export function sleeveWidening(side: number) {
  return 1 + SLEEVE_FLARE * smoothstep(COAT_CUT.sleeve, COAT_CUT.cuff * 0.9, side)
}

const SHOULDER_TURN = 1.5
const SLEEVE_TOP = 0.44
const SLEEVE_HALF_HEIGHT = 0.78
const SLEEVE_HALF_DEPTH = 0.36
const SHOULDER_LINE_Z = -0.34

function turnAboutShoulder(point: Point, lift: number): Point {
  const [pivotX, pivotY] = JOINTS.shoulder
  const cosine = Math.cos(lift)
  const sine = Math.sin(lift)
  const fromX = point[0] - pivotX
  const fromY = point[1] - pivotY
  return [pivotX + fromX * cosine - fromY * sine, pivotY + fromX * sine + fromY * cosine, point[2]]
}

const HIP_CLEARANCE = 0.2
const SLEEVE_WRIST: Point = [JOINTS.wrist[0] + HIP_CLEARANCE, JOINTS.wrist[1], JOINTS.wrist[2]]
export const SLEEVE_ARM_RADII = [0.415, 0.305, 0.15] as const

export function liftedArm(lift: number): readonly Point[] {
  return [JOINTS.shoulder, turnAboutShoulder(JOINTS.elbow, lift), turnAboutShoulder(SLEEVE_WRIST, lift)]
}

function createShoulderLine(body: DistanceField) {
  const heights: number[] = []
  for (let step = 0; step <= 40; step++) {
    const side = step * 0.05
    let y = -1.3
    while (y > -2.4 && body(Math.max(side, 0.45), y, SHOULDER_LINE_Z) > 0.09) y -= 0.02
    heights.push(y)
  }
  return (side: number) => heights[Math.min(Math.round(side / 0.05), 40)]
}

function createPlacement(body: DistanceField, lift: number) {
  const shoulderHeight = createShoulderLine(body)
  const arm = liftedArm(lift)

  const placeOnBody = (side: number, down: number): Point => {
    const reach = Math.abs(down)
    const isFront = down > 0
    const outward = Math.min(Math.sqrt(reach / 0.9), 1)
    const depth = (isFront ? 1.32 : 0.86) * outward
    const closing = mix(1, Math.sqrt(Math.max(1 - (side / COAT_CUT.sleeve) ** 3, 0)), smoothstep(0.8, 1.6, reach))
    return [side, shoulderHeight(side) - Math.max(reach - 0.4 * outward, 0), SHOULDER_LINE_Z + (isFront ? depth : -depth) * closing]
  }

  const placeOnSleeve = (side: number, down: number): Point => {
    let along = side - SHOULDER_TURN
    let bone = 0
    const lengthOf = (index: number) =>
      Math.hypot(arm[index + 1][0] - arm[index][0], arm[index + 1][1] - arm[index][1], arm[index + 1][2] - arm[index][2])
    if (along > lengthOf(0)) {
      along -= lengthOf(0)
      bone = 1
    }
    const length = lengthOf(bone)
    const directionX = (arm[bone + 1][0] - arm[bone][0]) / length
    const directionY = (arm[bone + 1][1] - arm[bone][1]) / length
    const directionZ = (arm[bone + 1][2] - arm[bone][2]) / length
    const turn = (Math.PI * down) / COAT_CUT.armhole
    const halfHeight = SLEEVE_HALF_HEIGHT * sleeveWidening(side) ** 1.3
    const rise = SLEEVE_TOP - halfHeight + halfHeight * Math.cos(turn)
    return [
      arm[bone][0] + directionX * along - directionY * rise,
      arm[bone][1] + directionY * along + directionX * rise,
      arm[bone][2] + directionZ * along + SLEEVE_HALF_DEPTH * Math.sin(turn),
    ]
  }

  return (side: number, down: number): Point => {
    const share = Math.abs(down) > COAT_CUT.armhole + 0.01 ? 0 : smoothstep(1.2, 2.2, side)
    if (share === 0) return placeOnBody(side, down)
    const onBody = placeOnBody(Math.min(side, COAT_CUT.sleeve), down)
    const onSleeve = placeOnSleeve(side, down)
    return [mix(onBody[0], onSleeve[0], share), mix(onBody[1], onSleeve[1], share), mix(onBody[2], onSleeve[2], share)]
  }
}

function isCut(column: number, row: number) {
  const side = Math.abs(column + 0.5)
  if (side > SLEEVE_COLUMN) return Math.abs(row + 0.5) < ARMHOLE_ROW
  return row < NAPE_ROW || side > FRONT_EDGE_COLUMN
}

export function cutCoat(body: DistanceField, lift: number, jitter: () => number): ClothMesh {
  const place = createPlacement(body, lift)
  const positions: number[] = []
  const sheetParticles: number[] = []
  const sheetPatterns: number[] = []
  const sheetRests: number[] = []
  const quads: number[] = []
  const sheetQuads: number[] = []
  const quadPanels: number[] = []
  const sheetOfCell = new Map<string, number>()
  const particleOfCell = new Map<string, number>()

  const addParticle = ([x, y, z]: Point) => {
    positions.push(x + jitter() * 0.03, y, z + jitter() * 0.05)
    return positions.length / 3 - 1
  }
  const addSheetPoint = (particle: number, across: number, along: number) => {
    sheetParticles.push(particle)
    sheetPatterns.push(across, along)
    sheetRests.push(across, along, 0)
    return sheetParticles.length - 1
  }
  const addQuad = (corners: number[], panel: number) => {
    sheetQuads.push(...corners)
    quads.push(...corners.map(corner => sheetParticles[corner]))
    quadPanels.push(panel)
  }

  const particleAt = (column: number, row: number) => {
    const side = Math.abs(column)
    const isSewn =
      (side === SLEEVE_COLUMN && Math.abs(row) >= ARMHOLE_ROW) || (side > SLEEVE_COLUMN && Math.abs(row) === ARMHOLE_ROW)
    const key = `${column}/${isSewn ? Math.abs(row) : row}`
    const known = particleOfCell.get(key)
    if (known !== undefined) return known
    const [x, y, z] = place(side * COAT_CELL, row * COAT_CELL)
    const particle = addParticle([column < 0 ? -x : x, y, z])
    particleOfCell.set(key, particle)
    return particle
  }
  const sheetPointAt = (column: number, row: number) => {
    const key = `${column}/${row}`
    const known = sheetOfCell.get(key)
    if (known !== undefined) return known
    const point = addSheetPoint(
      particleAt(column, row),
      column * COAT_CELL,
      row * COAT_CELL * sleeveWidening(Math.abs(column) * COAT_CELL),
    )
    sheetOfCell.set(key, point)
    return point
  }

  for (let column = -CUFF_COLUMN; column < CUFF_COLUMN; column++) {
    for (let row = -HEM_ROW; row < HEM_ROW; row++) {
      if (!isCut(column, row)) continue
      addQuad(
        [sheetPointAt(column, row), sheetPointAt(column, row + 1), sheetPointAt(column + 1, row + 1), sheetPointAt(column + 1, row)],
        Math.abs(column + 0.5) > SLEEVE_COLUMN ? COAT_PANELS.sleeve : COAT_PANELS.body,
      )
    }
  }

  const seam: [column: number, row: number][] = []
  for (let row = HEM_ROW; row > NAPE_ROW; row--) seam.push([-FRONT_EDGE_COLUMN, row])
  for (let column = -FRONT_EDGE_COLUMN; column <= FRONT_EDGE_COLUMN; column++) seam.push([column, NAPE_ROW])
  for (let row = NAPE_ROW + 1; row <= HEM_ROW; row++) seam.push([FRONT_EDGE_COLUMN, row])
  const middle = (seam.length - 1) / 2
  const bandPoints = seam.map(([column, row], index) => {
    const seamParticle = particleAt(column, row)
    const seamPoint: Point = [positions[seamParticle * 3], positions[seamParticle * 3 + 1], positions[seamParticle * 3 + 2]]
    const along = (index - middle) * COAT_CELL
    const points = [addSheetPoint(seamParticle, 0, along)]
    const standing = smoothstep(1.4, 0.7, Math.abs(along))
    for (let step = 1; step <= BAND_CELLS; step++) {
      const width = step * COAT_CELL
      const inward = -Math.sign(seamPoint[0]) * Math.min(Math.abs(seamPoint[0]) * 0.5, width) 
      const particle = addParticle([
        seamPoint[0] + inward * mix(1, 0.45, standing),
        seamPoint[1] + width * 0.8 * standing,
        seamPoint[2] + (Math.abs(along) < 1 ? 0.12 * step * standing : 0),
      ])
      points.push(addSheetPoint(particle, width, along))
    }
    return points
  })
  for (let index = 0; index < bandPoints.length - 1; index++) {
    for (let step = 0; step < BAND_CELLS; step++) {
      addQuad(
        [bandPoints[index][step], bandPoints[index][step + 1], bandPoints[index + 1][step + 1], bandPoints[index + 1][step]],
        COAT_PANELS.band,
      )
    }
  }

  return {
    positions: Float32Array.from(positions),
    quads: Int32Array.from(quads),
    sheetQuads: Int32Array.from(sheetQuads),
    sheetParticles: Int32Array.from(sheetParticles),
    sheetPatterns: Float32Array.from(sheetPatterns),
    sheetRests: Float32Array.from(sheetRests),
    quadPanels: Uint8Array.from(quadPanels),
  }
}
