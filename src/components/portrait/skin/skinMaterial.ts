import { Color, MeshDepthMaterial, MeshPhysicalMaterial, RGBADepthPacking, ShaderChunk } from 'three'
import type { WebGLProgramParametersWithUniforms } from 'three'
import { createLidGlsl } from '../eyes/lidGlsl'
import { declareUniforms, glslDecimal } from '../figure/glslText'
import { NOISE_GLSL } from '../figure/noiseGlsl'
import { POSE_GLSL, poseUniforms } from '../figure/pose'
import type { EyeShape } from '../sculpt/eyeShape'
import type { MouthShape } from '../sculpt/lipShape'
import { FACE_READING_GLSL, LIP_READING_GLSL, createFaceGlsl } from './faceGlsl'

export interface SkinFinish {
  oily?: string
  wet?: string
  painted?: string
  lipRoughness?: number
}

export interface Complexion {
  declarationsGlsl?: string
  skinGlsl: string
  lipsAndLidsGlsl: string
  finish: SkinFinish
  hasGrowth?: boolean
}

export interface SkinLook {
  base: string
  sheen: string
  tints: Record<string, string>
  complexion: Complexion
}

interface SkinOptions extends SkinLook {
  name: string
  eye: EyeShape
  mouth: MouthShape
}

const GROWTH_VARYING_GLSL = 'varying float vGrowth;\n'

const createSkinVertexPars = (lidGlsl: string) => /* glsl */ `
attribute float hollow;
attribute float thinness;
varying vec3 vRest;
varying float vHollow;
varying float vThinness;
${POSE_GLSL}
${lidGlsl}
`

const SKIN_PLACEMENT_GLSL = /* glsl */ `
  vec3 restPoint = position;
  vec3 restNormal = normal;
  vec3 restLid = toLidSpace(position);
  if (restLid.z < LID_RADIUS + 0.088 && position.z > 0.5) {
    float mirror = position.x < 0.0 ? -1.0 : 1.0;
    float shift = lidShiftAt(restLid);
    float slide = smoothstep(0.0, 0.3, -shift);
    float settled = mix(restLid.z, min(restLid.z, LID_RADIUS), slide * smoothstep(LID_RADIUS + 0.048, LID_RADIUS + 0.008, restLid.z));
    restPoint = fromLidSpace(vec3(restLid.x, restLid.y + shift, settled), mirror);
    restNormal = turnWithLid(normal, restLid.x, shift, mirror);
  }
`

function placeSkinVertices(shader: WebGLProgramParametersWithUniforms, lidGlsl: string, isDepthOnly: boolean) {
  Object.assign(shader.uniforms, poseUniforms)
  shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${createSkinVertexPars(lidGlsl)}`)
  if (isDepthOnly) {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `${SKIN_PLACEMENT_GLSL}\nvec3 transformed = posedPoint(restPoint);`,
    )
    return
  }
  shader.vertexShader = shader.vertexShader
    .replace('#include <beginnormal_vertex>', `${SKIN_PLACEMENT_GLSL}\nvec3 objectNormal = posedDirection(restPoint, restNormal);`)
    .replace(
      '#include <begin_vertex>',
      'vec3 transformed = posedPoint(restPoint);\nvRest = position;\nvHollow = hollow;\nvThinness = thinness;',
    )
}

const SKIN_LIGHT_GLSL = /* glsl */ `
vec3 softenedShadow(float lit) {
  return vec3(pow(lit, 0.76), pow(lit, 0.95), pow(lit, 1.05));
}

float skinThinness = 0.0;
vec3 skinSmoothNormal = vec3(0.0, 0.0, 1.0);

void RE_Direct_Skin(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
  ReflectedLight surfaceLight = ReflectedLight(vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0));
  RE_Direct_Physical(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, surfaceLight);
  reflectedLight.directSpecular += surfaceLight.directSpecular;
  float facing = dot(skinSmoothNormal, directLight.direction);
  float detailFacing = dot(geometryNormal, directLight.direction);
  vec3 bleed = vec3(0.3, 0.16, 0.12);
  vec3 facings = mix(vec3(facing), vec3(detailFacing), vec3(0.2, 0.6, 0.8));
  vec3 wrapped = clamp((facings + bleed) / (1.0 + bleed), 0.0, 1.0);
  wrapped = pow(wrapped, 1.0 + bleed);
  reflectedLight.directDiffuse += wrapped * directLight.color * BRDF_Lambert(material.diffuseContribution);
  float through = pow(clamp(dot(geometryViewDir, -normalize(directLight.direction + skinSmoothNormal * 0.35)), 0.0, 1.0), 2.5) * 0.7 + 0.3 * clamp(-facing, 0.0, 1.0);
  reflectedLight.directDiffuse += through * skinThinness * directLight.color * material.diffuseContribution * vec3(1.0, 0.3, 0.18) * 0.45;
}
#undef RE_Direct
#define RE_Direct RE_Direct_Skin
`

const PORE_GLSL = /* glsl */ `
vec3 noiseSlope(vec3 point) {
  vec3 cell = floor(point);
  vec3 share = fract(point);
  vec3 steepness = 6.0 * share * (1.0 - share);
  share = share * share * (3.0 - 2.0 * share);
  vec4 near = vec4(cellHash(cell), cellHash(cell + vec3(1, 0, 0)), cellHash(cell + vec3(0, 1, 0)), cellHash(cell + vec3(1, 1, 0)));
  vec4 far = vec4(cellHash(cell + vec3(0, 0, 1)), cellHash(cell + vec3(1, 0, 1)), cellHash(cell + vec3(0, 1, 1)), cellHash(cell + vec3(1, 1, 1)));
  vec4 between = mix(near, far, share.z);
  vec4 deeper = far - near;
  return steepness * vec3(
    mix(between.y - between.x, between.w - between.z, share.y),
    mix(between.z - between.x, between.w - between.y, share.x),
    mix(mix(deeper.x, deeper.y, share.x), mix(deeper.z, deeper.w, share.x), share.y)
  );
}

