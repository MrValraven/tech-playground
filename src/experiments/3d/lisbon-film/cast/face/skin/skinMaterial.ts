import { Color, MeshStandardMaterial } from 'three'
import type { Texture } from 'three'
import { NOISE_GLSL } from '../../../../../../components/portrait/figure/noiseGlsl'
import { catchLanternLight } from '../../../../alfama-tram/lanternLight'
import type { FacePlan } from '../plans/facePlan'
import { HEAD_SHADE_PARS, shadeOnHead } from './headLight'
import type { HeadUniforms } from './headLight'
import type { ThroatPose } from '../sculpt/throat'

const VERTEX_PARS = `
attribute vec4 skinTraits;
uniform vec3 eyeCentre;
varying vec4 vSkinTraits;
varying vec2 wrinklePlace;
varying vec3 restSpot;
#ifdef HAS_THROAT
attribute vec4 throatSpot;
attribute vec3 throatFacing;
uniform mat4 chestInHead;
uniform float throatShare;
varying float throatFade;
#endif`

const THROAT_FACING = `#include <beginnormal_vertex>
#ifdef HAS_THROAT
if (throatSpot.w * throatShare > 0.0) objectNormal = normalize(mix(objectNormal, mat3(chestInHead) * throatFacing, smoothstep(0.0, 0.45, throatSpot.w)));
#endif`

const THROAT_DEPTH = `#include <project_vertex>
#ifdef HAS_THROAT
vec4 nearer = projectionMatrix * vec4(mvPosition.xyz * (1.0 - 0.0015 * throatSpot.w * throatShare / max(length(mvPosition.xyz), 0.1)), 1.0);
gl_Position.z = nearer.z / nearer.w * gl_Position.w;
#endif`

const WRAP_LIDS = `#include <morphtarget_vertex>
if (skinTraits.w > 0.0) {
  vec3 centre = vec3(position.x < 0.0 ? -eyeCentre.x : eyeCentre.x, eyeCentre.yz);
  vec3 fromCentre = transformed - centre;
  float reach = length(fromCentre);
  transformed = centre + fromCentre * (max(reach, skinTraits.w) / reach);
}
#ifdef HAS_THROAT
transformed = mix(transformed, (chestInHead * vec4(throatSpot.xyz, 1.0)).xyz, throatSpot.w * throatShare);
throatFade = smoothstep(-0.25, -0.37, throatSpot.y) * throatShare;
#endif
vSkinTraits = skinTraits;
wrinklePlace = uv;
restSpot = position;`

const FRAGMENT_PARS = `
varying vec4 vSkinTraits;
varying vec2 wrinklePlace;
varying vec3 restSpot;
uniform sampler2D wrinkleSlopes;
uniform vec3 scatterColor;
uniform float shadowLight;
uniform float smileShare;
uniform float browShare;
uniform vec3 eyeCentre;
uniform vec2 lidsClosed;
#ifdef HAS_THROAT
varying float throatFade;
#endif
${NOISE_GLSL}
${HEAD_SHADE_PARS}
vec3 smoothFacing = vec3(0.0, 0.0, 1.0);`

const SKIN_TONE = `#include <color_fragment>
#ifdef HAS_THROAT
if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) < throatFade) discard;
#endif
float mottle = layeredNoise(restSpot * 9.0);
float fineMottle = softNoise(restSpot * 62.0);
float freckleField = softNoise(restSpot * vec3(44.0, 44.0, 30.0) + 5.0);
float lipShare = vSkinTraits.y;
diffuseColor.rgb *= 1.0 + (mottle - 0.5) * 0.1 + (fineMottle - 0.5) * 0.05;
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.03, 0.95, 0.93), smoothstep(0.45, 0.75, mottle));
diffuseColor.rgb *= 1.0 - 0.07 * smoothstep(0.76, 0.95, freckleField) * (1.0 - lipShare);
vec2 fromEye = (vec2(abs(restSpot.x), restSpot.y) - eyeCentre.xy + vec2(0.022, 0.016)) / vec2(0.125, 0.09);
float restingLid = min(1.0, 1.45 * exp(-dot(fromEye, fromEye))) * smoothstep(0.45, 0.95, lidsClosed.x) * smoothstep(0.0, 0.1, restSpot.z);
float lidShare = smoothstep(0.0, 0.04, vSkinTraits.w);
float foldLine = (restSpot.y - eyeCentre.y - 0.062) / 0.011;
diffuseColor.rgb *= 1.0 - 0.2 * restingLid * exp(-foldLine * foldLine);
diffuseColor.rgb *= mix(vec3(1.0), vec3(0.87, 0.74, 0.66), restingLid);`

