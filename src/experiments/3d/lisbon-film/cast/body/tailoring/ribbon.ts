import { Vector3 } from 'three'
import type { Surface } from './garmentMesh'

export interface RibbonPlan {
  path: (along: number, target: Vector3) => Vector3
  facing: (along: number, target: Vector3) => Vector3
  width: number | ((along: number) => number)
  height: number
  lean?: number
}

const STEP = 0.004

export function ribbonSurface({ path, facing, width, height, lean = 0.5 }: RibbonPlan): Surface {
  const ahead = new Vector3()
  const outward = new Vector3()
  const sideways = new Vector3()
  return (across, along, target) => {
    path(Math.min(1, along + STEP), ahead)
    path(Math.max(0, along - STEP), target)
    ahead.sub(target).normalize()
    facing(along, outward).normalize()
    sideways.crossVectors(ahead, outward).normalize()
    outward.crossVectors(sideways, ahead)
    path(along, target)
    const span = typeof width === 'function' ? width(along) : width
    const rounded = Math.max(0, 1 - Math.abs(across * 2 - 1) ** 5)
    return target.addScaledVector(sideways, (across - lean) * span).addScaledVector(outward, rounded * height)
  }
}
