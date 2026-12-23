import { CatmullRomCurve3, Matrix4, TubeGeometry, Vector3 } from 'three'
import type { Curve } from 'three'
import type { Rgb } from '../engine/colour'
import type { SolidPart } from '../engine/flowerModel'

export function leafStand(origin: Vector3, direction: Vector3, faceNormal: Vector3, size: number) {
  const along = direction.clone().normalize()
  const face = faceNormal.clone().addScaledVector(along, -faceNormal.dot(along)).normalize()
  const outward = face.clone().negate()
  const side = new Vector3().crossVectors(outward, along)
  return new Matrix4()
    .makeBasis(outward, along, side)
    .scale(new Vector3().setScalar(size))
    .setPosition(origin)
}

export function curveThrough(points: Vector3[]) {
  return new CatmullRomCurve3(points, false, 'centripetal')
}

export function taperedStem(
  curve: Curve<Vector3>,
  segments: number,
  baseRadius: number,
  tipRadius: number,
  colour: Rgb,
): SolidPart {
  const geometry = new TubeGeometry(curve, segments, baseRadius, 6, false)
  const { position, normal, uv } = geometry.attributes
  for (let vertex = 0; vertex < position.count; vertex++) {
    const inset = (baseRadius - tipRadius) * uv.getX(vertex)
    position.setXYZ(
      vertex,
      position.getX(vertex) - normal.getX(vertex) * inset,
      position.getY(vertex) - normal.getY(vertex) * inset,
      position.getZ(vertex) - normal.getZ(vertex) * inset,
    )
  }
  return { geometry, colour, finish: 'stem', translucency: 0.15, gloss: 0.3, sheen: 0.2 }
}
