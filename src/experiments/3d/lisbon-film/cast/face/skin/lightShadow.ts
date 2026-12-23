import type { Mesh } from 'three'

export function castWithFewerFaces(mesh: Mesh, shown: readonly number[], casting: readonly number[]) {
  const { geometry } = mesh
  geometry.setIndex([...shown, ...casting])
  geometry.setDrawRange(0, shown.length)
  mesh.castShadow = true
  mesh.onBeforeShadow = () => geometry.setDrawRange(shown.length, casting.length)
  mesh.onAfterShadow = () => geometry.setDrawRange(0, shown.length)
}