const SKIN_ROUGHNESS = `#include <roughnessmap_fragment>
float oily = exp(-dot(restSpot.xy * vec2(9.0, 7.0) - vec2(0.0, 2.5), restSpot.xy * vec2(9.0, 7.0) - vec2(0.0, 2.5)));
roughnessFactor = mix(roughnessFactor, 0.45, oily * 0.55) + (fineMottle - 0.5) * 0.12;
roughnessFactor = mix(roughnessFactor, 0.36, lipShare);`

const SKIN_RELIEF = `
if (!(dot(normal, normal) > 0.5)) normal = normalize(vViewPosition);
smoothFacing = normal;
vec4 slopes = texture2D(wrinkleSlopes, wrinklePlace) * 2.0 - 1.0;
float movingShare = mix(smileShare, browShare, smoothstep(0.5, 0.56, restSpot.y));
vec2 slope = slopes.xy + slopes.zw * movingShare;
float poreFade = 1.0 - smoothstep(0.25, 1.1, length(fwidth(restSpot)) * 110.0);
if (poreFade > 0.01) {
  vec3 poreSpot = restSpot * 170.0;
  float pore = softNoise(poreSpot);
  vec2 poreSlope = vec2(softNoise(poreSpot + vec3(0.35, 0.0, 0.0)) - pore, softNoise(poreSpot + vec3(0.0, 0.35, 0.0)) - pore);
  slope += poreSlope * 0.2 * poreFade * (1.0 - lipShare * 0.6);
}
vec3 alongX = normalize(vec3(headFromView[0][0], headFromView[1][0], headFromView[2][0]));
vec3 alongY = normalize(vec3(headFromView[0][1], headFromView[1][1], headFromView[2][1]));
vec3 sideAxis = normalize(cross(alongY, normal) + alongX * 0.0001);
normal = normalize(normal - sideAxis * slope.x - normalize(cross(normal, sideAxis)) * slope.y);
float crease = clamp(1.0 - dot(slope, slope) * 1.6, 0.55, 1.0);`

const SKIN_LIGHT = `#include <lights_physical_pars_fragment>
void RE_Direct_Skin(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
  ReflectedLight surfaceLight = ReflectedLight(vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0));
  RE_Direct_Physical(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, surfaceLight);
  float shade = headShade(directLight.direction);
  float openness = max(vSkinTraits.x, 0.02);
  reflectedLight.directSpecular += surfaceLight.directSpecular * shade * smoothstep(0.2, 0.8, openness);
  float broad = dot(smoothFacing, directLight.direction);
  float fine = dot(geometryNormal, directLight.direction);
  vec3 bleed = scatterColor * 0.2;
  vec3 facing = mix(vec3(broad), vec3(fine), vec3(0.35, 0.75, 0.9));
  vec3 wrapped = clamp((facing + bleed) / (1.0 + bleed), 0.0, 1.0);
  wrapped *= wrapped * (3.0 - 2.0 * wrapped) * 0.25 + 0.75;
  vec3 softShade = pow(vec3(max(shade, 0.001)), vec3(1.0) - scatterColor * 0.14);
  vec3 cavity = pow(vec3(openness), vec3(0.52, 0.66, 0.7));
  reflectedLight.directDiffuse += wrapped * softShade * cavity * directLight.color * BRDF_Lambert(material.diffuseColor);
  float through = pow(clamp(dot(geometryViewDir, -directLight.direction), 0.0, 1.0), 2.0) * 0.6 + clamp(-broad, 0.0, 1.0) * 0.4;
  reflectedLight.directDiffuse += through * vSkinTraits.z * directLight.color * BRDF_Lambert(material.diffuseColor) * vec3(1.0, 0.48, 0.34) * mix(0.18, 0.5, openness * openness);
  float grazing = 1.0 - clamp(dot(smoothFacing, geometryViewDir), 0.0, 1.0);
  float fuzz = pow(grazing, 3.5) * clamp(broad + 0.35, 0.0, 1.0);
  fuzz += pow(grazing, 6.0) * pow(clamp(dot(geometryViewDir, -directLight.direction), 0.0, 1.0), 2.0) * 2.5;
  reflectedLight.directDiffuse += fuzz * shade * directLight.color * 0.05 * (material.diffuseColor + 0.12) * (1.0 - vSkinTraits.y);
}
#undef RE_Direct
#define RE_Direct RE_Direct_Skin`

