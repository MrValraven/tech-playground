import { Vector3 } from 'three'
import type { Performer } from '../../cast/performer'
import { lightFace } from '../../light/rig/faceLight'
import type { FaceLight } from '../../light/rig/faceLight'
import type { CameraPose, LightPlan } from '../../screenplay/shot'

export function sunOnFace(hour: number, strengths: Pick<FaceLight, 'key' | 'fill' | 'rim'>) {
  const subject = new Vector3()
  const plan: LightPlan = { hour }
  return {
    plan,
    follow(performer: Performer, camera: CameraPose) {
      performer.eyes(subject)
      plan.rig = lightFace({ ...strengths, source: 'sun', subject, camera: camera.position })
    },
  }
}
