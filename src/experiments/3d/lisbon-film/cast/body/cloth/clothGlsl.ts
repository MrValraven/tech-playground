import { NOISE_GLSL } from '../../../../../../components/portrait/figure/noiseGlsl'
import { BLOSSOM_GLSL, KNIT_GLSL } from './patternGlsl'
import { SKIN_COLOR, SKIN_PARS } from './skinGlsl'

export const CLOTH_PARS = `
varying vec4 vWeave;
varying float openness;
flat varying float fabric;
varying vec3 restSpot;
${NOISE_GLSL}
float hashOf(vec2 cell) {
  vec3 mixed = fract(vec3(cell.xyx) * 0.1031);
  mixed += dot(mixed, mixed.yzx + 33.33);
  return fract((mixed.x + mixed.y) * mixed.z);
}
float softGrain(vec2 place) {
  vec2 cell = floor(place);
  vec2 inside = fract(place);
  inside = inside * inside * inside * (inside * (inside * 6.0 - 15.0) + 10.0);
  float lower = mix(hashOf(cell), hashOf(cell + vec2(1.0, 0.0)), inside.x);
  float upper = mix(hashOf(cell + vec2(0.0, 1.0)), hashOf(cell + vec2(1.0, 1.0)), inside.x);
  return mix(lower, upper, inside.y);
}
bool isFabric(float kind) { return abs(fabric - kind) < 0.5; }
${KNIT_GLSL}
${BLOSSOM_GLSL}
${SKIN_PARS}
float foldHeight(vec2 spot) {
  if (fabric > 10.5) return 0.0;
  float wrinkles = (softGrain(vec2(spot.x * 11.0 + spot.y * 7.0, spot.y * 34.0)) - 0.5) * 0.0046 + (softGrain(vec2(spot.x * 19.0 - spot.y * 23.0, spot.y * 61.0) + 7.0) - 0.5) * 0.0019;
  float falls = (softGrain(vec2(spot.x * 21.0 + softGrain(spot * 5.0) * 1.4, spot.y * 2.6) + 3.0) - 0.5) * 0.009;
  return wrinkles * vWeave.z + falls * vWeave.w;
}
float threadHeight(vec2 spot, float pixel) {
  if (isFabric(1.0)) return knitHeight(spot) * (1.0 - smoothstep(0.0011, 0.0034, pixel));
  if (isFabric(2.0)) return ribHeight(spot) * (1.0 - smoothstep(0.0016, 0.0048, pixel));
  if (isFabric(4.0) || isFabric(5.0)) return (softGrain(vec2(spot.x + spot.y, spot.y - spot.x) * vec2(420.0, 1500.0)) - 0.5) * 0.00022 * (1.0 - smoothstep(0.0002, 0.0009, pixel));
  if (isFabric(8.0)) return (softGrain(spot * 700.0) - 0.5) * 0.00012 * (1.0 - smoothstep(0.0003, 0.0012, pixel));
  if (isFabric(9.0) || isFabric(13.0) || isFabric(7.0)) return 0.0;
  return (softGrain(spot * vec2(1500.0, 1300.0)) - 0.5) * 0.00014 * (1.0 - smoothstep(0.0002, 0.0008, pixel));
}
float clothHeight(vec2 spot, float pixel) { return foldHeight(spot) + threadHeight(spot, pixel); }
float furrow = 0.0;`

export const CLOTH_COLOR = `
float weavePixel = length(fwidth(vWeave.xy)) * 0.7;
${SKIN_COLOR}
float clothTone = softGrain(vWeave.xy * 9.0) * 0.6 + softGrain(vWeave.xy * 31.0) * 0.4 - 0.5;
if (isFabric(3.0)) diffuseColor.rgb = blossomPrint(diffuseColor.rgb, vWeave.xy, weavePixel);
if (fabric < 8.0) diffuseColor.rgb *= 1.0 + clothTone * 0.1;
if (isFabric(1.0) || isFabric(2.0)) {
  float yarn = isFabric(1.0) ? knitHeight(vWeave.xy) / 0.0016 : ribHeight(vWeave.xy) / 0.0024;
  float yarnShare = 1.0 - smoothstep(0.0011, 0.0036, weavePixel);
  diffuseColor.rgb *= mix(0.86, 0.6 + 0.5 * yarn, yarnShare);
  diffuseColor.rgb *= 1.0 + (hashOf(floor(vWeave.xy * vec2(90.0, 260.0))) - 0.5) * 0.12 * yarnShare;
}
if (isFabric(4.0)) diffuseColor.rgb *= 1.0 + (softGrain(vWeave.xy * vec2(900.0, 700.0)) - 0.5) * 0.3 * (1.0 - smoothstep(0.0003, 0.0012, weavePixel));
if (isFabric(5.0)) diffuseColor.rgb *= 1.0 + (softGrain(vWeave.xy * vec2(1100.0, 240.0)) - 0.5) * 0.34 * (1.0 - smoothstep(0.0003, 0.0014, weavePixel));
diffuseColor.rgb *= mix(0.55, 1.0, openness);`

