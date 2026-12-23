import { bakeSymmetricField } from '../../../../../components/portrait/cloth/bodyCollision'
import { refineCloth } from '../../../../../components/portrait/cloth/clothMesh'
import type { ClothMesh } from '../../../../../components/portrait/cloth/clothMesh'
import { createRelaxation } from '../../../../../components/portrait/cloth/clothRelaxation'
import { createGarmentBuilder, moveAlong } from '../../../../../components/portrait/cloth/garmentBuilder'
import { createGrowthNoise } from '../../../../../components/portrait/cloth/growthNoise'
import { computeNormals } from '../../../../../components/portrait/cloth/shell'
import { capsule, clamp, createCurve, mix, smoothUnion, smoothstep } from '../../../../../components/portrait/sculpt/fieldMath'
import type { DistanceField, Point } from '../../../../../components/portrait/sculpt/fieldMath'
import { add, cross, dot, lengthOf, mixPoints, normalised, scaled, subtract, withoutPart } from '../../../../../components/portrait/sculpt/vectors'
import { neckAndTorsoField } from '../../sculpt/bodyShape'
import { createLoopReader, readPoint, traceEdgeLoops } from './edgeLoops'
import { cutGarment } from './panelCutter'
import { ironCloth } from './ironing'
import { armlessTorso } from './torso'
import { BELT_DROP } from './waistline'

const COLUMNS = 9
const ARMHOLE_ROW = 7
const NECK_FRONT_ROW = 6
const NECK_BACK_ROW = 6
const ROWS = 18
const CENTRE: Point = [0, -3.4, -0.3]
const REST_OFFSET = 0.028
const HEM_HEIGHT = -4.97 - BELT_DROP
const SHOULDER_Z = -0.6
const STRAP = { inner: 0.76, outer: 1.3 } as const
const ARMPIT: Point = [1.6, -3.42, -0.34]
const BODY_AROUND = 7.6
const RIB_HEIGHT = -3.4
const LIFT_ROUNDS = 8
const MOST_LIFT = 0.4
const BURIED = -0.3
const RIM_NEIGHBOURHOOD = 0.19
const RIM_SINK = 0.05

const centreBeside = (y: number): Point => [CENTRE[0], Math.min(CENTRE[1], y), CENTRE[2]]

const tuckUnderArm = (side: number, y: number, z: number) => {
  const backReach = 0.16 * smoothstep(-0.4, -0.7, z)
  return smoothstep(1.28 + backReach, 1.5 + backReach, side) * smoothstep(-2.5, -2.95, y)
}

const bridgeCollarbone = (body: number, side: number, y: number, z: number) =>
  y < -2.7 ? body : smoothUnion(body, capsule(side, y, z, [0.5, -1.93, -0.17], [1.1, -1.98, -0.28], 0.24, 0.2), 0.28)

const underTank: DistanceField = (x, y, z) => {
  const side = Math.abs(x)
  const besideArm = tuckUnderArm(side, y, z)
  if (besideArm === 0) return bridgeCollarbone(neckAndTorsoField(side, y, z), side, y, z)
  return mix(neckAndTorsoField(side, y, z), armlessTorso(side, y, z), besideArm)
}

interface PanelOutline {
  neckDepth: number
  armholeWaist: number
  armholeReach: number
  facing: 1 | -1
}

const FRONT: PanelOutline = { neckDepth: -2.74, armholeWaist: 1.2, armholeReach: 1.45, facing: 1 }
const BACK: PanelOutline = { neckDepth: -2.35, armholeWaist: 1.2, armholeReach: 1.46, facing: -1 }

const armholeAcross = (outline: PanelOutline) =>
  createCurve([[0, STRAP.outer], [0.35, outline.armholeWaist], [0.65, outline.armholeWaist + 0.05], [0.88, outline.armholeReach], [1, ARMPIT[0]]])

function createCast(torsoGap: DistanceField) {
  const along = (centre: Point, direction: Point): Point => {
    let reach = 2.7
    for (let step = 0; step < 120; step++) {
      const gap = torsoGap(centre[0] + direction[0] * reach, centre[1] + direction[1] * reach, centre[2] + direction[2] * reach)
      if (gap < 0.002) break
      reach -= Math.max(gap * 0.5, 0.002)
    }
    return add(centre, scaled(direction, reach))
  }
  const topOf = (side: number) => {
    let y = -1
    while (y > -2.6 && torsoGap(side, y, SHOULDER_Z) > 0) y -= 0.01
    return y
  }
  const depthAt = (side: number, y: number, facing: number) => {
    let z = facing * 1.6
    for (let step = 0; step < 160; step++) {
      const gap = torsoGap(side, y, z)
      if (gap < 0.003 || (z - SHOULDER_Z) * facing < 0) break
      z -= facing * Math.max(gap * 0.6, 0.004)
    }
    return z
  }
  return { along, topOf, depthAt }
}

