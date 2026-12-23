import {
  AddEquation,
  CustomBlending,
  DoubleSide,
  DstColorFactor,
  MeshDepthMaterial,
  MeshStandardMaterial,
  OneFactor,
  RGBADepthPacking,
  ShaderMaterial,
  SrcAlphaFactor,
  ZeroFactor,
} from 'three'
import type { WebGLProgramParametersWithUniforms } from 'three'
import { ambience } from '../ambience'
import { glowMaterial } from '../glow'
import { signTexture } from './signAtlas'

const { lampShare } = glowMaterial.uniforms
const { wetness, elapsed, breeze, gustPhase } = ambience

const NOISE = `
float hashAt(vec2 cell) { return fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453); }
float noiseAt(vec2 spot) {
  vec2 cell = floor(spot);
  vec2 part = fract(spot);
  part = part * part * (3.0 - 2.0 * part);
  return mix(mix(hashAt(cell), hashAt(cell + vec2(1.0, 0.0)), part.x),
    mix(hashAt(cell + vec2(0.0, 1.0)), hashAt(cell + vec2(1.0, 1.0)), part.x), part.y);
}`

const LAMP_VERTEX = `
attribute vec4 lamplight;
varying vec4 lampReceived;
varying vec3 lampFacing;`

const LAMP_FRAGMENT = `
uniform float lampShare;
varying vec4 lampReceived;
varying vec3 lampFacing;
vec3 lampGlow(vec3 surfaceColor) {
  float facing = abs(dot(normalize(lampFacing), lampReceived.xyz));
  return surfaceColor * vec3(1.0, 0.6, 0.27) * (lampReceived.w * 0.3 + facing * 0.8) * lampShare;
}`

export const solidMaterial = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, envMapIntensity: 1.1 })
solidMaterial.onBeforeCompile = shader => {
  shader.uniforms.wetness = wetness
  shader.uniforms.lampShare = lampShare
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>\nattribute vec3 surface;\nvarying vec3 surfaceTraits;\nvarying vec2 grainSpot;${LAMP_VERTEX}`
    )
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      surfaceTraits = surface;
      grainSpot = uv;
      lampReceived = lamplight;
      #ifdef USE_INSTANCING
        lampFacing = mat3(instanceMatrix) * normal;
      #else
        lampFacing = normal;
      #endif`
    )
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>\nuniform float wetness;\nvarying vec3 surfaceTraits;\nvarying vec2 grainSpot;${LAMP_FRAGMENT}${NOISE}`
    )
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      float grainFade = 1.0 - smoothstep(0.35, 1.1, length(fwidth(grainSpot)) * 48.0);
      if (surfaceTraits.z > 0.0) {
        float streak = noiseAt(vec2(grainSpot.x * 2.3, grainSpot.y * 48.0)) * 0.62 + noiseAt(vec2(grainSpot.x * 7.0, grainSpot.y * 130.0)) * 0.38;
        float board = noiseAt(vec2(grainSpot.x * 0.7, grainSpot.y * 6.0));
        diffuseColor.rgb *= mix(1.0, mix(0.9, 0.62 + streak * 0.62, grainFade) * (0.86 + board * 0.26), surfaceTraits.z);
      } else if (surfaceTraits.z < 0.0) {
        float swirl = noiseAt(grainSpot * 7.0) + noiseAt(grainSpot * 19.0) * 0.4;
        float vein = 1.0 - smoothstep(0.0, 0.16, abs(sin((grainSpot.x + grainSpot.y * 0.6) * 11.0 + swirl * 5.0)));
        diffuseColor.rgb *= 1.0 + surfaceTraits.z * (vein * 0.32 + (swirl - 0.7) * 0.12);
      }
      diffuseColor.rgb *= 1.0 - wetness * 0.2 * smoothstep(0.3, 0.8, surfaceTraits.x);`
    )
    .replace(
      '#include <roughnessmap_fragment>',
      'float roughnessFactor = mix(surfaceTraits.x, surfaceTraits.x * 0.45 + 0.05, wetness);'
    )
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = surfaceTraits.y;')
    .replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance += lampGlow(diffuseColor.rgb);'
    )
}

