import { DoubleSide, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking } from 'three'
import type { DataTexture, WebGLProgramParametersWithUniforms } from 'three'
import { catchLanternLight } from '../../../../alfama-tram/lanternLight'
import { CLOTH_COLOR, CLOTH_LIGHT, CLOTH_OCCLUSION, CLOTH_PARS, CLOTH_RELIEF, CLOTH_SURFACE } from './clothGlsl'

const BONE_PARS = `
attribute vec4 bones;
attribute vec4 boneShares;
uniform highp sampler2D boneFrames;
mat3x4 readBone(float bone) {
  int column = int(bone + 0.5) * 3;
  return mat3x4(
    texelFetch(boneFrames, ivec2(column, 0), 0),
    texelFetch(boneFrames, ivec2(column + 1, 0), 0),
    texelFetch(boneFrames, ivec2(column + 2, 0), 0)
  );
}
mat3x4 readPosture() {
  mat3x4 posture = readBone(bones.x) * boneShares.x;
  if (boneShares.y > 0.0) posture += readBone(bones.y) * boneShares.y;
  if (boneShares.z > 0.0) posture += readBone(bones.z) * boneShares.z;
  if (boneShares.w > 0.0) posture += readBone(bones.w) * boneShares.w;
  return posture;
}`

const WEAVE_PARS = `
attribute vec4 weave;
attribute vec2 traits;
varying vec4 vWeave;
varying float openness;
flat varying float fabric;
varying vec3 restSpot;`

const PASS_WEAVE = `
vWeave = weave;
fabric = traits.x;
openness = traits.y;
restSpot = position;`

export function followBones(shader: WebGLProgramParametersWithUniforms, frames: DataTexture) {
  shader.uniforms.boneFrames = { value: frames }
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>${BONE_PARS}`)
    .replace('#include <beginnormal_vertex>', 'mat3x4 posture = readPosture();\nvec3 objectNormal = normalize(vec4(normal, 0.0) * posture + vec3(0.0, 0.000001, 0.0));')
    .replace('#include <begin_vertex>', 'vec3 transformed = vec4(position, 1.0) * posture;')
}

export function createClothMaterial(frames: DataTexture | null, skinAge = 0) {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, side: DoubleSide, envMapIntensity: 0.9 })
  material.onBeforeCompile = shader => {
    if (frames) followBones(shader, frames)
    shader.uniforms.skinAge = { value: skinAge }
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>${WEAVE_PARS}`).replace('#include <project_vertex>', `#include <project_vertex>${PASS_WEAVE}`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${CLOTH_PARS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>${CLOTH_COLOR}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>${CLOTH_SURFACE}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>${CLOTH_RELIEF}`)
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>${CLOTH_LIGHT}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>${CLOTH_OCCLUSION}`)
  }
  catchLanternLight(material)
  const sharedKey = material.customProgramCacheKey()
  material.customProgramCacheKey = () => `${sharedKey} ${frames ? 'worn' : 'hung'}`
  return material
}

export function createWornShadowMaterial(frames: DataTexture) {
  const material = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide })
  material.onBeforeCompile = shader => {
    shader.uniforms.boneFrames = { value: frames }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>${BONE_PARS}`)
      .replace('#include <begin_vertex>', 'vec3 transformed = vec4(position, 1.0) * readPosture();')
  }
  return material
}
