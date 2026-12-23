import { Vector3 } from 'three'
import type { Physique } from '../../../alfama-tram/people/physique'
import type { Bones } from './bones'
import { ARM_BONE, armBone, BONE } from './skeleton'
import type { TorsoShape } from './tailoring/torsoShape'
import { facingOf } from './tailoring/trimmings'

export type Place = 'leftShoulder' | 'rightShoulder' | 'leftBlade' | 'rightBlade' | 'back' | 'waistBehind' | 'heart'

interface Spot {
  angle: number
  height: number
  bone: number
}

const places: Record<Place, Spot> = {
  leftShoulder: { angle: Math.PI * 0.55, height: 1.418, bone: armBone('left', ARM_BONE.clavicle) },
  rightShoulder: { angle: Math.PI * -0.55, height: 1.418, bone: armBone('right', ARM_BONE.clavicle) },
  leftBlade: { angle: Math.PI - 0.62, height: 1.285, bone: BONE.chest },
  rightBlade: { angle: Math.PI + 0.62, height: 1.285, bone: BONE.chest },
  back: { angle: Math.PI, height: 1.22, bone: BONE.chest },
  waistBehind: { angle: Math.PI, height: 1.11, bone: BONE.belly },
  heart: { angle: 0.36, height: 1.335, bone: BONE.chest },
}

const CLOTH = 0.005

export function createTouchable({ scale }: Physique, worn: TorsoShape, bones: Bones) {
  const rests = Object.fromEntries(
    Object.entries(places).map(([place, { angle, height, bone }]) => [
      place,
      { bone, spot: worn(angle, height * scale, CLOTH, new Vector3()), outward: facingOf(worn, angle, height * scale, new Vector3()) },
    ])
  ) as Record<Place, { bone: number; spot: Vector3; outward: Vector3 }>

  return (place: Place, spot: Vector3, outward: Vector3, cover = 0) => {
    const rest = rests[place]
    outward.copy(rest.outward).applyQuaternion(bones.turns[rest.bone])
    return bones.carry(rest.bone, rest.spot, spot).addScaledVector(outward, cover)
  }
}
