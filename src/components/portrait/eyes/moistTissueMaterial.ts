import { MeshPhysicalMaterial } from 'three'
import { POSE_GLSL, poseUniforms } from '../figure/pose'

export function createMoistTissueMaterial() {
  const material = new MeshPhysicalMaterial({
    color: '#a8604f',
    roughness: 0.3,
    clearcoat: 0.6,
    clearcoatRoughness: 0.12,
  })
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, poseUniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${POSE_GLSL}`)
      .replace(
        '#include <beginnormal_vertex>',
        'vec3 restPoint = (modelMatrix * vec4(position, 1.0)).xyz;\nvec3 objectNormal = posedDirection(restPoint, normal);',
      )
      .replace('#include <begin_vertex>', 'vec3 transformed = posedPoint(restPoint) - modelMatrix[3].xyz;')
  }
  material.customProgramCacheKey = () => 'portrait-moist-tissue'
  return material
}
