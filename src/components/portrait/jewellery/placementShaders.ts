import { ShaderChunk } from 'three'
import type { WebGLProgramParametersWithUniforms } from 'three'
import { POSE_GLSL, poseUniforms } from '../figure/pose'

export type JewelPlacement = 'worn' | 'hanging'

const REST_GLSL = /* glsl */ `
  #ifdef USE_INSTANCING
    vec3 restCentre = instanceMatrix[3].xyz;
    vec3 restOffset = mat3(instanceMatrix) * position;
    vec3 restNormal = mat3(instanceMatrix) * normal;
  #else
    vec3 restCentre = position;
    vec3 restOffset = vec3(0.0);
    vec3 restNormal = normal;
  #endif
`

const PLACED_GLSL: Record<JewelPlacement, string> = {
  worn: 'posedPoint(restCentre) + posedDirection(restCentre, restOffset)',
  hanging: 'restCentre + restOffset',
}

const TURNED_GLSL: Record<JewelPlacement, (direction: string) => string> = {
  worn: direction => `posedDirection(restCentre, ${direction})`,
  hanging: direction => direction,
}

function withoutInstancing(chunk: string) {
  return chunk.replaceAll('USE_INSTANCING', 'USE_JEWEL_INSTANCING_ALREADY_APPLIED')
}

interface JewelVertexOptions {
  placement: JewelPlacement
  isLit: boolean
  parsGlsl?: string
  mainGlsl?: string
}

export function placeJewelVertices(
  shader: WebGLProgramParametersWithUniforms,
  { placement, isLit, parsGlsl = '', mainGlsl = '' }: JewelVertexOptions,
) {
  const isWorn = placement === 'worn'
  if (isWorn) Object.assign(shader.uniforms, poseUniforms)
  const transformedGlsl = `vec3 transformed = ${PLACED_GLSL[placement]};`
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\n${isWorn ? POSE_GLSL : ''}\n${parsGlsl}`)
    .replace('#include <project_vertex>', withoutInstancing(ShaderChunk.project_vertex))
    .replace('#include <worldpos_vertex>', withoutInstancing(ShaderChunk.worldpos_vertex))
  if (!isLit) {
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `${REST_GLSL}\n${transformedGlsl}\n${mainGlsl}`)
    return
  }
  shader.vertexShader = shader.vertexShader
    .replace('#include <beginnormal_vertex>', `${REST_GLSL}\nvec3 objectNormal = ${TURNED_GLSL[placement]('restNormal')};`)
    .replace('#include <defaultnormal_vertex>', withoutInstancing(ShaderChunk.defaultnormal_vertex))
    .replace('#include <begin_vertex>', `${transformedGlsl}\n${mainGlsl}`)
}

export const SKIN_BOUNCE_GLSL = /* glsl */ `
vec3 withSkinBounce(vec3 sky, vec3 direction, vec3 outward, float nearness) {
  float facing = dot(direction, -outward);
  float share = smoothstep(-0.15, 0.7, facing) * nearness;
  vec3 warmth = mix(vec3(0.62, 0.3, 0.19), vec3(0.3, 0.12, 0.07), smoothstep(0.3, 1.0, facing));
  return mix(sky, warmth, share);
}
`

export const GLINT_GLSL = /* glsl */ `
float glintAt(vec3 direction, vec3 lamp, float spread) {
  return exp((dot(direction, lamp) - 1.0) / spread);
}

vec3 jewelGlints(vec3 direction, float softness) {
  float spread = 0.006 + 0.09 * softness * softness;
  float strength = 0.02 / spread;
  vec3 light = vec3(1.0, 0.95, 0.86) * 3.2 * glintAt(direction, vec3(0.36, 0.72, 0.593), spread);
  light += vec3(1.0, 0.9, 0.78) * 2.2 * glintAt(direction, vec3(-0.85, -0.12, 0.513), spread);
  light += vec3(0.86, 0.94, 1.0) * 2.0 * glintAt(direction, vec3(0.93, 0.21, 0.302), spread);
  return light * strength;
}
`
