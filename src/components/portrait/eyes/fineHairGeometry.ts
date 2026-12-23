import { BufferAttribute, BufferGeometry } from 'three'
import type { HairMesh } from '../sculpt/fineHairs'

export function createFineHairGeometry({ points, normals, roots, girths, tones, indices }: HairMesh) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(points, 3))
  geometry.setAttribute('normal', new BufferAttribute(normals, 3))
  geometry.setAttribute('hairRoot', new BufferAttribute(roots, 3))
  geometry.setAttribute('girth', new BufferAttribute(girths, 1))
  geometry.setAttribute('tone', new BufferAttribute(tones, 1))
  geometry.setIndex(new BufferAttribute(indices, 1))
  return geometry
}
