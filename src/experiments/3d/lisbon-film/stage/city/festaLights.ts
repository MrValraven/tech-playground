import { InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, PlaneGeometry } from 'three'
import type { Vector3 } from 'three'
import type { GlowPoint, LightPool } from '../../../alfama-tram/festas/dressing'
import { festoonGlowMaterial, lightPoolMaterial, smokeMaterial } from '../../../alfama-tram/festas/materials'
import { createRandom } from '../../../alfama-tram/random'

const PUFFS_PER_SOURCE = 11
const POOL_LAYERS = 3

function createBillboards(count: number) {
  const plane = new PlaneGeometry()
  const geometry = new InstancedBufferGeometry()
  geometry.index = plane.index
  geometry.setAttribute('position', plane.attributes.position)
  geometry.setAttribute('uv', plane.attributes.uv)
  geometry.instanceCount = count
  return geometry
}

const perBillboard = (values: number[], size: number) => new InstancedBufferAttribute(new Float32Array(values), size)

export function createGlows(glows: GlowPoint[]) {
  const geometry = createBillboards(glows.length)
  const centers = glows.flatMap(({ center }) => center.toArray())
  const swings = glows.flatMap(({ swing, reach }) => [swing.direction.x, swing.direction.z, reach, swing.phase])
  const tints = glows.flatMap(({ color, size, isEmber }) => [color.r, color.g, color.b, isEmber ? -size : size])
  geometry.setAttribute('center', perBillboard(centers, 3))
  geometry.setAttribute('swing', perBillboard(swings, 4))
  geometry.setAttribute('tint', perBillboard(tints, 4))
  const mesh = new Mesh(geometry, festoonGlowMaterial)
  mesh.frustumCulled = false
  mesh.renderOrder = 6
  return mesh
}

export function createSmoke(sources: Vector3[]) {
  const random = createRandom(24)
  const puffs = sources.flatMap(source =>
    Array.from({ length: PUFFS_PER_SOURCE }, (_, puff) => ({
      source,
      traits: [(puff + random() * 0.7) / PUFFS_PER_SOURCE, 0.17, random(), random() * 6],
    }))
  )
  const geometry = createBillboards(puffs.length)
  geometry.setAttribute('source', perBillboard(puffs.flatMap(({ source }) => source.toArray()), 3))
  geometry.setAttribute('puff', perBillboard(puffs.flatMap(({ traits }) => traits), 4))
  const mesh = new Mesh(geometry, smokeMaterial)
  mesh.frustumCulled = false
  mesh.renderOrder = 7
  return mesh
}

export function createLightPools(pools: LightPool[]) {
  const plane = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
  const mesh = new InstancedMesh(plane, lightPoolMaterial, pools.length * POOL_LAYERS)
  const matrix = new Matrix4()
  pools.forEach(({ center, radius }, index) => {
    matrix.makeScale(radius, 1, radius).setPosition(center)
    for (let layer = 0; layer < POOL_LAYERS; layer++) mesh.setMatrixAt(index * POOL_LAYERS + layer, matrix)
  })
  mesh.frustumCulled = false
  mesh.renderOrder = 2
  return mesh
}
