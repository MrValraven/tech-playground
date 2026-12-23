import { Box3, BufferAttribute, BufferGeometry, Mesh, Vector3 } from 'three'
import type { Material } from 'three'
import type { ChunkSize } from './chunkSizes'
import { cullAlone, cullTogether } from './sharedCulling'
import { splitInSpace } from './splitInSpace'

const CORNERS = 3

function measureTriangleCenters({ array, count }: BufferAttribute) {
  const centers = new Float32Array(count)
  for (let offset = 0; offset < array.length; offset++) {
    const triangle = Math.floor(offset / 9)
    centers[triangle * 3 + (offset % 3)] += array[offset] / CORNERS
  }
  return centers
}

function pickTriangles(source: BufferGeometry, triangles: Uint32Array) {
  const picked = new BufferGeometry()
  for (const [name, attribute] of Object.entries(source.attributes)) picked.setAttribute(name, attribute)
  const corners = new Uint32Array(triangles.length * CORNERS)
  triangles.forEach((triangle, index) => {
    for (let corner = 0; corner < CORNERS; corner++) corners[index * CORNERS + corner] = triangle * CORNERS + corner
  })
  picked.setIndex(new BufferAttribute(corners, 1))
  return picked
}

const spot = new Vector3()

function boxAround({ attributes: { position }, index }: BufferGeometry, padding: number) {
  const box = new Box3()
  const cornerCount = (index ?? position).count
  for (let corner = 0; corner < cornerCount; corner++) box.expandByPoint(spot.fromBufferAttribute(position, index ? index.getX(corner) : corner))
  return box.expandByScalar(padding)
}

interface WallOptions {
  name: string
  material: Material
  shadowMaterial?: Material
  hasShadow: boolean
  isShaded?: boolean
  size: ChunkSize
  padding?: number
}

export function createWallChunks(
  geometry: BufferGeometry,
  { name, material, shadowMaterial, hasShadow, isShaded = true, size, padding = 0 }: WallOptions
) {
  const source = geometry.index ? geometry.toNonIndexed() : geometry
  const createChunk = (shape: BufferGeometry) => {
    const mesh = new Mesh(shape, material)
    mesh.name = name
    mesh.castShadow = hasShadow
    mesh.receiveShadow = isShaded
    if (shadowMaterial) mesh.customDepthMaterial = shadowMaterial
    return { mesh, box: boxAround(shape, padding), triangles: (shape.index ?? shape.attributes.position).count / CORNERS }
  }
  const groups = splitInSpace(measureTriangleCenters(source.attributes.position as BufferAttribute), 1, size)
  const whole = createChunk(source)
  if (groups.length === 1) return cullAlone(whole)
  return cullTogether(
    whole,
    groups.map(triangles => createChunk(pickTriangles(source, triangles)))
  )
}
