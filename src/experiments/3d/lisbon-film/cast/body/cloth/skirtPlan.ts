import { Vector3 } from 'three'
import type { Physique } from '../../../../alfama-tram/people/physique'
import { LEG_BONE, legBone, SIDES, sideSign } from '../skeleton'
import { curveThrough } from '../tailoring/curves'
import type { TorsoShape } from '../tailoring/torsoShape'
import { mix } from '../turning'

export const SKIRT_COLUMNS = 40
export const SKIRT_ROWS = 14
export const PINNED_ROWS = 5
export const SKIRT_TOP = 1.043
export const SKIRT_HEM = 0.3

export interface SkirtLimb {
  bone: number
  from: Vector3
  to: Vector3
  fromRadius: number
  toRadius: number
}

export function planSkirt(physique: Physique, bodice: TorsoShape) {
  const { scale, girth } = physique
  const side = curveThrough([[SKIRT_HEM, 0.268], [0.55, 0.234], [0.74, 0.199], [0.82, 0.18], [0.88, 0.174], [0.96, 0.164]], scale, girth)
  const front = curveThrough([[SKIRT_HEM, 0.232], [0.55, 0.198], [0.74, 0.16], [0.82, 0.139], [0.88, 0.134], [0.96, 0.129]], scale, girth)
  const back = curveThrough([[SKIRT_HEM, 0.244], [0.55, 0.208], [0.74, 0.171], [0.82, 0.148], [0.88, 0.142], [0.96, 0.129]], scale, girth)
  const rest: Vector3[] = []
  for (let row = 0; row < SKIRT_ROWS; row++) {
    const height = mix(SKIRT_TOP, SKIRT_HEM, row / (SKIRT_ROWS - 1)) * scale
    for (let column = 0; column < SKIRT_COLUMNS; column++) {
      const angle = (column / SKIRT_COLUMNS) * Math.PI * 2
      const cosine = Math.cos(angle)
      const place = new Vector3(Math.sin(angle) * side(height), height, cosine * (cosine > 0 ? front(height) : back(height)))
      if (height > 0.965 * scale) bodice(angle, height, 0.003, place)
      rest.push(place)
    }
  }
  return rest
}

export function planSkirtLimbs({ scale, hip, knee, ankle, hipSpread }: Physique): SkirtLimb[] {
  return SIDES.flatMap(side => {
    const aside = sideSign(side) * hipSpread
    return [
      { bone: legBone(side, LEG_BONE.thigh), from: new Vector3(aside, hip - 0.03 * scale, 0), to: new Vector3(aside, knee, 0), fromRadius: 0.101 * scale, toRadius: 0.074 * scale },
      { bone: legBone(side, LEG_BONE.shin), from: new Vector3(aside, knee, 0), to: new Vector3(aside, ankle, -0.006 * scale), fromRadius: 0.074 * scale, toRadius: 0.055 * scale },
    ]
  })
}
