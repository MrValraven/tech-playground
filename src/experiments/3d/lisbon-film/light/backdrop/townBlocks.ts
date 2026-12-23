import { Box3, BufferAttribute, BufferGeometry, InstancedMesh, Vector3 } from 'three'
import type { Color, Material, Matrix4, Mesh } from 'three'

export type TownSpot = [x: number, z: number]

export function splitIntoBlocks<Resident>(residents: Resident[], spotOf: (resident: Resident) => TownSpot, mostResidents: number): Resident[][] {
  if (residents.length <= mostResidents) return residents.length > 0 ? [residents] : []
  const spots = residents.map(spotOf)
  const spreadAlong = (axis: 0 | 1) => {
    const places = spots.map(spot => spot[axis])
    return Math.max(...places) - Math.min(...places)
  }
  const axis = spreadAlong(0) >= spreadAlong(1) ? 0 : 1
  const ordered = residents.toSorted((one, other) => spotOf(one)[axis] - spotOf(other)[axis])
  const half = ordered.length >> 1
  return [ordered.slice(0, half), ordered.slice(half)].flatMap(part => splitIntoBlocks(part, spotOf, mostResidents))
}

export function splitBySide<Resident>(residents: Resident[], placeAcross: (resident: Resident) => number): Resident[][] {
  const west = residents.filter(resident => placeAcross(resident) < 0)
  const east = residents.filter(resident => placeAcross(resident) >= 0)
  return [west, east].filter(({ length }) => length > 0)
}

export function cullByBox<Building extends Mesh>(mesh: Building, box: Box3): Building {
  mesh.intersectsFrustum = view => view.intersectsBox(box)
  mesh.matrixAutoUpdate = false
  return mesh
}

export function plantInstances(geometry: BufferGeometry, material: Material, matrices: Matrix4[], colors: Color[]) {
  const mesh = new InstancedMesh(geometry, material, matrices.length)
  matrices.forEach((matrix, index) => {
    mesh.setMatrixAt(index, matrix)
    mesh.setColorAt(index, colors[index])
  })
  mesh.computeBoundingBox()
  return cullByBox(mesh, mesh.boundingBox ?? new Box3())
}

const TRIANGLE = 3
const corner = new Vector3()

export function splitGeometryBySide(geometry: BufferGeometry) {
  const { position } = geometry.attributes
  const triangles = Array.from({ length: position.count / TRIANGLE }, (_, triangle) => triangle * TRIANGLE)
  const middleAcross = (first: number) => position.getX(first) + position.getX(first + 1) + position.getX(first + 2)
  return splitBySide(triangles, middleAcross).map(side => {
    const shape = new BufferGeometry()
    for (const [name, { array, itemSize }] of Object.entries(geometry.attributes)) {
      const kept = new Float32Array(side.length * TRIANGLE * itemSize)
      side.forEach((first, index) => kept.set(array.subarray(first * itemSize, (first + TRIANGLE) * itemSize), index * TRIANGLE * itemSize))
      shape.setAttribute(name, new BufferAttribute(kept, itemSize))
    }
    const box = new Box3()
    const { position: placed } = shape.attributes
    for (let index = 0; index < placed.count; index++) box.expandByPoint(corner.fromBufferAttribute(placed, index))
    return { shape, box }
  })
}
