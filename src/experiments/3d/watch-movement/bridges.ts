import { Path, Shape, Vector2 } from 'three'
import { blendFields, capsuleField, circleField, cutField, shapesFromField } from './contourShape'
import { extrudeShapes } from './gearGeometry'
import { PIVOTS } from './gearTrain'

export const PLATE_RADIUS = 13
export const PLATE_THICKNESS = 1
export const BRIDGE_THICKNESS = 0.55
export const COCK_THICKNESS = 0.6

const CONTOUR = { halfExtent: PLATE_RADIUS + 0.5, cellSize: 0.09 }
const BLEND_SOFTNESS = 1.1

export const BRIDGE_FEET = {
  train: [new Vector2(2.6, 10.9), new Vector2(11.1, 1.4), new Vector2(10.4, -4.8)],
  barrel: [new Vector2(-5.6, 9.7), new Vector2(-9.3, -5.7)],
  cock: [new Vector2(-6.7, -9.5)],
}

export function createTrainBridgeGeometry() {
  const [topFoot, sideFoot, lowerFoot] = BRIDGE_FEET.train
  const arms = blendFields(
    [
      capsuleField(PIVOTS.center, PIVOTS.third, 1.35, 1.15),
      capsuleField(PIVOTS.third, topFoot, 1.15, 1.3),
      capsuleField(PIVOTS.third, PIVOTS.fourth, 1.15, 1.05),
      capsuleField(PIVOTS.fourth, sideFoot, 1.05, 1.3),
      capsuleField(PIVOTS.fourth, PIVOTS.escape, 1.05, 0.95),
      capsuleField(PIVOTS.escape, lowerFoot, 0.95, 1.3),
    ],
    BLEND_SOFTNESS
  )
  return extrudeShapes(shapesFromField(arms, CONTOUR), BRIDGE_THICKNESS, 0.09)
}

export function createBarrelBridgeGeometry() {
  const [topFoot, lowerFoot] = BRIDGE_FEET.barrel
  const body = blendFields(
    [
      circleField(PIVOTS.barrel, 3.7),
      capsuleField(PIVOTS.barrel, topFoot, 3, 1.4),
      capsuleField(PIVOTS.barrel, lowerFoot, 3, 1.4),
    ],
    BLEND_SOFTNESS
  )
  const clearedBody = cutField(body, circleField(PIVOTS.center, 1.9))
  return extrudeShapes(shapesFromField(clearedBody, CONTOUR), BRIDGE_THICKNESS, 0.09)
}

export function createBalanceCockGeometry() {
  const [foot] = BRIDGE_FEET.cock
  const arm = blendFields(
    [circleField(foot, 1.6), capsuleField(foot, PIVOTS.balance, 1.6, 1.15)],
    BLEND_SOFTNESS
  )
  return extrudeShapes(shapesFromField(arm, CONTOUR), COCK_THICKNESS, 0.1)
}

export function createPlateGeometry() {
  const plate = new Shape().absarc(0, 0, PLATE_RADIUS, 0, Math.PI * 2, false)
  const drilledHoles = [PIVOTS.third, PIVOTS.fourth, PIVOTS.escape, PIVOTS.balance, PIVOTS.pallet]
  drilledHoles.forEach(pivot => plate.holes.push(new Path().absarc(pivot.x, pivot.y, 0.42, 0, Math.PI * 2, true)))
  return extrudeShapes([plate], PLATE_THICKNESS, 0.14)
}

export function createPalletForkGeometry(leverLength: number, escapeRadius: number) {
  const stoneX = escapeRadius * (Math.cos(Math.PI / 6) - 1 / Math.cos(Math.PI / 6))
  const stoneY = escapeRadius / 2
  const pivot = new Vector2(0, 0)
  const forkEnd = new Vector2(leverLength - 0.25, 0)
  const body = blendFields(
    [
      circleField(pivot, 0.34),
      capsuleField(pivot, new Vector2(stoneX * 0.55, stoneY), 0.24, 0.2),
      capsuleField(pivot, new Vector2(stoneX * 0.55, -stoneY), 0.24, 0.2),
      capsuleField(pivot, forkEnd, 0.24, 0.17),
      capsuleField(forkEnd, new Vector2(leverLength + 0.22, 0.36), 0.16, 0.12),
      capsuleField(forkEnd, new Vector2(leverLength + 0.22, -0.36), 0.16, 0.12),
    ],
    0.22
  )
  const shapes = shapesFromField(body, { halfExtent: leverLength + 1, cellSize: 0.035 })
  return { geometry: extrudeShapes(shapes, 0.22, 0.03), stoneX, stoneY }
}
