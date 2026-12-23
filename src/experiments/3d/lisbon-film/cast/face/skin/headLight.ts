import { Matrix3, Matrix4 } from 'three'
import type { Camera, Mesh, WebGLProgramParametersWithUniforms } from 'three'

export interface HeadUniforms {
  headFromView: { value: Matrix3 }
  capShare: { value: number }
  lidsClosed: { value: [number, number] }
  smileShare: { value: number }
  browShare: { value: number }
  wetShare: { value: number }
  curlShare: { value: number }
}

export const createHeadUniforms = (): HeadUniforms => ({
  headFromView: { value: new Matrix3() },
  capShare: { value: 0 },
  lidsClosed: { value: [0, 0] },
  smileShare: { value: 0 },
  browShare: { value: 0 },
  wetShare: { value: 0 },
  curlShare: { value: 0 },
})

const viewFromHead = new Matrix4()

export function followHead(mesh: Mesh, uniforms: HeadUniforms) {
  mesh.onBeforeRender = (_renderer, _scene, camera: Camera) => {
    const head = mesh.userData.isEye ? mesh.parent : mesh
    if (!head) return
    viewFromHead.multiplyMatrices(camera.matrixWorldInverse, head.matrixWorld)
    uniforms.headFromView.value.setFromMatrix4(viewFromHead).transpose()
  }
}

export const HEAD_SHADE_PARS = `
uniform mat3 headFromView;
uniform float capShare;
uniform float curlShare;
varying vec3 headSpot;
float ballShade(vec3 spot, vec3 toLight, vec3 centre, float radius, float softness) {
  vec3 offset = centre - spot;
  float along = dot(offset, toLight);
  if (along <= 0.0) return 1.0;
  float miss = sqrt(max(dot(offset, offset) - along * along, 0.0));
  float blur = softness + along * 0.32;
  return mix(1.0, smoothstep(radius - blur, radius + blur * 0.55, miss), smoothstep(0.0, radius * 0.7, along));
}
float capShade(vec3 spot, vec3 toLight) {
  if (capShare < 0.01 || toLight.y < 0.02) return 1.0;
  float along = (0.78 - spot.y) / toLight.y;
  if (along <= 0.0) return 1.0;
  vec2 landing = spot.xz + toLight.xz * along - vec2(0.0, 0.07);
  float edge = length(landing / vec2(0.345, 0.5));
  float blur = 0.03 + along * 0.3;
  return mix(1.0, smoothstep(1.0 - blur, 1.0 + blur, edge), capShare);
}
float headShade(vec3 lightInView);
vec4 lanternGlow() {
  if (lanternShare <= 0.0) return vec4(0.0);
  vec4 glow = texture(lanternVolume, (lanternSpot - lanternFrom) / lanternSize);
  float power = length(glow.xyz);
  return vec4(normalize((viewMatrix * vec4(glow.xyz + vec3(0.0, 0.0001, 0.0), 0.0)).xyz), power * lanternShare);
}
float headShade(vec3 lightInView) {
  vec3 toLight = normalize(headFromView * lightInView);
  float shade = mix(1.0, ballShade(headSpot, toLight, vec3(0.0, 0.335, 0.375), 0.05, 0.02), 0.7);
  shade *= ballShade(headSpot, toLight, vec3(0.0, 0.43, 0.345), 0.024, 0.012);
  shade *= mix(1.0, ballShade(headSpot, toLight, vec3(0.0, 0.18, 0.06), 0.2, 0.075), 0.5);
  float side = headSpot.x < 0.0 ? -1.0 : 1.0;
  shade *= mix(1.0, ballShade(headSpot, toLight, vec3(side * 0.15, 0.66, 0.24), 0.1, 0.03), 0.75);
  float besideCurls = smoothstep(0.22, 0.31, abs(headSpot.x)) * smoothstep(0.4, 0.52, headSpot.y) * smoothstep(0.45, -0.05, toLight.z);
  shade *= 1.0 - 0.9 * curlShare * besideCurls;
  return shade * capShade(headSpot, toLight);
}`

export function shadeOnHead(shader: WebGLProgramParametersWithUniforms, uniforms: HeadUniforms, headPosition = 'transformed') {
  shader.uniforms.headFromView = uniforms.headFromView
  shader.uniforms.capShare = uniforms.capShare
  shader.uniforms.curlShare = uniforms.curlShare
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 headSpot;')
    .replace('#include <project_vertex>', `#include <project_vertex>\nheadSpot = ${headPosition};`)
}
