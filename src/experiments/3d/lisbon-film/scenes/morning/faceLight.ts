import { Vector3 } from 'three'
import type { Performer } from '../../cast/performer'
import { lightFace } from '../../light/rig/faceLight'
import type { FaceLight } from '../../light/rig/faceLight'
import type { CameraPose, CharacterRig, LightPlan } from '../../screenplay/shot'

export const MORNING: LightPlan = { hour: 8.4 }

export function createMorningFaceLight(strengths: Pick<FaceLight, 'source' | 'key' | 'fill' | 'rim'>) {
  const subject = new Vector3()
  const plan: LightPlan = { ...MORNING }
  return {
    plan,
    follow(performer: Performer, camera: CameraPose) {
      performer.eyes(subject)
      plan.rig = lightFace({ ...strengths, subject, camera: camera.position })
    },
  }
}

export function createCabinLight(rig: Omit<CharacterRig, 'subject'>) {
  const subject = new Vector3()
  const plan: LightPlan = { ...MORNING, rig: { ...rig, subject } }
  return { plan, follow: (performer: Performer) => performer.eyes(subject) }
}
