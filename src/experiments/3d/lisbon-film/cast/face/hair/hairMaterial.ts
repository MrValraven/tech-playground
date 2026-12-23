import { Color, DoubleSide, MeshStandardMaterial } from 'three'
import { NOISE_GLSL } from '../../../../../../components/portrait/figure/noiseGlsl'
import { catchLanternLight } from '../../../../alfama-tram/lanternLight'
import { HEAD_SHADE_PARS, shadeOnHead } from '../skin/headLight'
import type { HeadUniforms } from '../skin/headLight'

const FRAGMENT_PARS = `
varying vec3 vFlow;
varying vec3 vStrand;
uniform vec3 hairLight;
uniform float strandCount;
uniform float strandContrast;
${NOISE_GLSL}
${HEAD_SHADE_PARS}
vec3 combed = vec3(0.0, 1.0, 0.0);
float strandShift = 0.0;`

const STRAND_TONE = `#include <color_fragment>
vec2 combing = vec2(vStrand.x * strandCount, vStrand.y);
if (vStrand.z > 0.01) {
  float tuft = softNoise(headSpot * vec3(34.0, 27.0, 34.0));
  float bends = 1.5 * sin(vStrand.y * 13.0 + softNoise(headSpot * 13.0) * 8.0);
  combing = vec2(vStrand.x * 2.9 + bends, vStrand.y * 2.0);
  float lockEdge = abs(fract(combing.x * 0.5) - 0.5) * 2.0;
  diffuseColor.rgb *= mix(0.55, 1.0, tuft) * (1.0 - 0.18 * lockEdge * lockEdge * lockEdge);
}
if (vStrand.z > 0.002 && vStrand.z < 0.008) {
  float parting = pow(abs(fract(vStrand.x) - 0.5) * 2.0, 4.0);
  diffuseColor.rgb *= 1.0 - 0.42 * parting * smoothstep(0.02, 0.2, vStrand.y);
}
float strandFine = softNoise(vec3(combing.x * 2.6, combing.y * 1.1, 1.0));
float strandBroad = softNoise(vec3(combing.x * 0.6, combing.y * 0.9, 7.0));
float fineShare = 1.0 - smoothstep(0.35, 1.2, fwidth(combing.x) * 2.6);
float strandField = mix(0.5, strandFine, fineShare) * 0.55 + mix(0.5, strandBroad, 0.3) * 0.45;
diffuseColor.rgb *= 1.0 + strandContrast * (strandField - 0.5);`

const STRAND_NORMAL = `
combed = normalize(vFlow);
strandShift = (strandField - 0.5) * 0.55;
vec3 acrossStrand = normalize(cross(combed, normal));
normal = normalize(normal + acrossStrand * ((mix(0.5, strandFine, fineShare) - 0.5) * 0.9));`

const STRAND_LIGHT = `#include <lights_physical_pars_fragment>
float strandGlint(vec3 along, vec3 halfway, float tightness) {
  float parallel = dot(along, halfway);
  return pow(max(1.0 - parallel * parallel, 0.0), tightness);
}
void RE_Direct_Hair(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
  float shade = headShade(directLight.direction);
  float facing = dot(geometryNormal, directLight.direction);
  float wrapped = clamp((facing + 0.35) / 1.35, 0.0, 1.0);
  vec3 halfway = normalize(directLight.direction + geometryViewDir);
  float gate = smoothstep(-0.1, 0.35, facing) * shade;
  vec3 nearTip = normalize(combed + geometryNormal * (0.12 + strandShift));
  vec3 nearRoot = normalize(combed + geometryNormal * (-0.16 + strandShift));
  reflectedLight.directDiffuse += wrapped * mix(0.35, 1.0, shade) * directLight.color * BRDF_Lambert(material.diffuseColor);
  reflectedLight.directSpecular += gate * directLight.color * (hairLight * 0.05 * strandGlint(nearTip, halfway, 90.0) + material.diffuseColor * 0.16 * strandGlint(nearRoot, halfway, 24.0));
  float through = pow(clamp(dot(geometryViewDir, -directLight.direction), 0.0, 1.0), 2.5) * pow(clamp(1.0 - abs(dot(geometryNormal, geometryViewDir)), 0.0, 1.0), 2.0);
  reflectedLight.directDiffuse += through * directLight.color * (material.diffuseColor + 0.1) * (1.0 + strandShift * 1.8) * 0.55;
}
#undef RE_Direct
#define RE_Direct RE_Direct_Hair`

const STRAND_AMBIENT = `#include <lights_fragment_end>
float capCover = 1.0 - capShare * 0.5 * smoothstep(0.55, 0.75, headSpot.y);
vec4 lamps = lanternGlow();
if (lamps.w > 0.0) {
  vec3 lampHalfway = normalize(lamps.xyz + geometryViewDir);
  vec3 lampRoot = normalize(combed + normal * (strandShift - 0.05));
  float lampFacing = smoothstep(-0.1, 0.5, dot(normal, lamps.xyz));
  reflectedLight.directSpecular += lanternColor * lamps.w * lampFacing * (material.diffuseColor * 0.14 * strandGlint(lampRoot, lampHalfway, 26.0) + hairLight * 0.04 * strandGlint(lampRoot, lampHalfway, 90.0));
}
reflectedLight.indirectDiffuse *= capCover;
reflectedLight.indirectSpecular *= capCover * (0.4 + 0.8 * strandField);`

export function createHairMaterial(uniforms: HeadUniforms, light: string, strandCount: number, strandContrast: number) {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, envMapIntensity: 0.7, side: DoubleSide })
  const own = { hairLight: { value: new Color(light) }, strandCount: { value: strandCount }, strandContrast: { value: strandContrast } }
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, own)
    shadeOnHead(shader, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 flow;\nattribute vec3 strand;\nvarying vec3 vFlow;\nvarying vec3 vStrand;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlow = normalMatrix * flow;\nvStrand = strand;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${FRAGMENT_PARS}`)
      .replace('#include <color_fragment>', STRAND_TONE)
      .replace('#include <normal_fragment_maps>', STRAND_NORMAL)
      .replace('#include <lights_physical_pars_fragment>', STRAND_LIGHT)
      .replace('#include <lights_fragment_end>', STRAND_AMBIENT)
  }
  catchLanternLight(material)
  return material
}
