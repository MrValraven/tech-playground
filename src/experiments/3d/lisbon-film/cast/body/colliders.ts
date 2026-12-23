import { Vector3 } from 'three'
import type { Physique } from '../../../alfama-tram/people/physique'
import type { Bones } from './bones'
import { ARM_BONE, armBone, BONE, LEG_BONE, legBone, SIDES, sideSign } from './skeleton'

export interface Capsule {
  name: string
  from: Vector3
  to: Vector3
  radius: number
}

interface Anchor {
  bone: number
  rest: Vector3
}

interface Limb {
  name: string
  from: Anchor
  to: Anchor
  radius: number
}

const anchor = (bone: number, x: number, y: number, z: number): Anchor => ({ bone, rest: new Vector3(x, y, z) })

function planLimbs(physique: Physique): Limb[] {
  const { scale, girth, shoulder, shoulderSpread, upperArm, forearm, hip, knee, ankle, hipSpread, chin, headHeight } = physique
  const elbow = shoulder - upperArm
  const wrist = elbow - forearm
  const limbs: Limb[] = [
    { name: 'neck', from: anchor(BONE.chest, 0, 1.4 * scale, -0.008 * scale), to: anchor(BONE.head, 0, chin + headHeight * 0.18, 0), radius: 0.056 * scale },
    { name: 'head', from: anchor(BONE.head, 0, chin + headHeight * 0.36, 0.012 * scale), to: anchor(BONE.head, 0, chin + headHeight * 0.66, -0.012 * scale), radius: headHeight * 0.4 },
    { name: 'shoulders', from: anchor(BONE.chest, shoulderSpread * 0.8, 1.365 * scale, -0.01 * scale), to: anchor(BONE.chest, -shoulderSpread * 0.8, 1.365 * scale, -0.01 * scale), radius: 0.068 * girth },
    { name: 'hips', from: anchor(BONE.pelvis, 0.075 * girth, 0.9 * scale, 0), to: anchor(BONE.pelvis, -0.075 * girth, 0.9 * scale, 0), radius: 0.125 * girth },
  ]
  for (const side of SIDES) {
    const sign = sideSign(side)
    const outward = sign * shoulderSpread
    const aside = sign * hipSpread
    limbs.push(
      { name: `${side}Chest`, from: anchor(BONE.chest, sign * 0.055 * girth, 1.08 * scale, 0.004), to: anchor(BONE.chest, sign * 0.062 * girth, 1.29 * scale, 0.006), radius: 0.118 * girth },
      { name: `${side}UpperArm`, from: anchor(armBone(side, ARM_BONE.armRoot), outward, shoulder, 0), to: anchor(armBone(side, ARM_BONE.armEnd), outward, elbow, 0), radius: 0.053 * scale },
      { name: `${side}Forearm`, from: anchor(armBone(side, ARM_BONE.foreRoot), outward, elbow, 0), to: anchor(armBone(side, ARM_BONE.foreRoot), outward, wrist, 0), radius: 0.042 * scale },
      { name: `${side}Thigh`, from: anchor(legBone(side, LEG_BONE.thigh), aside, hip - 0.06 * scale, 0), to: anchor(legBone(side, LEG_BONE.thigh), aside, knee, 0), radius: 0.082 * scale },
      { name: `${side}Shin`, from: anchor(legBone(side, LEG_BONE.shin), aside, knee, 0), to: anchor(legBone(side, LEG_BONE.shin), aside, ankle, 0), radius: 0.055 * scale }
    )
  }
  return limbs
}

export function createColliders(physique: Physique, bones: Bones) {
  const limbs = planLimbs(physique)
  const capsules: Capsule[] = limbs.map(({ name, radius }) => ({ name, from: new Vector3(), to: new Vector3(), radius }))
  return {
    capsules,
    update() {
      limbs.forEach(({ from, to }, index) => {
        bones.carry(from.bone, from.rest, capsules[index].from)
        bones.carry(to.bone, to.rest, capsules[index].to)
      })
    },
  }
}
