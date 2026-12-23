import { DoubleSide, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking } from 'three'
import type { DataTexture, WebGLProgramParametersWithUniforms } from 'three'

const JOINT_DECLARATIONS = `
attribute vec4 joints;
attribute vec4 jointShares;
attribute vec2 belonging;
uniform highp sampler2D jointFrames;
mat3x4 readJoint(float joint) {
  ivec2 texel = ivec2(int(joint) * 3, int(belonging.x));
  return mat3x4(
    texelFetch(jointFrames, texel, 0),
    texelFetch(jointFrames, texel + ivec2(1, 0), 0),
    texelFetch(jointFrames, texel + ivec2(2, 0), 0)
  );
}
mat3x4 readPosture() {
  mat3x4 posture = readJoint(joints.x) * jointShares.x;
  if (jointShares.y > 0.0) posture += readJoint(joints.y) * jointShares.y;
  if (jointShares.z > 0.0) posture += readJoint(joints.z) * jointShares.z;
  if (jointShares.w > 0.0) posture += readJoint(joints.w) * jointShares.w;
  return posture;
}`

const POSED_NORMAL = `
mat3x4 posture = readPosture();
vec3 objectNormal = normalize(vec4(normal, 0.0) * posture + vec3(0.0, 0.000001, 0.0));`

const POSED_POSITION = `vec3 transformed = vec4(position, 1.0) * posture;`

const PATTERN_DECLARATIONS = `
varying vec3 restSpot;
varying vec3 trimTint;
varying float fabricKind;
float softStep(float value, float edge) {
  float blur = max(fwidth(value), 0.0001);
  return clamp((value - edge) / blur + 0.5, 0.0, 1.0);
}
float stripe(float value, float share) {
  float blur = fwidth(value);
  float wave = abs(fract(value) - 0.5) * 2.0;
  float hard = clamp((wave - (1.0 - share)) / max(blur * 2.0, 0.0001) + 0.5, 0.0, 1.0);
  return mix(hard, share, smoothstep(0.35, 0.9, blur));
}
float spots(vec2 place, float size) {
  vec2 cell = floor(place);
  vec2 inside = fract(place + vec2(0.5 * mod(cell.y, 2.0), 0.0)) - 0.5;
  float gap = length(inside);
  float blur = max(fwidth(place.y), 0.0001);
  float hard = 1.0 - clamp((gap - size) / blur + 0.5, 0.0, 1.0);
  return mix(hard, size * size * 3.14, smoothstep(0.4, 0.9, blur));
}
float fabricTrim() {
  float around = restSpot.x + restSpot.z * 0.8;
  if (fabricKind < 0.5) return 0.0;
  if (fabricKind < 1.5) return stripe(restSpot.y * 17.0, 0.42);
  if (fabricKind < 2.5) return stripe(around * 20.0, 0.24);
  if (fabricKind < 3.5) return stripe(restSpot.y * 11.0, 0.36) * 0.55 + stripe(around * 11.0, 0.36) * 0.45;
  if (fabricKind < 4.5) return spots(vec2(around, restSpot.y) * 17.0, 0.24);
  if (fabricKind < 5.5) return max(spots(vec2(around, restSpot.y) * 9.0, 0.3), spots(vec2(around + 0.06, restSpot.y + 0.05) * 13.0, 0.16));
  return stripe(restSpot.y * 34.0 + sin(around * 160.0) * 0.18, 0.5) * 0.5;
}`

const PATTERN_COLOR = `
#include <color_fragment>
diffuseColor.rgb = mix(diffuseColor.rgb, trimTint, fabricTrim());`

const withJoints = (shader: WebGLProgramParametersWithUniforms, texture: DataTexture) => {
  shader.uniforms.jointFrames = { value: texture }
}

export function createCrowdMaterial(texture: DataTexture) {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: DoubleSide, envMapIntensity: 0.9 })
  material.onBeforeCompile = shader => {
    withJoints(shader, texture)
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>${JOINT_DECLARATIONS}
attribute vec3 trim;
varying vec3 restSpot;
varying vec3 trimTint;
varying float fabricKind;`
      )
      .replace('#include <beginnormal_vertex>', POSED_NORMAL)
      .replace(
        '#include <begin_vertex>',
        `${POSED_POSITION}
restSpot = position;
trimTint = trim;
fabricKind = belonging.y;`
      )
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${PATTERN_DECLARATIONS}`)
      .replace('#include <color_fragment>', PATTERN_COLOR)
  }
  return material
}

export function createCrowdShadowMaterial(texture: DataTexture) {
  const material = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide })
  material.onBeforeCompile = shader => {
    withJoints(shader, texture)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>${JOINT_DECLARATIONS}`)
      .replace('#include <begin_vertex>', `mat3x4 posture = readPosture();\n${POSED_POSITION}`)
  }
  return material
}
