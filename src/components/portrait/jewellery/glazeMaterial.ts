import { MeshPhysicalMaterial } from 'three'
import { NOISE_GLSL } from '../figure/noiseGlsl'
import { GLINT_GLSL, SKIN_BOUNCE_GLSL, placeJewelVertices } from './placementShaders'
import type { JewelPlacement } from './placementShaders'

const GLAZE_VERTEX_PARS_GLSL = /* glsl */ `
attribute vec3 tint;
attribute vec3 secondTint;
attribute vec4 beadPlace;
attribute vec3 glaze;
varying vec3 vTint;
varying vec3 vSecondTint;
varying vec4 vBeadPlace;
varying vec3 vGlaze;
`

const GLAZE_VERTEX_GLSL = /* glsl */ `
  vTint = tint;
  vSecondTint = secondTint;
  vBeadPlace = beadPlace;
  vGlaze = glaze;
`

const GLAZE_PARS_GLSL = /* glsl */ `
varying vec3 vTint;
varying vec3 vSecondTint;
varying vec4 vBeadPlace;
varying vec3 vGlaze;
uniform mat3 normalMatrix;
${NOISE_GLSL}
${SKIN_BOUNCE_GLSL}
${GLINT_GLSL}
`

const GLAZE_COLOR_GLSL = /* glsl */ `
  vec3 beadPoint = vBeadPlace.xyz;
  vec3 beadNoisePoint = beadPoint + vBeadPlace.w;
  float glassiness = vGlaze.x;
  float gloss = vGlaze.y;
  float flow = layeredNoise(beadNoisePoint * 2.6);
  float grain = softNoise(beadNoisePoint * 46.0);
  float paint = 0.0;
  float softFlow = softNoise(beadNoisePoint * 1.9);
  if (vGlaze.z > 3.5) {
    paint = smoothstep(-0.1, -0.95, beadPoint.y + (softFlow - 0.5) * 0.5) * 0.8;
  } else if (vGlaze.z > 2.5) {
    float turn = atan(beadPoint.x, beadPoint.z);
    float stroke = sin(turn * 4.0 + beadPoint.y * 3.4 + (softFlow - 0.5) * 2.6);
    paint = smoothstep(0.44, 0.54, stroke) * smoothstep(0.8, 0.72, abs(beadPoint.y) + (softFlow - 0.5) * 0.35);
  } else if (vGlaze.z > 1.5) {
    vec3 speckCell = beadNoisePoint * 5.5;
    vec3 cell = floor(speckCell);
    vec3 speckCentre = 0.3 + 0.4 * vec3(cellHash(cell), cellHash(cell + 11.3), cellHash(cell + 23.9));
    float speckSize = 0.06 + 0.24 * cellHash(cell + 41.0) * cellHash(cell + 5.0);
    paint = smoothstep(speckSize, speckSize * 0.6, distance(fract(speckCell), speckCentre)) * 0.85;
  } else if (vGlaze.z > 0.5) {
    float band = sin(beadPoint.y * 11.0 + (softFlow - 0.5) * 1.8 + vBeadPlace.w);
    paint = smoothstep(0.25, 0.45, band);
  }
  vec3 ceramicColor = mix(vTint * (0.72 + 0.56 * flow), vSecondTint, paint);
  ceramicColor *= 0.93 + 0.14 * grain;
  vec3 glassColor = mix(vTint, vSecondTint, smoothstep(0.42, 0.75, flow) * 0.55);
  diffuseColor.rgb = mix(ceramicColor, glassColor * 0.35, glassiness);
`

const GLAZE_ROUGHNESS_GLSL = /* glsl */ `
  float roughnessFactor = mix(mix(0.82, 0.38, gloss), 0.12, glassiness);
`

const GLAZE_NORMAL_GLSL = /* glsl */ `
  float waveStep = 0.05;
  float waveCentre = softNoise(beadNoisePoint * 3.4);
  vec3 wave = vec3(
    softNoise((beadNoisePoint + vec3(waveStep, 0.0, 0.0)) * 3.4),
    softNoise((beadNoisePoint + vec3(0.0, waveStep, 0.0)) * 3.4),
    softNoise((beadNoisePoint + vec3(0.0, 0.0, waveStep)) * 3.4)
  ) - waveCentre;
  float twist = sin((beadPoint.x + beadPoint.y + beadPoint.z) * 60.0) * step(gloss, 0.05);
  normal = normalize(normal - normalMatrix * (wave * 0.55 + vec3(twist * 0.18)));
`

const GLAZE_CLEARCOAT_GLSL = /* glsl */ `
  #include <lights_physical_fragment>
  material.clearcoat = gloss;
  material.clearcoatRoughness = 0.06 + 0.05 * grain;
`

const GLAZE_GLINT_GLSL = /* glsl */ `
  #include <lights_fragment_maps>
  #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
    vec3 coatMirrored = transformDirectionByInverseViewMatrix(reflect(-geometryViewDir, normal), viewMatrix);
    clearcoatRadiance += jewelGlints(coatMirrored, 0.3) * 0.9 * gloss;
  #endif
`

const GLAZE_THROUGH_GLSL = /* glsl */ `
  #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
    if (glassiness > 0.01) {
      vec3 bent = refract(-geometryViewDir, geometryNormal, 0.68);
      vec3 beyond = getIBLRadiance(bent, bent, 0.35);
      beyond = withSkinBounce(beyond, transformDirectionByInverseViewMatrix(bent, viewMatrix), vec3(0.0, 0.12, 0.99), 0.45);
      float depthThrough = clamp(dot(geometryNormal, geometryViewDir), 0.0, 1.0);
      vec3 absorbed = pow(max(glassColor, vec3(0.004)), vec3(0.45 + 0.75 * depthThrough));
      reflectedLight.indirectDiffuse += beyond * absorbed * glassiness * 0.85;
    }
  #endif
`

export function createGlazeMaterial(placement: JewelPlacement) {
  const surface = new MeshPhysicalMaterial({ metalness: 0, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.1 })
  surface.onBeforeCompile = shader => {
    placeJewelVertices(shader, { placement, isLit: true, parsGlsl: GLAZE_VERTEX_PARS_GLSL, mainGlsl: GLAZE_VERTEX_GLSL })
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${GLAZE_PARS_GLSL}`)
      .replace('#include <map_fragment>', GLAZE_COLOR_GLSL)
      .replace('#include <roughnessmap_fragment>', GLAZE_ROUGHNESS_GLSL)
      .replace('#include <normal_fragment_maps>', GLAZE_NORMAL_GLSL)
      .replace('#include <lights_physical_fragment>', GLAZE_CLEARCOAT_GLSL)
      .replace('#include <lights_fragment_maps>', GLAZE_GLINT_GLSL)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${GLAZE_THROUGH_GLSL}`)
  }
  surface.customProgramCacheKey = () => `portrait-glaze-${placement}`
  return surface
}
