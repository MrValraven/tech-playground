import type { Ray } from 'three'
import { CLOTH_POINTS, PADDED_POINTS } from './clothGrid'
import { FORM_FIELD_CREATORS } from './formFields'
import type { DistanceFunction, FormName } from './formFields'

const FARTHEST_REACH = 40
const formDistances = new Map<FormName, DistanceFunction>()

export interface ClothHit {
  point: number
  distance: number
}

function distanceToForm(form: FormName, { origin, direction }: Ray) {
  const distanceAt = formDistances.get(form) ?? FORM_FIELD_CREATORS[form]()
  formDistances.set(form, distanceAt)
  let travelled = 0
  for (let step = 0; step < 90 && travelled < FARTHEST_REACH; step++) {
    const gap = distanceAt(
      origin.x + direction.x * travelled,
      origin.y + direction.y * travelled,
      origin.z + direction.z * travelled,
    )
    if (gap < 0.003) return travelled
    travelled += gap * 0.9
  }
  return Infinity
}

function triangleDistance(points: Float32Array, first: number, second: number, third: number, { origin, direction }: Ray) {
  const edgeX = points[second] - points[first]
  const edgeY = points[second + 1] - points[first + 1]
  const edgeZ = points[second + 2] - points[first + 2]
  const sideX = points[third] - points[first]
  const sideY = points[third + 1] - points[first + 1]
  const sideZ = points[third + 2] - points[first + 2]
  const crossX = direction.y * sideZ - direction.z * sideY
  const crossY = direction.z * sideX - direction.x * sideZ
  const crossZ = direction.x * sideY - direction.y * sideX
  const determinant = edgeX * crossX + edgeY * crossY + edgeZ * crossZ
  if (Math.abs(determinant) < 1e-12) return Infinity
  const startX = origin.x - points[first]
  const startY = origin.y - points[first + 1]
  const startZ = origin.z - points[first + 2]
  const edgeShare = (startX * crossX + startY * crossY + startZ * crossZ) / determinant
  if (edgeShare < 0 || edgeShare > 1) return Infinity
  const turnX = startY * edgeZ - startZ * edgeY
  const turnY = startZ * edgeX - startX * edgeZ
  const turnZ = startX * edgeY - startY * edgeX
  const sideShare = (direction.x * turnX + direction.y * turnY + direction.z * turnZ) / determinant
  if (sideShare < 0 || edgeShare + sideShare > 1) return Infinity
  const distance = (sideX * turnX + sideY * turnY + sideZ * turnZ) / determinant
  return distance > 0 ? distance : Infinity
}

export function pickCloth(points: Float32Array, form: FormName, ray: Ray, hit: ClothHit) {
  hit.point = -1
  hit.distance = Infinity
  for (let row = 0; row < CLOTH_POINTS - 1; row++) {
    for (let column = 0; column < CLOTH_POINTS - 1; column++) {
      const corner = ((row + 1) * PADDED_POINTS + column + 1) * 4
      const distance = Math.min(
        triangleDistance(points, corner, corner + PADDED_POINTS * 4, corner + 4, ray),
        triangleDistance(points, corner + 4, corner + PADDED_POINTS * 4, corner + PADDED_POINTS * 4 + 4, ray),
      )
      if (distance < hit.distance) {
        hit.distance = distance
        hit.point = row * CLOTH_POINTS + column
      }
    }
  }
  return hit.point >= 0 && hit.distance < distanceToForm(form, ray) + 0.02
}
