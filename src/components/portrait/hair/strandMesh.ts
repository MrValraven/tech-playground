import {
  BufferAttribute,
  DataTexture,
  FloatType,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  RGBAFormat,
  UnsignedByteType,
} from 'three'
import { hairUniforms } from './hairMotion'
import { createStrandMaterials } from './strandMaterial'
import type { HairTones } from './strandMaterial'
import { LOOK_SIZE, SHADOW_STRANDS, STRANDS_PER_ROW } from './strandSet'
import type { StrandSet } from './strandSet'

function createRibbonGeometry({ strandCount, pointsPerStrand, looks }: StrandSet) {
  const geometry = new InstancedBufferGeometry()
  const corners = new Float32Array(pointsPerStrand * 2 * 3)
  const indices = new Uint16Array((pointsPerStrand - 1) * 6)
  for (let point = 0; point < pointsPerStrand; point++) {
    corners.set([point, -1, 0, point, 1, 0], point * 6)
    if (point === pointsPerStrand - 1) continue
    const corner = point * 2
    indices.set([corner, corner + 1, corner + 3, corner, corner + 3, corner + 2], point * 6)
  }
  geometry.setAttribute('position', new BufferAttribute(corners, 3))
  geometry.setAttribute('strandLook', new InstancedBufferAttribute(looks, LOOK_SIZE))
  geometry.setIndex(new BufferAttribute(indices, 1))
  geometry.instanceCount = strandCount
  return geometry
}

interface StrandMeshOptions {
  tones: HairTones
  isLoose: boolean
  rootSpan: number
}

export function createStrandMesh(set: StrandSet, { tones, isLoose, rootSpan }: StrandMeshOptions) {
  const { strandCount, pointsPerStrand } = set
  const columns = STRANDS_PER_ROW * pointsPerStrand
  const rows = set.places.length / 4 / columns
  const places = new DataTexture(set.places, columns, rows, RGBAFormat, FloatType)
  const shades = new DataTexture(set.shades, columns, rows, RGBAFormat, UnsignedByteType)
  places.needsUpdate = true
  shades.needsUpdate = true
  const geometry = createRibbonGeometry(set)
  const { surface, depth } = createStrandMaterials({ places, shades, pointsPerStrand, strandCount, rootSpan }, tones, isLoose)
  const mesh = new Mesh(geometry, surface)
  mesh.frustumCulled = false
  mesh.receiveShadow = true
  mesh.castShadow = !isLoose
  mesh.renderOrder = isLoose ? 1 : 0
  mesh.customDepthMaterial = depth
  mesh.onBeforeShadow = () => {
    geometry.instanceCount = SHADOW_STRANDS
  }
  mesh.onBeforeRender = () => {
    geometry.instanceCount = Math.ceil(strandCount * hairUniforms.strandDetail.value)
  }
  const dispose = () => {
    for (const asset of [geometry, surface, depth, places, shades]) asset.dispose()
  }
  return { mesh, dispose }
}