const ribAcross = (x: number, z: number) => (Math.atan2(x, Math.abs(z - CENTRE[2])) / (Math.PI * 2)) * BODY_AROUND

function traceRibs(torsoGap: DistanceField) {
  const { depthAt } = createCast(torsoGap)
  const sides = [0, 0.25, 0.5, 0.75, 1, 1.2, 1.35]
  const places = sides.map(side => [side, ribAcross(side, depthAt(side, RIB_HEIGHT, 1))] as const)
  const [beforeLast, last] = places.slice(-2)
  const slope = (last[1] - beforeLast[1]) / (last[0] - beforeLast[0])
  return createCurve([...places, [2, last[1] + slope * (2 - last[0]) * 0.8]])
}

function layOutTank(torsoGap: DistanceField) {
  const { along: castAlong, topOf, depthAt } = createCast(torsoGap)
  const armholes = { front: armholeAcross(FRONT), back: armholeAcross(BACK) }

  const neckEdge = (row: number, outline: PanelOutline): Point => {
    const top = topOf(STRAP.inner)
    const neckRow = outline.facing > 0 ? NECK_FRONT_ROW : NECK_BACK_ROW
    if (row >= neckRow) {
      const y = mix(outline.neckDepth, HEM_HEIGHT, (row - neckRow) / (ROWS - neckRow))
      return [0, y, depthAt(0, y, outline.facing)]
    }
    const turn = (row / neckRow) * (Math.PI / 2)
    const side = STRAP.inner * Math.pow(Math.cos(turn), 0.78)
    const y = mix(top, outline.neckDepth, Math.pow(Math.sin(turn), 1.12))
    return [side, y, row === 0 ? SHOULDER_Z : depthAt(side, y, outline.facing)]
  }

  const armEdge = (row: number, outline: PanelOutline): Point => {
    if (row >= ARMHOLE_ROW) return [1.55, mix(ARMPIT[1], HEM_HEIGHT, (row - ARMHOLE_ROW) / (ROWS - ARMHOLE_ROW)), ARMPIT[2]]
    const top = topOf(STRAP.outer)
    const share = row / ARMHOLE_ROW
    const side = (outline.facing > 0 ? armholes.front : armholes.back)(share)
    const y = mix(top, ARMPIT[1], Math.pow(share, 0.92))
    const facingDepth = row === 0 ? SHOULDER_Z : depthAt(Math.min(side, 1.42), y, outline.facing)
    return [side, y, mix(facingDepth, ARMPIT[2], smoothstep(0.7, 1, share))]
  }

  const places = new Map<string, Point>()
  return (column: number, row: number): Point => {
    const key = `${column}/${row}`
    const known = places.get(key)
    if (known) return known
    const outline = row >= 0 ? FRONT : BACK
    const reach = Math.abs(row)
    const armSide = armEdge(reach, outline)
    const centre = reach > ARMHOLE_ROW ? centreBeside(armSide[1]) : CENTRE
    const start = normalised(subtract(neckEdge(reach, outline), centre))
    const end = normalised(subtract(armSide, centre))
    const share = column / COLUMNS
    const lift = mix(Math.asin(start[1]), Math.asin(end[1]), share)
    const turn = mix(Math.atan2(start[0], start[2]), Math.atan2(end[0], end[2]), share)
    const direction: Point = [Math.sin(turn) * Math.cos(lift), Math.sin(lift), Math.cos(turn) * Math.cos(lift)]
    const place = castAlong(centre, direction)
    places.set(key, place)
    return place
  }
}

function knitRibs({ positions, sheetParticles, sheetPatterns }: ClothMesh, ribAt: (side: number) => number) {
  sheetParticles.forEach((particle, sheetPoint) => {
    const [x, y, z] = readPoint(positions, particle)
    const side = Math.abs(x)
    sheetPatterns[sheetPoint * 2] = Math.sign(x) * mix(ribAcross(side, z), ribAt(side), smoothstep(-3.9, -3, y))
    sheetPatterns[sheetPoint * 2 + 1] = y
  })
}

const stretchNoise = createGrowthNoise(71)

function growTank(_panel: number, across: number, along: number, isAlong: boolean) {
  const low = smoothstep(-5.1, -6.2, along)
  const belowChest = smoothstep(-3.1, -3.9, along)
  return isAlong ? 0.98 + low * (0.04 + 0.05 * stretchNoise(across * 0.9, along * 3.1)) : 0.97 + 0.1 * belowChest * (1 - 0.7 * low)
}