vec3 poreSlopeAt(vec3 rest) {
  return 0.42 * noiseSlope(rest * 78.0) + 0.42 * noiseSlope(rest * 158.0);
}
`

const SKIN_NORMAL_GLSL = /* glsl */ `
  skinSmoothNormal = normal;
  float aroundNose = patchAt(vRest, vec3(0.0, -0.41, 0.99), vec3(0.2, 0.16, 0.22));
  skinThinness = vThinness * smoothstep(0.3, 0.42, lidPoint.z) * (1.0 - 0.7 * min(aroundNose * 1.6, 1.0));
  float poreFade = 1.0 - smoothstep(0.35, 1.3, length(fwidth(vRest)) * 90.0);
  vec3 poreSlope = vec3(0.0);
  if (poreFade > 0.02) {
    poreSlope = poreSlopeAt(vRest);
  }
  float coarsePores = max(patchAt(vRest, vec3(0.2, -0.3, 0.85), vec3(0.24, 0.22, 0.4)), patchAt(vRest, vec3(0.0, -0.3, 1.0), vec3(0.18, 0.25, 0.4)));
  float lipLineSlope = lips > 0.0 ? softNoise(vec3((vRest.x + 0.004) * 95.0, vRest.y * 14.0, 3.0)) - lipLines : 0.0;
  vec3 skinSlope = poreSlope * (0.085 + 0.09 * coarsePores) * poreFade * (1.0 - lips) + vec3(lipLineSlope * 0.16, 0.0, 0.0) * lips;
  normal = normalize(normal - (viewMatrix * vec4(skinSlope, 0.0)).xyz);
`

function createSkinRoughnessGlsl({ oily, wet, painted, lipRoughness = 0.3 }: SkinFinish) {
  const oilyGlsl = oily ? `\n  oilyZone = max(oilyZone, ${oily} * 0.8);` : ''
  const wetGlsl = wet ? `\n  roughnessFactor = mix(roughnessFactor, 0.22, ${wet});` : ''
  const paintedGlsl = painted ? `\n  roughnessFactor = mix(roughnessFactor, 0.62, ${painted});` : ''
  return /* glsl */ `
  float oilyZone = max(patchAt(vRest, vec3(0.0, 0.35, 0.9), vec3(0.3, 0.3, 0.4)) * 0.6, patchAt(vRest, vec3(0.0, -0.3, 1.0), vec3(0.12, 0.3, 0.3)));${oilyGlsl}
  roughnessFactor = mix(roughnessFactor, 0.46, oilyZone * 0.7) + 0.1 * (mottle - 0.5) + 0.16 * (fineMottle - 0.5);
  roughnessFactor = mix(roughnessFactor, ${glslDecimal(lipRoughness)} + 0.12 * lipLines, lips);${wetGlsl}${paintedGlsl}
