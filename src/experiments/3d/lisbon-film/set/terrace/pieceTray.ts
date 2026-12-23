import { Group, Mesh } from 'three'
import type { BufferGeometry, Material, Matrix4 } from 'three'
import { finishes } from '../../../alfama-tram/finishes'
import { joined } from './shapeTools'
import { terraceFinishes } from './terraceFinishes'
import type { TerraceFinish } from './terraceFinishes'

const trayMaterials = { ...terraceFinishes, iron: finishes.iron, stone: finishes.stone, tile: finishes.cobaltRosette }

export type TrayFinish = keyof typeof trayMaterials | TerraceFinish

export function createPieceTray() {
  const pieces = new Map<TrayFinish, BufferGeometry[]>()

  return {
    add(finish: TrayFinish, geometry: BufferGeometry, frame?: Matrix4) {
      if (frame) geometry.applyMatrix4(frame)
      const waiting = pieces.get(finish)
      if (waiting) waiting.push(geometry)
      else pieces.set(finish, [geometry])
    },
    build(materials: Partial<Record<TrayFinish, Material>> = {}) {
      const group = new Group()
      pieces.forEach((geometries, finish) => {
        const mesh = new Mesh(joined(geometries), materials[finish] ?? trayMaterials[finish])
        mesh.castShadow = true
        mesh.receiveShadow = true
        group.add(mesh)
      })
      return group
    },
  }
}

export type PieceTray = ReturnType<typeof createPieceTray>

export function disposeMeshes(group: Group) {
  group.traverse(part => {
    if (part instanceof Mesh) (part as Mesh).geometry.dispose()
  })
}
