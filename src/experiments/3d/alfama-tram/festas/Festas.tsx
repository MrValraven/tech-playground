import { useEffect, useMemo } from 'react'
import { InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, PlaneGeometry } from 'three'
import type { BufferGeometry, Vector3 } from 'three'
import { useFrame } from '@react-three/fiber'
import { glowMaterial } from '../glow'
import type { PieceBatch } from '../geometryKit'
import { createRandom } from '../random'
import type { GlowPoint, LightPool } from './dressing'
import { bakePropLamplight } from './lamplight'
import type { Lamp } from './lamplight'
import {
  festoonGlowMaterial,
  glassMaterial,
  lightPoolMaterial,
  paperMaterial,
  paperShadowMaterial,
  signMaterial,
  smokeMaterial,
  solidMaterial,
} from './materials'
import { dressNeighbourhood } from './plan'
import { propDefinitions } from './props'
import type { PropName } from './props'

const PUFFS_PER_SOURCE = 11
const POOL_LAYERS = 3

function createProp(name: PropName, { matrices, colors }: PieceBatch, lamps: Lamp[]) {
  const { geometry: shape, hasShadow, isGlass } = propDefinitions[name]
  const geometry = bakePropLamplight(shape.clone(), matrices, lamps)
  const mesh = new InstancedMesh(geometry, isGlass ? glassMaterial : solidMaterial, matrices.length)
  matrices.forEach((matrix, index) => {
    mesh.setMatrixAt(index, matrix)
    mesh.setColorAt(index, colors[index])
  })
  mesh.castShadow = hasShadow
  mesh.receiveShadow = !isGlass
  mesh.computeBoundingSphere()
  return mesh
}

function createBillboards(count: number) {
  const plane = new PlaneGeometry()
  const geometry = new InstancedBufferGeometry()
  geometry.index = plane.index
  geometry.setAttribute('position', plane.attributes.position)
  geometry.setAttribute('uv', plane.attributes.uv)
  geometry.instanceCount = count
  return geometry
}

function createGlowGeometry(glows: GlowPoint[]) {
  const geometry = createBillboards(glows.length)
  const centers = glows.flatMap(({ center }) => center.toArray())
  const swings = glows.flatMap(({ swing, reach }) => [swing.direction.x, swing.direction.z, reach, swing.phase])
  const tints = glows.flatMap(({ color, size, isEmber }) => [color.r, color.g, color.b, isEmber ? -size : size])
  geometry.setAttribute('center', new InstancedBufferAttribute(new Float32Array(centers), 3))
  geometry.setAttribute('swing', new InstancedBufferAttribute(new Float32Array(swings), 4))
  geometry.setAttribute('tint', new InstancedBufferAttribute(new Float32Array(tints), 4))
  return geometry
}

function createSmokeGeometry(sources: Vector3[]) {
  const random = createRandom(24)
  const puffs = sources.flatMap(source =>
    Array.from({ length: PUFFS_PER_SOURCE }, (_, puff) => ({
      source,
      traits: [(puff + random() * 0.7) / PUFFS_PER_SOURCE, 0.17, random(), random() * 6],
    }))
  )
  const geometry = createBillboards(puffs.length)
  geometry.setAttribute('source', new InstancedBufferAttribute(new Float32Array(puffs.flatMap(({ source }) => source.toArray())), 3))
  geometry.setAttribute('puff', new InstancedBufferAttribute(new Float32Array(puffs.flatMap(({ traits }) => traits)), 4))
  return geometry
}

function createPools(pools: LightPool[]) {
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

function assembleFestas() {
  const { sturdy, fine, signs, paper, lightStrings, props, glows, pools, smokes, lamps } = dressNeighbourhood()
  return {
    sturdy,
    fine,
    signs,
    paper,
    lightStrings,
    glow: createGlowGeometry(glows),
    smoke: createSmokeGeometry(smokes),
    poolMesh: createPools(pools),
    propMeshes: props.map(({ piece, batch }) => createProp(piece, batch, lamps)),
  }
}

export default function Festas() {
  const { sturdy, fine, signs, paper, lightStrings, glow, smoke, poolMesh, propMeshes } = useMemo(() => assembleFestas(), [])

  useEffect(
    () => () => {
      const geometries: BufferGeometry[] = [sturdy, fine, signs, paper, lightStrings, glow, smoke, poolMesh.geometry]
      geometries.forEach(geometry => geometry.dispose())
      poolMesh.dispose()
      propMeshes.forEach(mesh => {
        mesh.geometry.dispose()
        mesh.dispose()
      })
    },
    [sturdy, fine, signs, paper, lightStrings, glow, smoke, poolMesh, propMeshes]
  )

  useFrame(() => {
    signMaterial.emissiveIntensity = glowMaterial.uniforms.lampShare.value * 0.42
  })

  return (
    <group name="festas">
      <mesh castShadow receiveShadow geometry={sturdy} material={solidMaterial} />
      <mesh receiveShadow geometry={fine} material={solidMaterial} />
      <mesh receiveShadow geometry={signs} material={signMaterial} />
      <mesh
        castShadow
        receiveShadow
        frustumCulled={false}
        geometry={paper}
        material={paperMaterial}
        customDepthMaterial={paperShadowMaterial}
      />
      <mesh frustumCulled={false} geometry={lightStrings} material={paperMaterial} />
      {propMeshes.map(mesh => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
      <primitive object={poolMesh} />
      <mesh frustumCulled={false} geometry={glow} material={festoonGlowMaterial} renderOrder={6} />
      <mesh frustumCulled={false} geometry={smoke} material={smokeMaterial} renderOrder={7} />
    </group>
  )
}
