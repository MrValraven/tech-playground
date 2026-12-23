import { BufferAttribute, BufferGeometry, Mesh, MeshStandardMaterial } from 'three'
import { POSE_GLSL, poseUniforms } from '../figure/pose'
import type { ScalpCap } from './scalpCap'

const NO_PARTING_GLSL = '\nfloat partingLineAt(vec3 rest) { return 0.0; }\n'

export interface ScalpCapLook {
  name: string
  color: string
  partingGlsl?: string
}

const CAP_PARS_GLSL = /* glsl */ `
varying float vCover;
varying vec3 vRest;
`

export function createScalpCapMesh({ points, normals, cover, indices }: ScalpCap, { name, color, partingGlsl = NO_PARTING_GLSL }: ScalpCapLook) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(points, 3))
  geometry.setAttribute('normal', new BufferAttribute(normals, 3))
  geometry.setAttribute('cover', new BufferAttribute(cover, 1))
  geometry.setIndex(new BufferAttribute(indices, 1))
  const material = new MeshStandardMaterial({
    color,
    roughness: 0.95,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -4,
  })
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, poseUniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float cover;\nvarying float vCover;\nvarying vec3 vRest;\n${POSE_GLSL}`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = posedDirection(position, normal);')
      .replace('#include <begin_vertex>', 'vec3 transformed = posedPoint(position);\nvCover = cover;\nvRest = position;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${CAP_PARS_GLSL}${partingGlsl}`)
      .replace('#include <map_fragment>', 'diffuseColor.a *= vCover * (1.0 - 0.6 * partingLineAt(vRest));')
  }
  material.customProgramCacheKey = () => `portrait-scalp-cap-${name}`
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  const dispose = () => {
    geometry.dispose()
    material.dispose()
  }
  return { mesh, dispose }
}