`
}

const SKIN_OCCLUSION_GLSL = /* glsl */ `
  float openness = 1.0 - vHollow;
  vec3 bounced = vec3(pow(openness, 0.82), pow(openness, 1.0), pow(openness, 1.06));
  reflectedLight.indirectDiffuse *= bounced * vec3(1.2, 0.97, 0.87);
  reflectedLight.indirectSpecular *= smoothstep(0.1, 0.75, openness);
  reflectedLight.directDiffuse *= mix(vec3(1.0), bounced, 0.45);
  reflectedLight.directSpecular *= smoothstep(0.15, 0.7, openness) * (1.0 - 0.5 * min(aroundNose * 1.5, 1.0) * (1.0 - lips));
  float lipOpenness = mix(1.0, smoothstep(0.05, 0.32, lipPlace.x), lips);
  reflectedLight.directSpecular *= lipOpenness;
  reflectedLight.indirectSpecular *= lipOpenness;
  sheenSpecularDirect *= mix(1.0, 0.3, lips) * lipOpenness;
  sheenSpecularIndirect *= mix(1.0, 0.3, lips) * lipOpenness;
`

const SHADOW_LINE = /\( directLight\.visible && receiveShadow \) \? (get(?:Point|Sun)?Shadow\([^;]*\)) : 1\.0;/g

export function createSkinMaterials({ name, eye, mouth, base, sheen, tints, complexion }: SkinOptions) {
  const lidGlsl = createLidGlsl(eye)
  const uniforms = Object.fromEntries(Object.entries(tints).map(([tint, color]) => [`${tint}Color`, { value: new Color(color) }]))
  const declarationsGlsl = `\n${complexion.hasGrowth ? GROWTH_VARYING_GLSL : ''}${declareUniforms(uniforms)}${createFaceGlsl(mouth)}${complexion.declarationsGlsl ?? ''}`
  const surface = new MeshPhysicalMaterial({
    color: base,
    roughness: 0.52,
    metalness: 0,
    ior: 1.42,
    sheen: 0.35,
    sheenRoughness: 0.5,
    sheenColor: new Color(sheen),
  })
  surface.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms)
    placeSkinVertices(shader, lidGlsl, false)
    if (complexion.hasGrowth) {
      shader.vertexShader = shader.vertexShader
        .replace('attribute float thinness;', `attribute float thinness;\nattribute float growth;\n${GROWTH_VARYING_GLSL}`)
        .replace('vThinness = thinness;', 'vThinness = thinness;\nvGrowth = growth;')
    }
    shader.vertexShader = shader.vertexShader.replace(
      '#include <shadowmap_vertex>',
      `float shadowReach = mix(2.2, 0.35, smoothstep(0.42, 0.3, abs(position.x)) * smoothstep(-0.98, -0.86, position.y) * smoothstep(-0.36, -0.46, position.y) * step(0.6, position.z));\n${ShaderChunk.shadowmap_vertex.replaceAll('.shadowNormalBias', '.shadowNormalBias * shadowReach')}`,
    )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vRest;\nvarying float vHollow;\nvarying float vThinness;\n${NOISE_GLSL}\n${lidGlsl}\n${declarationsGlsl}\n${PORE_GLSL}`,
      )
      .replace('#include <map_fragment>', FACE_READING_GLSL + complexion.skinGlsl + LIP_READING_GLSL + complexion.lipsAndLidsGlsl)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${createSkinRoughnessGlsl(complexion.finish)}`)
      .replace('#include <normal_fragment_maps>', SKIN_NORMAL_GLSL)
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${SKIN_LIGHT_GLSL}`)
      .replace(
        '#include <lights_fragment_begin>',
        ShaderChunk.lights_fragment_begin.replace(SHADOW_LINE, '( directLight.visible && receiveShadow ) ? softenedShadow($1) : vec3(1.0);'),
      )
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${SKIN_OCCLUSION_GLSL}`)
  }
  surface.customProgramCacheKey = () => `portrait-skin-${name}`

  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking })
  depth.onBeforeCompile = shader => placeSkinVertices(shader, lidGlsl, true)
  depth.customProgramCacheKey = () => `portrait-skin-depth-${name}`
  return { surface, depth }
}
