import { BufferAttribute, BufferGeometry } from 'three'
import type { SurfaceMesh } from '../sculpt/surfaceMesh'

export function createSkinGeometry({ points, normals, hollows, thinness, growth, indices }: SurfaceMesh) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(points, 3))
  geometry.setAttribute('normal', new BufferAttribute(normals, 3))
  geometry.setAttribute('hollow', new BufferAttribute(hollows, 1))
  geometry.setAttribute('thinness', new BufferAttribute(thinness, 1))
  if (growth) geometry.setAttribute('growth', new BufferAttribute(growth, 1))
  geometry.setIndex(new BufferAttribute(indices, 1))
  return geometry
}
