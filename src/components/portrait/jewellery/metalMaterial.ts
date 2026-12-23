import { Color, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking } from 'three'
import { NOISE_GLSL } from '../figure/noiseGlsl'
import { GLINT_GLSL, SKIN_BOUNCE_GLSL, placeJewelVertices } from './placementShaders'
import type { JewelPlacement } from './placementShaders'

export interface MetalTone {
  polished: Color
  recessed: Color
}

export type MetalName = 'gold' | 'silver' | 'copper'

export const METAL_TONES: Record<MetalName, MetalTone> = {
  gold: { polished: new Color().setRGB(1.0, 0.545, 0.115), recessed: new Color().setRGB(0.28, 0.085, 0.018) },
  silver: { polished: new Color().setRGB(0.95, 0.94, 0.94), recessed: new Color().setRGB(0.12, 0.125, 0.15) },
  copper: { polished: new Color().setRGB(1.0, 0.36, 0.17), recessed: new Color().setRGB(0.2, 0.05, 0.03) },
}

export function createMetalSheen({ polished, recessed }: MetalTone) {
  const uniforms = { metalPolished: { value: polished.clone() }, metalRecessed: { value: recessed.clone() } }
  const approach = (goal: MetalTone, elapsed: number) => {
    const share = 1 - Math.exp(-6 * elapsed)
    uniforms.metalPolished.value.lerp(goal.polished, share)
    uniforms.metalRecessed.value.lerp(goal.recessed, share)
  }
  return { uniforms, approach }
}

export type MetalSheen = ReturnType<typeof createMetalSheen>

const METAL_VERTEX_PARS_GLSL = /* glsl */ `
attribute vec3 outward;
attribute vec2 finish;
varying vec3 vPlace;
varying vec3 vOutward;
varying vec2 vFinish;
`

const METAL_VERTEX_GLSL = /* glsl */ `
  vPlace = restCentre + restOffset;
  vOutward = mat3(modelMatrix) * outward;
  vFinish = finish;
`

const METAL_PARS_GLSL = /* glsl */ `
varying vec3 vPlace;
varying vec3 vOutward;
varying vec2 vFinish;
uniform mat3 normalMatrix;
uniform vec3 metalPolished;
uniform vec3 metalRecessed;
${NOISE_GLSL}
${SKIN_BOUNCE_GLSL}
${GLINT_GLSL}

vec3 cellPoint(vec3 cell) {
  return vec3(cellHash(cell), cellHash(cell + 19.19), cellHash(cell + 47.7));
}

vec3 hammerDent(vec3 point) {
  vec3 cell = floor(point - 0.5);
  vec3 share = point - cell;
  vec3 slope = vec3(0.0);
  float total = 0.0;
  for (int corner = 0; corner < 8; corner++) {
    vec3 beside = vec3(float(corner & 1), float((corner >> 1) & 1), float(corner >> 2));
    vec3 away = share - beside - 0.12 - 0.76 * cellPoint(cell + beside);
    float weight = exp(-15.0 * dot(away, away));
    slope += away * weight;
    total += weight;
  }
  return slope / max(total, 1e-5);
}

float scratchLine(vec3 place, vec3 along, float density) {
  float stretch = dot(place, along);
  vec3 squeezed = (place - along * stretch * 0.95) * density;
  return softNoise(squeezed);
}
`

const METAL_COLOR_GLSL = /* glsl */ `
  float crevice = clamp(vFinish.y, 0.0, 1.0);
  float tarnish = layeredNoise(vPlace * 23.0);
  diffuseColor.rgb = mix(metalPolished, metalRecessed, crevice);
  diffuseColor.rgb *= 0.9 + 0.16 * tarnish;
`

const METAL_ROUGHNESS_GLSL = /* glsl */ `
  float roughnessFactor = roughness + 0.12 * (tarnish - 0.5) + 0.35 * crevice;
`

const METAL_NORMAL_GLSL = /* glsl */ `
  float placeStep = length(fwidth(vPlace));
  float dentDepth = vFinish.x * (1.0 - smoothstep(0.012, 0.03, placeStep));
  vec3 dent = dentDepth > 0.01 ? hammerDent(vPlace * 30.0) * dentDepth : vec3(0.0);
  float scratchFade = 1.0 - smoothstep(0.0012, 0.005, placeStep);
  vec3 scratch = vec3(0.0);
  if (scratchFade > 0.0) {
    vec3 firstWay = normalize(vec3(0.8, 0.5, 0.33));
    vec3 secondWay = normalize(vec3(-0.45, 0.82, 0.35));
    float firstLine = scratchLine(vPlace, firstWay, 420.0) - scratchLine(vPlace + cross(firstWay, vec3(0.0, 0.0008, 0.0)), firstWay, 420.0);
    float secondLine = scratchLine(vPlace, secondWay, 330.0) - scratchLine(vPlace + cross(secondWay, vec3(0.0, 0.0, 0.0009)), secondWay, 330.0);
    scratch = (cross(firstWay, vec3(0.0, 1.0, 0.0)) * firstLine + cross(secondWay, vec3(0.0, 0.0, 1.0)) * secondLine) * scratchFade;
  }
  normal = normalize(normal - normalMatrix * (dent * 0.62 + scratch * 0.22));
  roughnessFactor = min(roughnessFactor + 0.35 * clamp(length(fwidth(normal)) - 0.25, 0.0, 1.0), 0.75);
`

const METAL_BOUNCE_GLSL = /* glsl */ `
  #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
    vec3 mirrored = transformDirectionByInverseViewMatrix(reflect(-geometryViewDir, geometryNormal), viewMatrix);
    float nearness = min(length(vOutward), 1.0) * 0.85;
    float brightness = dot(radiance, vec3(0.2126, 0.7152, 0.0722));
    radiance = mix(radiance, vec3(1.07, 1.0, 0.92) * brightness, 0.75);
    float horizon = smoothstep(-0.45, 0.35, mirrored.y);
    radiance *= mix(mix(0.42, 1.9, horizon), 1.0, smoothstep(0.25, 1.2, brightness));
    radiance = withSkinBounce(radiance, mirrored, normalize(vOutward + 1e-5), nearness);
    radiance += jewelGlints(mirrored, material.roughness);
    radiance *= 1.0 - 0.55 * crevice;
  #endif
`

export function createMetalMaterials(placement: JewelPlacement, sheen: MetalSheen) {
  const surface = new MeshStandardMaterial({ metalness: 1, roughness: 0.21, envMapIntensity: 1.35 })
  surface.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, sheen.uniforms)
    placeJewelVertices(shader, { placement, isLit: true, parsGlsl: METAL_VERTEX_PARS_GLSL, mainGlsl: METAL_VERTEX_GLSL })
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${METAL_PARS_GLSL}`)
      .replace('#include <map_fragment>', METAL_COLOR_GLSL)
      .replace('#include <roughnessmap_fragment>', METAL_ROUGHNESS_GLSL)
      .replace('#include <normal_fragment_maps>', METAL_NORMAL_GLSL)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n${METAL_BOUNCE_GLSL}`)
  }
  surface.customProgramCacheKey = () => `portrait-metal-${placement}`
  return { surface, depth: createJewelDepthMaterial(placement) }
}

function createJewelDepthMaterial(placement: JewelPlacement) {
  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking })
  depth.onBeforeCompile = shader => placeJewelVertices(shader, { placement, isLit: false })
  depth.customProgramCacheKey = () => `portrait-jewel-depth-${placement}`
  return depth
}
