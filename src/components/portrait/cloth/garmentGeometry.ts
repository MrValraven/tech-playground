import { BufferAttribute, BufferGeometry } from 'three'
import type { GarmentMesh } from './shell'

export function createGarmentGeometry({ points, normals, patterns, traits, indices, anchors, tints }: GarmentMesh) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(points, 3))
  geometry.setAttribute('normal', new BufferAttribute(normals, 4, true))
  geometry.setAttribute('pattern', new BufferAttribute(patterns, 2))
  geometry.setAttribute('traits', new BufferAttribute(traits, 4, true))
  if (anchors) geometry.setAttribute('anchor', new BufferAttribute(anchors, 3))
  if (tints) geometry.setAttribute('color', new BufferAttribute(tints, 3))
  geometry.setIndex(new BufferAttribute(indices, 1))
  return geometry
}
