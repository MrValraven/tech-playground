import { Box3, InstancedMesh, Vector3 } from 'three'
import type { BufferGeometry, Material, Matrix4 } from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import type { PieceBatch } from '../../../alfama-tram/geometryKit'
import type { ChunkSize } from './chunkSizes'
import { cullAlone, cullTogether } from './sharedCulling'
import { splitInSpace } from './splitInSpace'

const SAME_CORNER = 1e-6

const middle = new Vector3()

function measureCenters(geometry: BufferGeometry, matrices: Matrix4[]) {
  geometry.computeBoundingBox()
  const localMiddle = (geometry.boundingBox ?? new Box3()).getCenter(new Vector3())
  const centers = new Float32Array(matrices.length * 3)
  matrices.forEach((matrix, index) => middle.copy(localMiddle).applyMatrix4(matrix).toArray(centers, index * 3))
  return centers
}

interface PieceOptions {
  name: string
  geometry: BufferGeometry
  dress?: (geometry: BufferGeometry, matrices: Matrix4[]) => BufferGeometry
  material: Material
  hasShadow: boolean
  isShaded?: boolean
  size: ChunkSize
}

export function createPieceChunks(
  { matrices, colors }: PieceBatch,
  { name, geometry, dress, material, hasShadow, isShaded = true, size }: PieceOptions
) {
  const light = mergeVertices(geometry, SAME_CORNER)
  const trianglesEach = (light.index ?? light.attributes.position).count / 3
  const groups = splitInSpace(measureCenters(light, matrices), trianglesEach, size)
  const createChunk = (members: Uint32Array) => {
    const placements = Array.from(members, member => matrices[member])
    const mesh = new InstancedMesh(dress ? dress(light.clone(), placements) : light, material, members.length)
    placements.forEach((matrix, index) => {
      mesh.setMatrixAt(index, matrix)
      mesh.setColorAt(index, colors[members[index]])
    })
    mesh.name = name
    mesh.castShadow = hasShadow
    mesh.receiveShadow = isShaded
    mesh.computeBoundingBox()
    return { mesh, box: mesh.boundingBox ?? new Box3(), triangles: members.length * trianglesEach }
  }
  if (groups.length === 1) return cullAlone(createChunk(groups[0]))
  return cullTogether(createChunk(Uint32Array.from(matrices.keys())), groups.map(createChunk))
}
