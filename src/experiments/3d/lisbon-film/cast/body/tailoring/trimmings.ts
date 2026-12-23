import { Vector3 } from 'three'
import { anyAcross } from '../turning'
import type { ClothFinish, GarmentMesh, Surface } from './garmentMesh'
import type { InfluenceAt } from './influences'
import type { TorsoShape } from './torsoShape'

const SPAN = 0.012
const ahead = new Vector3()
const behind = new Vector3()
const upper = new Vector3()

export function facingOf(shape: TorsoShape, angle: number, height: number, target: Vector3) {
  shape(angle + SPAN * 4, height, 0, ahead)
  shape(angle - SPAN * 4, height, 0, behind)
  ahead.sub(behind)
  shape(angle, height + SPAN, 0, upper)
  shape(angle, height - SPAN, 0, behind)
  upper.sub(behind)
  return target.crossVectors(ahead, upper).normalize()
}

export interface ButtonPlan extends ClothFinish {
  centre: Vector3
  facing: Vector3
  radius: number
  height: number
  isDomed?: boolean
}

export function sewButton(mesh: GarmentMesh, plan: ButtonPlan) {
  const { centre, facing, radius, height, isDomed = false } = plan
  const outward = facing.clone().normalize()
  const across = anyAcross(outward, new Vector3())
  const upward = new Vector3().crossVectors(outward, across)
  const pinned: InfluenceAt = () => plan.joints(centre.x, centre.y, centre.z)
  const profile = isDomed
    ? [[0.72, -0.5], [0.98, 0.1], [1, 0.45], [0.9, 0.72], [0.7, 0.88], [0.4, 0.98], [0.02, 1]]
    : [[0.8, -0.5], [1, 0.2], [1, 0.7], [0.93, 0.95], [0.82, 1], [0.7, 0.7], [0.02, 0.62]]
  const surface: Surface = (share, along, target) => {
    const angle = share * Math.PI * 2
    const level = along * (profile.length - 1)
    const below = Math.min(profile.length - 2, Math.floor(level))
    const mixed = level - below
    const reach = (profile[below][0] * (1 - mixed) + profile[below + 1][0] * mixed) * radius
    const rise = (profile[below][1] * (1 - mixed) + profile[below + 1][1] * mixed) * height
    return target
      .copy(centre)
      .addScaledVector(across, Math.cos(angle) * reach)
      .addScaledVector(upward, Math.sin(angle) * reach)
      .addScaledVector(outward, rise)
  }
  mesh.sheet({ ...plan, joints: pinned, columns: 12, rows: 6, surface, isClosed: true, isOutlined: false, weaveSize: [radius * 6, radius * 2] })
}
