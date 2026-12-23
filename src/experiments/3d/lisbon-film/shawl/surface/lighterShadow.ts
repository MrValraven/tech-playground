import type { Mesh } from 'three'

export interface DrawnPart {
  start: number
  count: number
}

export function castLighterShadow(mesh: Mesh, seen: DrawnPart, cast: DrawnPart) {
  mesh.geometry.setDrawRange(seen.start, seen.count)
  mesh.onBeforeShadow = (_renderer, _scene, _camera, _shadowCamera, geometry) => geometry.setDrawRange(cast.start, cast.count)
  mesh.onAfterShadow = (_renderer, _scene, _camera, _shadowCamera, geometry) => geometry.setDrawRange(seen.start, seen.count)
}