function liftOffSkin({ positions }: ClothMesh) {
  for (let point = 0; point < positions.length / 3; point++) {
    const start = readPoint(positions, point)
    const outward = normalised(subtract(start, centreBeside(start[1])))
    let lift = 0
    for (let round = 0; round < LIFT_ROUNDS; round++) lift += Math.max(REST_OFFSET - underTank(...moveAlong(start, outward, lift)), 0)
    const allowed = mix(MOST_LIFT, 0.005, tuckUnderArm(Math.abs(start[0]) + 0.06, start[1], start[2]))
    if (lift > 0) positions.set(moveAlong(start, outward, Math.min(lift, allowed)), point * 3)
  }
}

const skinGap = ([x, y, z]: Point) => neckAndTorsoField(Math.abs(x), y, z)

function sinkRimWithCloth({ positions, quads }: ClothMesh) {
  const gaps = Float32Array.from({ length: positions.length / 3 }, (_, point) => skinGap(readPoint(positions, point)))
  const isRim = new Uint8Array(gaps.length)
  const rim = traceEdgeLoops({ positions, quads }).flat()
  for (const point of rim) isRim[point] = 1
  for (const point of rim) {
    const start = readPoint(positions, point)
    if (start[1] < HEM_HEIGHT + 0.3) continue
    let deepest = gaps[point]
    for (let other = 0; other < gaps.length; other++) {
      if (isRim[other] || gaps[other] >= deepest) continue
      if (lengthOf(subtract(readPoint(positions, other), start)) < RIM_NEIGHBOURHOOD) deepest = gaps[other]
    }
    if (deepest >= 0) continue
    const outward = normalised(subtract(start, centreBeside(start[1])))
    positions.set(moveAlong(start, outward, deepest - gaps[point] - RIM_SINK), point * 3)
  }
}

export function relaxTank() {
  const torsoGap: DistanceField = (x, y, z) => underTank(x, y, z) - REST_OFFSET
  const torso = bakeSymmetricField(underTank, { low: [0, -6.7, -1.7], high: [2.2, -1, 1.2], cell: 0.07 })
  const place = layOutTank(torsoGap)
  let { mesh } = cutGarment({
    bodyColumns: COLUMNS,
    sleeveColumns: 0,
    frontRows: ROWS,
    backRows: ROWS,
    armholeRow: ARMHOLE_ROW,
    neckFrontRow: NECK_FRONT_ROW,
    neckBackRow: NECK_BACK_ROW,
    place,
    rest: place,
    pattern: (column, row) => {
      const [x, y] = place(column, row)
      return [x, y]
    },
  })
  for (const [steps, layerRefines] of [[90, true], [110, true], [50, false]] as const) {
    const pointCount = mesh.positions.length / 3
    const order = new Float32Array(pointCount)
    const holds = new Float32Array(pointCount)
    const ceilings = new Float32Array(pointCount)
    for (let point = 0; point < pointCount; point++) {
      const y = mesh.positions[point * 3 + 1]
      order[point] = -1 - y
      ceilings[point] = REST_OFFSET + 0.03 + 0.1 * smoothstep(-3.1, -3.7, y)
      holds[point] = Math.max(smoothstep(HEM_HEIGHT + 0.22, HEM_HEIGHT + 0.02, y), smoothstep(-2, -1.7, y))
    }
    const clearances = new Float32Array(pointCount).fill(REST_OFFSET)
    for (const point of traceEdgeLoops(mesh).flat()) {
      holds[point] = 1
      clearances[point] = BURIED
    }
    createRelaxation({
      mesh,
      body: torso,
      order,
      clearances,
      ceilings,
      grips: new Float32Array(pointCount).fill(0.05),
      holds,
      gravity: 2,
      friction: 0.35,
      drag: 5,
      layerGap: 0,
      pairRefreshSteps: 1000,
      softness: { shear: 1e-4, bendAt: () => 2e-4 },
      growthAt: growTank,
    }).advance(steps)
    liftOffSkin(mesh)
    if (layerRefines) mesh = refineCloth(mesh)
  }
  ironCloth(mesh, 6)
  liftOffSkin(mesh)
  sinkRimWithCloth(mesh)
  knitRibs(mesh, traceRibs(torsoGap))
  return mesh
}

const BINDING_WIDTH = 0.125
const GATHER_REACH = 0.26
const MOST_SETTLING = 0.06
const BINDING_PROFILE: readonly [inward: number, lift: number, tilt: number][] = [
  [1, 0.008, 1.1],
  [0.985, 0.019, 0.75],
  [0.9, 0.0255, 0.25],
  [0.5, 0.0275, 0],
  [0.12, 0.0255, -0.25],
  [-0.03, 0.017, -0.9],
  [-0.08, 0.004, -1.57],
  [-0.05, -0.012, -1.9],
]
const TURNED_EDGE = { share: -0.04, tilt: -1.9, deepest: 0.12, underSkin: 0.012 } as const
const CLOSED_DEPTH = 0.16

