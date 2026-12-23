import { Color, DoubleSide, MeshPhysicalMaterial, MeshStandardMaterial } from 'three'
import { BASE_RADIUS } from './dimensions'
import { createContrastingReflection, createSoftReflection } from './studioReflection'

export const PALETTE = {
  sky: '#c3dfee',
  ink: '#12283f',
  lacquer: '#d3131c',
  cobalt: '#1c4fd0',
}

const WOOD_FUNCTIONS = `
varying vec3 vWoodPosition;
float woodHash(vec3 cell) {
  return fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
}
float woodNoise(vec3 point) {
  vec3 cell = floor(point);
  vec3 blend = fract(point);
  blend = blend * blend * (3.0 - 2.0 * blend);
  return mix(
    mix(mix(woodHash(cell), woodHash(cell + vec3(1, 0, 0)), blend.x),
        mix(woodHash(cell + vec3(0, 1, 0)), woodHash(cell + vec3(1, 1, 0)), blend.x), blend.y),
    mix(mix(woodHash(cell + vec3(0, 0, 1)), woodHash(cell + vec3(1, 0, 1)), blend.x),
        mix(woodHash(cell + vec3(0, 1, 1)), woodHash(cell + vec3(1, 1, 1)), blend.x), blend.y),
    blend.z);
}
float woodGrain(vec3 point) {
  vec3 stretched = point * vec3(0.1, 1.0, 1.0);
  float wander = woodNoise(stretched * 1.3) * 0.9 + woodNoise(stretched * 3.1) * 0.22;
  float ring = length(vec2(point.y + 2.6 + wander * 0.25, point.z * 0.8 + 0.7 + wander * 0.6)) * 11.0;
  float band = fract(ring);
  return smoothstep(0.0, 0.72, band) * (1.0 - smoothstep(0.86, 1.0, band));
}
float bentRimGrain(vec3 point) {
  vec2 around = normalize(point.xz) * 2.4;
  float wander = woodNoise(vec3(around, point.y * 1.5));
  float layers = woodNoise(vec3(around * 0.9, point.y * 16.0 + wander * 3.0));
  float threads = woodNoise(vec3(around * 2.5, point.y * 52.0 + wander * 6.0));
  return layers * 0.6 + threads * 0.3;
}
`

function createWoodMaterial() {
  const material = new MeshPhysicalMaterial({
    roughness: 0.62,
    metalness: 0,
    envMapIntensity: 0.55,
    clearcoat: 0.12,
    clearcoatRoughness: 0.4,
  })
  const lightWood = new Color('#985530')
  const darkWood = new Color('#552a14')
  material.onBeforeCompile = shader => {
    shader.uniforms.lightWood = { value: lightWood }
    shader.uniforms.darkWood = { value: darkWood }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWoodPosition;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWoodPosition = position;')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform vec3 lightWood;\nuniform vec3 darkWood;\n${WOOD_FUNCTIONS}`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float rimShare = smoothstep(${(BASE_RADIUS - 0.34).toFixed(2)}, ${(BASE_RADIUS - 0.27).toFixed(2)}, length(vWoodPosition.xz));
        float grain = mix(woodGrain(vWoodPosition), bentRimGrain(vWoodPosition), rimShare);
        float fibre = mix(woodNoise(vWoodPosition * vec3(3.0, 70.0, 70.0)), 0.5, rimShare);
        diffuseColor.rgb = mix(lightWood, darkWood, grain * 0.62) * (0.86 + fibre * 0.24);`
      )
  }
  return material
}

function createBowlGlassMaterial() {
  const material = new MeshPhysicalMaterial({
    color: '#4fb4e0',
    transparent: true,
    roughness: 0.03,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    side: DoubleSide,
    depthWrite: false,
  })
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float glancing = 1.0 - abs(dot(normalize(vViewPosition), normal));
      float reflected = max(max(outgoingLight.r, outgoingLight.g), outgoingLight.b);
      diffuseColor.a = clamp(0.13 + 0.62 * pow(glancing, 2.6) + 0.3 * smoothstep(0.75, 1.6, reflected), 0.0, 0.95);
      #include <opaque_fragment>`
    )
  }
  return material
}

export const finishes = {
  lacquer: new MeshPhysicalMaterial({
    color: PALETTE.lacquer,
    roughness: 0.34,
    envMapIntensity: 0.8,
    clearcoat: 0.9,
    clearcoatRoughness: 0.06,
  }),
  cobalt: new MeshPhysicalMaterial({
    color: PALETTE.cobalt,
    roughness: 0.32,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    side: DoubleSide,
  }),
  steel: new MeshStandardMaterial({
    color: '#e8eef2',
    metalness: 1,
    roughness: 0.16,
    envMap: createSoftReflection(),
    envMapIntensity: 1.25,
  }),
  polishedSteel: new MeshStandardMaterial({
    color: '#ffffff',
    metalness: 1,
    roughness: 0.03,
    envMap: createContrastingReflection(),
    envMapIntensity: 1.5,
  }),
  tray: new MeshPhysicalMaterial({
    color: '#f5f8fa',
    roughness: 0.34,
    clearcoat: 0.8,
    clearcoatRoughness: 0.12,
  }),
  glass: createBowlGlassMaterial(),
  wood: createWoodMaterial(),
}
