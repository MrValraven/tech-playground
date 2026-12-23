import { BufferAttribute } from 'three'
import type { FacePlan } from '../plans/facePlan'
import { createComplexion } from '../skin/complexion'
import { measureHollows } from './cavity'
import { addEars } from './ear'
import { createExpressions, EXPRESSION_ORDER } from './expressions'
import type { SkinSpot } from './expressions'
import { clamp, mix, patch, smooth } from './forms'
import type { Point } from './forms'
import { addMouthInside } from './mouthInside'
import { createSkinShape } from './skinShape'
import { LOWER_LID, SurfaceCanvas, UPPER_LID } from './surfaceCanvas'

const CAPACITY = 27000
const RIM_REACHES = [0.0035, -0.004]

export const wrinklePlace = (x: number, y: number, z: number) => [0.5 + Math.atan2(x, z + 0.04) / 3.2, (y + 0.4) / 1.45] as const

export function buildSkin(plan: FacePlan) {
  const shape = createSkinShape(plan)
  const moveFor = createExpressions(plan)
  const complexion = createComplexion(plan)
  const { grid, leftEye, mouthSlit, mirrored } = shape
  const { rows, width, eyeRow, mouthRow, levels, angles } = grid
  const canvas = new SurfaceCanvas(CAPACITY)
  const { points } = canvas
  const { eye, mouth } = plan
  const shellReach = shape.lids.shellDepth(eye.x, eye.y, eye.radius + 0.0085) - eye.z
  const point: Point = [0, 0, 0]
  const move: Point = [0, 0, 0]
  const spot: SkinSpot = { side: 0, y: 0, z: 0, lipStep: 1, lipAcross: 2, isLowerLip: false }
  const lidReaches = new Float32Array(CAPACITY)

  const eyeReach = (x: number, y: number, z: number) => Math.hypot(Math.abs(x) - eye.x, y - eye.y, z - eye.z)

  const express = (vertex: number) => {
    const sign = points[vertex * 3] < 0 ? -1 : 1
    spot.side = Math.abs(points[vertex * 3])
    spot.y = points[vertex * 3 + 1]
    spot.z = points[vertex * 3 + 2]
    EXPRESSION_ORDER.forEach((name, blend) => {
      moveFor(name, spot, move)
      canvas.setMove(blend, vertex, move[0] * sign, move[1], move[2])
    })
  }

  for (let row = 0; row < rows; row++) {
    spot.lipStep = Math.abs(levels[row] - mouth.y)
    spot.isLowerLip = row > mouthRow
    const lidBlend = row <= eyeRow ? UPPER_LID : LOWER_LID
    const isNearEyes = Math.abs(levels[row] - eye.y) < 0.12
    for (let column = 0; column < width; column++) {
      const [x, y, z] = shape.pointAt(row, column, 0, 0, point)
      const vertex = canvas.addPoint(x, y, z)
      const half = mirrored(column)
      spot.lipAcross = mouthSlit.across(half)
      express(vertex)
      if (!isNearEyes || Math.abs(leftEye.across(half)) > 1.9) continue
      shape.pointAt(row, column, lidBlend === UPPER_LID ? 1 : 0, lidBlend === LOWER_LID ? 1 : 0, point)
      canvas.setMove(lidBlend, vertex, point[0] - x, point[1] - y, point[2] - z)
      const nearest = Math.min(eyeReach(x, y, z), eyeReach(point[0], point[1], point[2]))
      if (nearest > shellReach * 0.97) lidReaches[vertex] = Math.min(nearest, shellReach)
    }
  }

  const at = (row: number, column: number) => row * width + column
  const isInSlit = (column: number, from: number, to: number) => column >= from && column < to
  const rightEye = { from: width - 1 - leftEye.to, to: width - 1 - leftEye.from }
  for (let row = 0; row < rows - 1; row++) {
    if (row === eyeRow || row === mouthRow) continue
    canvas.stitch(column => at(row, column), column => at(row + 1, column), width - 1)
  }
  for (let column = 0; column < width; column++) {
    const isEye = isInSlit(column, leftEye.from + 1, leftEye.to) || isInSlit(column, rightEye.from + 1, rightEye.to)
    if (!isEye) canvas.weld(at(eyeRow, column), at(eyeRow + 1, column))
    if (!isInSlit(column, mouthSlit.from + 1, mouthSlit.to)) canvas.weld(at(mouthRow, column), at(mouthRow + 1, column))
  }
  for (let row = 0; row < rows; row++) canvas.weld(at(row, 0), at(row, width - 1))

  const rims: number[] = []
  for (const slit of [leftEye, rightEye]) {
    const steps = slit.to - slit.from
    for (const isUpper of [true, false]) {
      const edge = (step: number) => at(isUpper ? eyeRow : eyeRow + 1, slit.from + step)
      let previous = edge
      for (const extra of RIM_REACHES) {
        const start = canvas.count
        for (let step = 0; step <= steps; step++) {
          const source = edge(step) * 3
          const lidBlend = isUpper ? UPPER_LID : LOWER_LID
          const centreX = Math.sign(points[source]) * eye.x
          const inward = (x: number, y: number, z: number): Point => {
            const share = (eye.radius + extra) / Math.hypot(x - centreX, y - eye.y, z - eye.z)
            return [centreX + (x - centreX) * share, eye.y + (y - eye.y) * share + (isUpper ? 1 : -1) * 0.001, eye.z + (z - eye.z) * share]
          }
          const open = inward(points[source], points[source + 1], points[source + 2])
          const moves = canvas.moves[lidBlend]
          const shut = inward(points[source] + moves[source], points[source + 1] + moves[source + 1], points[source + 2] + moves[source + 2])
          const vertex = canvas.addPoint(...open)
          canvas.setMove(lidBlend, vertex, shut[0] - open[0], shut[1] - open[1], shut[2] - open[2])
          lidReaches[vertex] = eye.radius + extra
          rims.push(vertex)
        }
        const next = (step: number) => start + step
        if (isUpper) canvas.stitch(previous, next, steps)
        else canvas.stitch(next, previous, steps)
        previous = next
      }
    }
  }

  const inside = addMouthInside({
    canvas,
    upperEdge: step => at(mouthRow, mouthSlit.from + step),
    lowerEdge: step => at(mouthRow + 1, mouthSlit.from + step),
    steps: mouthSlit.to - mouthSlit.from,
    mouth,
    express: (vertex, isLowerLip, lipAcross) => {
      Object.assign(spot, { isLowerLip, lipAcross, lipStep: 0 })
      express(vertex)
    },
  })

  const paint = (vertex: number, { r, g, b }: { r: number; g: number; b: number }) => canvas.setColor(vertex, r, g, b)
  const earsFrom = canvas.faces.length
  const lobes = addEars(canvas, plan, shape.skull, (vertex, openness, lobe) => {
    paint(vertex, complexion.ear(openness, lobe))
    canvas.setTraits(vertex, openness, 0, 1, 0)
  })
  const earFaces = { from: earsFrom, to: canvas.faces.length }
  const normals = canvas.normalsWith(null)
  const hollows = measureHollows(points, normals, grid)
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < width; column++) {
      const vertex = at(row, column)
      const [x, y, z] = points.subarray(vertex * 3, vertex * 3 + 3)
      const lip = shape.lipShareAt(row, mirrored(column))
      const hollow = Math.max(0, hollows[vertex]) * mix(1, 0.3, smooth(0.05, -0.05, y))
      paint(vertex, complexion.skinAt({ side: Math.abs(x), y, z, angle: angles[column], lip, hollow }))
      const thinness = 0.2 * smooth(0.1, 0.0, Math.hypot(x, (y - 0.32) * 0.8)) * smooth(0.36, 0.42, z)
      canvas.setTraits(vertex, clamp(Math.exp(-hollow * 1.1), 0.12, 1) * mix(1, smooth(-0.004, 0.009, Math.abs(levels[row] - mouth.y)), lip) * (1 - 0.15 * patch(Math.abs(x), y, plan.nose.wingX + plan.nose.wingSize * 1.45, plan.nose.wingY + 0.002, 0.012, 0.03)), lip, thinness, lidReaches[vertex])
    }
  }
  for (const vertex of rims) {
    paint(vertex, complexion.rim)
    canvas.setTraits(vertex, 0.5, 0.3, 0, lidReaches[vertex])
  }
  for (const { vertex, isTooth, isTongue, openness } of inside) {
    paint(vertex, isTooth ? complexion.tooth : isTongue ? complexion.tongue : complexion.inside)
    canvas.setTraits(vertex, openness, 1, 0, 0)
  }

  const geometry = canvas.build(normals)
  const places = new Float32Array(canvas.count * 2)
  for (let vertex = 0; vertex < rows * width; vertex++) places.set(wrinklePlace(points[vertex * 3], points[vertex * 3 + 1], points[vertex * 3 + 2]), vertex * 2)
  geometry.setAttribute('uv', new BufferAttribute(places, 2))
  return { geometry, shape, moveFor, lobes, earFaces }
}

export type Skin = ReturnType<typeof buildSkin>
