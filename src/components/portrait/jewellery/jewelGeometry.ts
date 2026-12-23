import { BufferAttribute, BufferGeometry, InstancedBufferAttribute, InstancedMesh } from 'three'
import type { Material } from 'three'
import type { GlazeMesh, LinkSet, MetalMesh, ShadeMesh } from './jewelMeshes'

export function createMetalGeometry({ points, normals, outward, finish, indices }: MetalMesh) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(points, 3))
  geometry.setAttribute('normal', new BufferAttribute(normals, 3))
  geometry.setAttribute('outward', new BufferAttribute(outward, 3))
  geometry.setAttribute('finish', new BufferAttribute(finish, 2))
  geometry.setIndex(new BufferAttribute(indices, 1))
  return geometry
}

export function createGlazeGeometry({ points, normals, tint, secondTint, beadPlace, glaze, indices }: GlazeMesh) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(points, 3))
  geometry.setAttribute('normal', new BufferAttribute(normals, 3))
  geometry.setAttribute('tint', new BufferAttribute(tint, 3))
  geometry.setAttribute('secondTint', new BufferAttribute(secondTint, 3))
  geometry.setAttribute('beadPlace', new BufferAttribute(beadPlace, 4))
  geometry.setAttribute('glaze', new BufferAttribute(glaze, 3))
  geometry.setIndex(new BufferAttribute(indices, 1))
  return geometry
}

export function createShadeGeometry({ points, shade, indices }: ShadeMesh) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(points, 3))
  geometry.setAttribute('shade', new BufferAttribute(shade, 1))
  geometry.setIndex(new BufferAttribute(indices, 1))
  return geometry
}

export function createChainMesh({ link, matrices, outward }: LinkSet, surface: Material, depth: Material) {
  const geometry = createMetalGeometry(link)
  geometry.setAttribute('outward', new InstancedBufferAttribute(outward, 3))
  const chain = new InstancedMesh(geometry, surface, matrices.length / 16)
  chain.instanceMatrix = new InstancedBufferAttribute(matrices, 16)
  chain.customDepthMaterial = depth
  chain.castShadow = true
  chain.receiveShadow = true
  chain.frustumCulled = false
  return chain
}