export const SWING_FUNCTION = `
uniform float gustPhase;
uniform float breeze;
vec3 swingAway(vec3 spot, vec4 swing, float hang) {
  float travel = spot.x * 0.7 + spot.z * 0.5;
  float swell = sin(gustPhase * 1.5 - travel * 0.55 + swing.w * 0.4) * 0.5 + 0.5;
  float lean = breeze * (0.1 + swell * 0.62) + breeze * 0.16 * sin(gustPhase * 3.3 + swing.w);
  float ripple = breeze * sin(gustPhase * 7.0 - travel * 5.0 - hang * 9.0 + swing.w) * hang * 0.42;
  float reach = swing.z * lean + ripple;
  return vec3(swing.x * reach, abs(reach) * lean * 0.5, swing.y * reach);
}`

function addSwing(shader: WebGLProgramParametersWithUniforms) {
  shader.uniforms.gustPhase = gustPhase
  shader.uniforms.breeze = breeze
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>\nattribute vec4 swing;\nattribute vec2 cloth;\nvarying float shine;\nvarying vec3 paperSpot;${SWING_FUNCTION}`
    )
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      transformed += swingAway(position, swing, cloth.x);
      shine = cloth.y;
      paperSpot = position;`
    )
}

export const paperMaterial = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.84 })
paperMaterial.onBeforeCompile = shader => {
  addSwing(shader)
  shader.uniforms.lampShare = lampShare
  shader.uniforms.elapsed = elapsed
  shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>${LAMP_VERTEX}`).replace(
    '#include <beginnormal_vertex>',
    `#include <beginnormal_vertex>
    lampReceived = lamplight;
    lampFacing = normal;
    objectNormal.xz += vec2(swing.x, swing.y) * sin(gustPhase * 7.0 - (position.x * 0.7 + position.z * 0.5) * 5.0 + swing.w) * cloth.x * breeze * 0.8;`
  )
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>\nuniform float elapsed;\nvarying float shine;\nvarying vec3 paperSpot;${LAMP_FRAGMENT}${NOISE}`
    )
    .replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      if (shine < 0.0) {
          float lump = noiseAt(paperSpot.xz * 46.0) * 0.6 + noiseAt(paperSpot.xz * 97.0) * 0.4;
        float breath = noiseAt(paperSpot.xz * 7.0 + vec2(elapsed * 0.45, -elapsed * 0.3));
        float ember = smoothstep(0.62, 0.3, lump) * (0.35 + breath * 0.9);
        diffuseColor.rgb *= 0.5 + lump;
        totalEmissiveRadiance += vec3(1.0, 0.14 + ember * 0.16, 0.02) * ember * ember * 2.6;
      } else {
        totalEmissiveRadiance += vColor.rgb * (shine * lampShare * 2.6 + (1.0 - lampShare) * 0.07) + lampGlow(diffuseColor.rgb);
      }`
    )
}

export const paperShadowMaterial = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide })
paperShadowMaterial.onBeforeCompile = addSwing

export const signMaterial = new MeshStandardMaterial({
  map: signTexture,
  roughness: 0.55,
  emissive: '#ffd6a0',
  emissiveMap: signTexture,
  emissiveIntensity: 0,
})

export const glassMaterial = new MeshStandardMaterial({
  vertexColors: true,
  side: DoubleSide,
  roughness: 0.05,
  transparent: true,
  opacity: 0.42,
  depthWrite: false,
  envMapIntensity: 2.2,
})

const lightBlending = {
  transparent: true,
  depthWrite: false,
  blending: CustomBlending,
  blendEquation: AddEquation,
  blendSrc: SrcAlphaFactor,
  blendDst: OneFactor,
  blendSrcAlpha: ZeroFactor,
  blendDstAlpha: OneFactor,
} as const

export const festoonGlowMaterial = new ShaderMaterial({
  uniforms: { lampShare, wetness, gustPhase, breeze, elapsed },
  vertexShader: `
    attribute vec3 center;
    attribute vec4 swing;
    attribute vec4 tint;
    uniform float elapsed;
    varying vec2 spot;
    varying vec4 light;
    ${SWING_FUNCTION}
    void main() {
      spot = uv * 2.0 - 1.0;
      float size = abs(tint.w);
      light = vec4(tint.rgb, tint.w < 0.0 ? 0.8 + 0.2 * sin(elapsed * 9.0 + sin(elapsed * 5.3) * 2.0) : -1.0);
      vec4 middle = modelViewMatrix * vec4(center + swingAway(center, swing, 0.0), 1.0);
      middle.xy += position.xy * size;
      middle.z += 0.12;
      gl_Position = projectionMatrix * middle;
    }`,
  fragmentShader: `
    uniform float lampShare;
    uniform float wetness;
    varying vec2 spot;
    varying vec4 light;
    void main() {
      float reach = clamp(1.0 - length(spot), 0.0, 1.0);
      float glow = pow(reach, 2.6) * (0.3 + wetness * 0.14) + pow(reach, 9.0) * 0.6;
      float strength = light.a < 0.0 ? lampShare : light.a * (0.35 + lampShare * 0.65);
      gl_FragColor = vec4(light.rgb, glow * strength);
    }`,
  ...lightBlending,
})

export const lightPoolMaterial = new ShaderMaterial({
  uniforms: { lampShare, wetness },
  vertexShader: `
    varying vec2 spot;
    void main() {
      spot = uv * 2.0 - 1.0;
      gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform float lampShare;
    uniform float wetness;
    varying vec2 spot;
    void main() {
      float reach = clamp(1.0 - length(spot), 0.0, 1.0);
      gl_FragColor = vec4(vec3(1.0, 0.6, 0.26) * reach * reach * lampShare * (0.4 + wetness * 0.16), 1.0);
    }`,
  ...lightBlending,
  blendSrc: DstColorFactor,
  polygonOffset: true,
  polygonOffsetFactor: -2,
  polygonOffsetUnits: -2,
})

export const smokeMaterial = new ShaderMaterial({
  uniforms: {
    elapsed,
    breeze,
    gustPhase,
    wetness,
    lampShare,
  },
  vertexShader: `
    attribute vec3 source;
    attribute vec4 puff;
    uniform float elapsed;
    uniform float breeze;
    uniform float gustPhase;
    uniform float wetness;
    varying vec2 spot;
    varying float age;
    varying float seed;
    void main() {
      spot = uv * 2.0 - 1.0;
      seed = puff.x;
      age = fract(elapsed * puff.y + puff.x);
      float climb = age * (2.9 + puff.z * 1.1);
      float drift = age * age * (0.5 + breeze * 3.6);
      float curl = sin(age * 9.0 + puff.x * 40.0 + elapsed * 0.7) * 0.2 * age + sin(gustPhase * 1.5 + puff.w) * 0.14 * age;
      vec3 middle = source + vec3(drift * 0.9 + curl, climb, drift * 0.35 - curl * 0.6);
      vec4 seen = modelViewMatrix * vec4(middle, 1.0);
      seen.xy += position.xy * (0.24 + age * 1.75);
      gl_Position = projectionMatrix * seen;
    }`,
  fragmentShader: `
    uniform float elapsed;
    uniform float wetness;
    uniform float lampShare;
    varying vec2 spot;
    varying float age;
    varying float seed;
    ${NOISE}
    void main() {
      float reach = clamp(1.0 - length(spot), 0.0, 1.0);
      vec2 drift = vec2(seed * 31.0, seed * 17.0 - elapsed * 0.35);
      float wisps = noiseAt(spot * 1.7 + drift) * 0.65 + noiseAt(spot * 4.2 - drift) * 0.35;
      float body = smoothstep(0.24, 0.85, wisps * 1.25 * smoothstep(0.0, 0.55, reach) + reach * 0.18);
      float presence = smoothstep(0.0, 0.1, age) * pow(1.0 - age, 1.6);
      vec3 daySmoke = mix(vec3(0.72, 0.73, 0.77), vec3(0.95, 0.94, 0.93), clamp(0.5 + spot.y * 0.5 + wisps * 0.3, 0.0, 1.0));
      vec3 nightSmoke = mix(vec3(0.62, 0.36, 0.2), vec3(0.24, 0.22, 0.3), smoothstep(0.05, 0.5, age));
      gl_FragColor = vec4(mix(daySmoke, nightSmoke, lampShare), body * presence * 0.52 * (1.0 - wetness * 0.6));
    }`,
  transparent: true,
  depthWrite: false,
})
