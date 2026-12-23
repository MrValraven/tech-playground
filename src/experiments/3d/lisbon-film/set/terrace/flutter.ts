import { DoubleSide, MeshDepthMaterial, RGBADepthPacking } from 'three'
import type { MeshStandardMaterial, WebGLProgramParametersWithUniforms } from 'three'
import { ambience } from '../../../alfama-tram/ambience'
import { catchLanternLight } from '../../../alfama-tram/lanternLight'

const DECLARATIONS = `
uniform float gustPhase;
uniform float breeze;
float flutterReach(vec3 spot) {
  float hanging = max(0.0, -spot.y - 0.06);
  float swell = sin(gustPhase * 2.3 - spot.x * 5.0 + spot.y * 3.0) * 0.62;
  float ripple = sin(gustPhase * 5.1 + spot.x * 11.0 + spot.y * 7.0) * 0.38;
  return breeze * hanging * hanging * (swell + ripple) * 0.075;
}`

const POSITION = `
#include <begin_vertex>
transformed.z += flutterReach(position);`

const NORMAL = `
#include <beginnormal_vertex>
float reachHere = flutterReach(position);
objectNormal = normalize(objectNormal - objectNormal.z * vec3(
  (flutterReach(position + vec3(0.02, 0.0, 0.0)) - reachHere) / 0.02,
  (flutterReach(position + vec3(0.0, 0.02, 0.0)) - reachHere) / 0.02,
  0.0));`

function addFlutter(shader: WebGLProgramParametersWithUniforms) {
  shader.uniforms.gustPhase = ambience.gustPhase
  shader.uniforms.breeze = ambience.breeze
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>${DECLARATIONS}`)
    .replace('#include <beginnormal_vertex>', NORMAL)
    .replace('#include <begin_vertex>', POSITION)
}

export function letFlutter<Material extends MeshStandardMaterial>(material: Material) {
  material.onBeforeCompile = addFlutter
  catchLanternLight(material)
  return material
}

export function createFlutterShadow() {
  const material = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide })
  material.onBeforeCompile = addFlutter
  return material
}