function smoothLoop(values: readonly Point[], rounds: number) {
  let current = values
  for (let round = 0; round < rounds; round++) {
    const before = current
    current = before.map((value, index) => mixPoints(value, mixPoints(before[(index + 1) % before.length], before[(index + before.length - 1) % before.length], 0.5), 0.5))
  }
  return current
}

function gatherCloth({ positions }: ClothMesh, centre: Point) {
  const nearby: Point[] = []
  for (let point = 0; point < positions.length / 3; point++) {
    if (Math.abs(positions[point * 3] - centre[0]) > GATHER_REACH || Math.abs(positions[point * 3 + 1] - centre[1]) > GATHER_REACH) continue
    const place = readPoint(positions, point)
    if (lengthOf(subtract(place, centre)) < GATHER_REACH) nearby.push(place)
  }
  return nearby
}

function clothHeight(nearby: readonly Point[], place: Point, facing: Point) {
  let height = 0
  let total = 0
  for (const cloth of nearby) {
    const gap = subtract(cloth, place)
    const above = dot(gap, facing)
    const beside = Math.max(dot(gap, gap) - above * above, 0)
    const weight = 1 / (beside * beside + 1e-6)
    height += above * weight
    total += weight
  }
  return total > 0 ? clamp(height / total, -MOST_SETTLING, MOST_SETTLING) : 0
}

function facingOut([x, y, z]: Point): Point {
  const reach = 0.04
  return normalised([
    underTank(x + reach, y, z) - underTank(x - reach, y, z),
    underTank(x, y + reach, z) - underTank(x, y - reach, z),
    underTank(x, y, z + reach) - underTank(x, y, z - reach),
  ])
}

export function bindEdges(mesh: ClothMesh) {
  const builder = createGarmentBuilder()
  const normals = computeNormals(mesh.positions, mesh.quads)
  const loops = traceEdgeLoops(mesh).filter(loop => loop.every(point => mesh.positions[point * 3 + 1] > HEM_HEIGHT + 0.3))
  for (const loop of loops) {
    const reader = createLoopReader(loop, { positions: mesh.positions, normals })
    const steps = Math.round(reader.total / 0.035)
    const places = Array.from({ length: steps }, (_, step) => reader.at((step / steps) * reader.total))
    const points = smoothLoop(places.map(({ point }) => point), 10)
    const facings = smoothLoop(points.map(facingOut), 6)
    const spots = Array.from({ length: steps + 1 }, (_, step) => {
      const tangent = normalised(subtract(points[(step + 1) % steps], points[(step + steps - 1) % steps]))
      const facing = normalised(withoutPart(facings[step % steps], tangent))
      const point = points[step % steps]
      const gap = skinGap(point)
      const nearby = gatherCloth(mesh, point)
      const shallowest = nearby.reduce((least, cloth) => Math.min(least, skinGap(cloth)), gap)
      return {
        distance: (step / steps) * reader.total,
        point,
        facing,
        inward: cross(facing, tangent),
        nearby,
        visible: smoothstep(0, 0.028, point[2] < CENTRE[2] ? shallowest : gap),
        turnedDepth: clamp(gap, 0, TURNED_EDGE.deepest) + TURNED_EDGE.underSkin,
      }
    })
    const bindingRows = BINDING_PROFILE.map(([share, lift, tilt]) => ({ share, tilt, liftAt: (visible: number) => lift * visible }))
    const turnedRow = { share: TURNED_EDGE.share, tilt: TURNED_EDGE.tilt, liftAt: (visible: number, turnedDepth: number) => -turnedDepth * visible }
    builder.addGrid(
      [...bindingRows, turnedRow].map(({ share, tilt, liftAt }) =>
        spots.map(({ distance, point, facing, inward, nearby, visible, turnedDepth }) => {
          const reach = share * BINDING_WIDTH * visible
          const sunk = moveAlong(point, normalised(subtract(centreBeside(point[1]), point)), CLOSED_DEPTH * (1 - visible))
          const flat = moveAlong(sunk, inward, reach)
          return builder.addVertex({
            point: moveAlong(flat, facing, clothHeight(nearby, flat, facing) * visible + liftAt(visible, turnedDepth)),
            normal: normalised(add(scaled(facing, Math.cos(tilt)), scaled(inward, Math.sin(tilt)))),
            pattern: [distance, reach],
            openness: 0.55 + 0.4 * Math.max(Math.cos(tilt), 0),
            panel: 1,
          })
        }),
      ),
    )
  }
  return builder.finish()
}