const SKIN_OCCLUSION = `vec3 sunlit = reflectedLight.directDiffuse;
#include <lights_fragment_end>
float ambientOpenness = max(vSkinTraits.x, 0.02) * crease;
float underCap = 1.0 - capShare * 0.45 * smoothstep(0.42, 0.72, headSpot.y);
vec3 bounced = pow(vec3(ambientOpenness), vec3(0.7, 0.88, 0.95)) * vec3(1.05, 0.98, 0.93) * underCap * shadowLight;
vec4 lamps = lanternGlow();
if (lamps.w > 0.0) {
  float lampShade = mix(0.45, 1.0, headShade(lamps.xyz));
  vec3 lampBleed = scatterColor * 0.25 * clamp(dot(smoothFacing, lamps.xyz) + 0.4, 0.0, 1.0) * lamps.w;
  reflectedLight.directDiffuse = sunlit + (reflectedLight.directDiffuse - sunlit + lanternColor * lampBleed * BRDF_Lambert(material.diffuseColor)) * bounced * lampShade;
  vec3 lampHalfway = normalize(lamps.xyz + geometryViewDir);
  float lampGlint = pow(clamp(dot(normal, lampHalfway), 0.0001, 1.0), mix(18.0, 46.0, lipShare));
  float lampEdge = pow(clamp(1.0 - dot(normal, geometryViewDir), 0.0, 1.0), 3.0) * max(dot(smoothFacing, lamps.xyz) + 0.2, 0.0);
  reflectedLight.directSpecular += lanternColor * lamps.w * (lampGlint * 0.055 + lampEdge * 0.05) * lampShade * smoothstep(0.3, 0.9, ambientOpenness);
}
reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(mix(mix(0.42, 0.8, lipShare), 0.09, lidShare))) * (1.0 - 0.9 * restingLid);
reflectedLight.indirectDiffuse *= bounced * mix(vec3(1.0), vec3(1.04, 0.9, 0.78), restingLid);
reflectedLight.indirectSpecular *= smoothstep(0.15, 0.85, ambientOpenness) * underCap * mix(1.0, 0.45, lipShare) * (1.0 - 0.95 * restingLid);`

export function createSkinMaterial(plan: FacePlan, wrinkles: Texture, uniforms: HeadUniforms, throat?: ThroatPose) {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: plan.finish.roughness, envMapIntensity: plan.finish.reflection })
  if (throat) material.defines = { ...material.defines, HAS_THROAT: '' }
  const own = {
    eyeCentre: { value: [plan.eye.x, plan.eye.y, plan.eye.z] },
    wrinkleSlopes: { value: wrinkles },
    scatterColor: { value: new Color(plan.tones.scatter) },
    shadowLight: { value: plan.finish.shadowLight },
    smileShare: uniforms.smileShare,
    browShare: uniforms.browShare,
    lidsClosed: uniforms.lidsClosed,
    ...throat?.uniforms,
  }
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, own)
    shadeOnHead(shader, uniforms)
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>${VERTEX_PARS}`)
      .replace('#include <beginnormal_vertex>', THROAT_FACING)
      .replace('#include <morphtarget_vertex>', WRAP_LIDS)
      .replace('#include <project_vertex>', THROAT_DEPTH)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${FRAGMENT_PARS}`)
      .replace('#include <color_fragment>', SKIN_TONE)
      .replace('#include <roughnessmap_fragment>', SKIN_ROUGHNESS)
      .replace('#include <normal_fragment_maps>', SKIN_RELIEF)
      .replace('#include <lights_physical_pars_fragment>', SKIN_LIGHT)
      .replace('#include <lights_fragment_end>', SKIN_OCCLUSION)
  }
  catchLanternLight(material)
  return material
}
