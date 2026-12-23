import type { Vector3 } from 'three'
import { FLOOR } from './lineShape'
import { mix } from './shapeTools'

export const BASKET = {
  x: 13.56,
  seat: FLOOR + 0.4925,
  z: 5.925,
  height: 0.178,
  nest: 0.108,
  stakes: 42,
  bottom: { x: 0.194, z: 0.137 },
  top: { x: 0.226, z: 0.167 },
}

const SQUARENESS = 3.6

export function roundedReach(angle: number, halfX: number, halfZ: number) {
  return (Math.abs(Math.cos(angle) / halfX) ** SQUARENESS + Math.abs(Math.sin(angle) / halfZ) ** SQUARENESS) ** (-1 / SQUARENESS)
}

export function basketRing(angle: number, height: number, outward: number, target: Vector3) {
  const share = Math.max(0, height / BASKET.height) ** 0.75
  const reach = roundedReach(angle, mix(BASKET.bottom.x, BASKET.top.x, share), mix(BASKET.bottom.z, BASKET.top.z, share)) + outward
  return target.set(Math.cos(angle) * reach, height, Math.sin(angle) * reach)
}
