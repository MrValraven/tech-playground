import { CatmullRomCurve3, Vector3 } from 'three'
import type { Vector3Tuple } from 'three'
import { clamp } from '../../screenplay/easing'

export function curveThrough(points: readonly Vector3Tuple[]) {
  const curve = new CatmullRomCurve3(
    points.map(point => new Vector3(...point)),
    false,
    'centripetal'
  )
  curve.arcLengthDivisions = 400
  curve.updateArcLengths()
  return (share: number, target: Vector3) => curve.getPointAt(clamp(share, 0, 1), target)
}
