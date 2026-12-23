import { Frustum, Sphere } from 'three'
import type { Box3, InstancedMesh, Mesh } from 'three'

const DRAW_COST_IN_TRIANGLES = 10000

export interface Chunk {
  mesh: Mesh
  box: Box3
  triangles: number
}

function standStill(mesh: Mesh | InstancedMesh, box: Box3) {
  const sphere = box.getBoundingSphere(new Sphere())
  if ('boundingSphere' in mesh) mesh.boundingSphere = sphere
  else mesh.geometry.boundingSphere = sphere
  mesh.frustumCulled = false
  mesh.matrixAutoUpdate = false
  mesh.matrixWorldAutoUpdate = false
}

export function cullAlone({ mesh, box }: Chunk) {
  standStill(mesh, box)
  mesh.intersectsFrustum = view => !(view instanceof Frustum) || view.intersectsBox(box)
  return mesh
}

export function cullTogether(whole: Chunk, chunks: Chunk[]) {
  const isSeen = chunks.map(() => false)
  let isWholeCheaper = false
  standStill(whole.mesh, whole.box)
  whole.mesh.intersectsFrustum = view => {
    let cost = 0
    chunks.forEach(({ box, triangles }, index) => {
      isSeen[index] = !(view instanceof Frustum) || view.intersectsBox(box)
      if (isSeen[index]) cost += triangles + DRAW_COST_IN_TRIANGLES
    })
    isWholeCheaper = cost > whole.triangles + DRAW_COST_IN_TRIANGLES
    return isWholeCheaper
  }
  chunks.forEach(({ mesh, box }, index) => {
    standStill(mesh, box)
    mesh.intersectsFrustum = () => !isWholeCheaper && isSeen[index]
    whole.mesh.add(mesh)
  })
  return whole.mesh
}