export const CLOTH_SURFACE = `
clothFuzz = 0.12;
if (isFabric(1.0) || isFabric(2.0)) { roughnessFactor = 0.95; clothFuzz = 0.55; }
if (isFabric(3.0) || isFabric(6.0)) { roughnessFactor = 0.78; clothFuzz = 0.16; }
if (isFabric(4.0)) { roughnessFactor = 0.8; clothFuzz = 0.4; }
if (isFabric(5.0)) { roughnessFactor = 0.84; clothFuzz = 0.32; }
if (isFabric(7.0)) { roughnessFactor = 0.48; clothFuzz = 0.1; }
if (isFabric(8.0)) { roughnessFactor = 0.36 + 0.16 * softGrain(vWeave.xy * 40.0); clothFuzz = 0.0; }
if (isFabric(9.0)) { roughnessFactor = 0.3; metalnessFactor = 0.92; clothFuzz = 0.0; }
if (isFabric(10.0)) { roughnessFactor = 0.62; clothFuzz = 0.42; }
if (isFabric(11.0)) { roughnessFactor = 0.7; clothFuzz = 0.0; }
if (isFabric(12.0)) { roughnessFactor = 0.56 - vWeave.w * 0.06; clothFuzz = 0.1; clothScatter = vec3(1.0, 0.36, 0.24) * 0.5; }
if (isFabric(13.0)) { roughnessFactor = 0.24; clothFuzz = 0.0; clothScatter = vec3(0.5, 0.2, 0.15) * 0.4; }`

export const CLOTH_RELIEF = `
if (isFabric(12.0)) normal = skinRelief(normal, weavePixel);
else {
  vec2 stepX = dFdx(vWeave.xy);
  vec2 stepY = dFdy(vWeave.xy);
  float height = clothHeight(vWeave.xy, weavePixel);
  vec2 rise = vec2(clothHeight(vWeave.xy + stepX, weavePixel), clothHeight(vWeave.xy + stepY, weavePixel)) - height;
  furrow = clamp(-foldHeight(vWeave.xy) * 160.0, 0.0, 0.5);
  vec3 alongX = dFdx(-vViewPosition);
  vec3 alongY = dFdy(-vViewPosition);
  vec3 slopeX = cross(alongY, normal);
  vec3 slopeY = cross(normal, alongX);
  float area = dot(alongX, slopeX) * faceDirection;
  vec3 tilt = sign(area) * (rise.x * slopeX + rise.y * slopeY);
  normal = normalize(abs(area) * normal - clamp(tilt, -abs(area) * 1.6, abs(area) * 1.6));
}`

export const CLOTH_LIGHT = `
float clothFuzz = 0.0;
vec3 clothScatter = vec3(0.0);
void RE_Direct_Cloth(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
  float facing = dot(geometryNormal, directLight.direction);
  vec3 litBefore = reflectedLight.directDiffuse;
  RE_Direct_Physical(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  if (clothScatter.r > 0.0) {
    vec3 wrapped = clamp((vec3(facing) + clothScatter) / (1.0 + clothScatter), 0.0, 1.0);
    reflectedLight.directDiffuse = litBefore + wrapped * directLight.color * BRDF_Lambert(material.diffuseColor);
  }
  float grazing = pow(1.0 - clamp(dot(geometryNormal, geometryViewDir), 0.0, 1.0), 2.6);
  float lit = clamp((facing + 0.3) / 1.3, 0.0, 1.0);
  reflectedLight.directDiffuse += directLight.color * (material.diffuseColor * 0.75 + 0.02) * grazing * lit * clothFuzz * 0.6;
}
#undef RE_Direct
#define RE_Direct RE_Direct_Cloth`

export const CLOTH_OCCLUSION = `
float reachedByLight = openness * (1.0 - furrow);
reflectedLight.indirectDiffuse *= reachedByLight;
reflectedLight.indirectSpecular *= reachedByLight * reachedByLight;
reflectedLight.directDiffuse *= mix(0.45, 1.0, openness) * (1.0 - furrow * 0.35);
reflectedLight.indirectDiffuse += reflectedLight.indirectDiffuse * clothFuzz * pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0) * 0.8;`
