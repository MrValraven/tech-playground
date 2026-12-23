import { Color, DoubleSide, MeshDepthMaterial, MeshPhysicalMaterial, ShaderChunk, Vector3 } from 'three'
import type { Texture, WebGLProgramParametersWithUniforms } from 'three'
import { CLOTH_POINTS } from './clothGrid'
import { FABRIC_LOOKS } from './fabrics'
import type { FabricLook, FabricName } from './fabrics'

const SURFACE_GLSL = /* glsl */ `
uniform highp sampler2D clothPoints;

vec3 clothPointAt(ivec2 cell) {
  return texelFetch(clothPoints, cell + 1, 0).xyz;
}

void evaluateCloth(vec2 gridPoint, out vec3 surface, out vec3 across, out vec3 along, out vec3 bend) {
  ivec2 cell = ivec2(min(floor(gridPoint), vec2(${CLOTH_POINTS - 2}.0)));
  vec2 share = gridPoint - vec2(cell);
  vec2 rest = 1.0 - share;
  vec2 weights[4];
  vec2 slopes[4];
  vec2 curves[4];
  weights[0] = rest * rest * rest / 6.0;
  weights[1] = (4.0 + share * share * (3.0 * share - 6.0)) / 6.0;
  weights[2] = (4.0 + rest * rest * (3.0 * rest - 6.0)) / 6.0;
  weights[3] = share * share * share / 6.0;
  slopes[0] = -0.5 * rest * rest;
  slopes[1] = share * (1.5 * share - 2.0);
  slopes[2] = -rest * (1.5 * rest - 2.0);
  slopes[3] = 0.5 * share * share;
  curves[0] = rest;
  curves[1] = 3.0 * share - 2.0;
  curves[2] = 3.0 * rest - 2.0;
  curves[3] = share;
  surface = vec3(0.0);
  across = vec3(0.0);
  along = vec3(0.0);
  bend = vec3(0.0);
  for (int row = 0; row < 4; row++) {
    for (int column = 0; column < 4; column++) {
      vec3 control = clothPointAt(cell + ivec2(column - 1, row - 1));
      surface += control * weights[column].x * weights[row].y;
      across += control * slopes[column].x * weights[row].y;
      along += control * weights[column].x * slopes[row].y;
      bend += control * (curves[column].x * weights[row].y + weights[column].x * curves[row].y);
    }
  }
}
`

const SHEET_VERTEX_GLSL = /* glsl */ `
  vec3 clothSurface;
  vec3 clothAcross;
  vec3 clothAlong;
  vec3 clothBend;
  evaluateCloth(position.xy, clothSurface, clothAcross, clothAlong, clothBend);
  vec3 clothNormal = normalize(cross(clothAlong, clothAcross));
`

const HEM_VERTEX_GLSL = /* glsl */ `
  vec3 hemOutward = normalize(clothAcross * tangent.x + clothAlong * tangent.y);
  vec3 hemNormal = cos(position.z) * hemOutward + sin(position.z) * clothNormal;
  clothSurface += hemNormal * HEM_RADIUS - hemOutward * HEM_RADIUS * 0.6;
`

const FABRIC_FRAGMENT_PARS_GLSL = /* glsl */ `
uniform sampler2D previousPattern;
uniform sampler2D nextPattern;
uniform sampler2D weave;
uniform float patternBlend;
uniform vec3 backColor;
uniform vec3 firstInk;
uniform vec3 secondInk;
uniform vec3 hemColor;
uniform float weaveScale;
uniform float weaveDepth;
uniform float glow;
uniform vec3 grazingColor;
uniform float grazingStrength;
uniform vec3 keyDirection;
uniform vec3 keyColor;
varying vec2 vClothUv;
varying float vHollow;
varying float vHemTurn;
`

const FABRIC_COLOR_GLSL = /* glsl */ `
  float faceShare = gl_FrontFacing ? 1.0 : 0.0;
  vec3 patternMask = mix(texture2D(previousPattern, vClothUv).rgb, texture2D(nextPattern, vClothUv).rgb, patternBlend);
  vec4 weaveSample = texture2D(weave, vClothUv * weaveScale);
  vec2 threadsPerPixel = fwidth(vClothUv) * weaveScale * 8.0;
  float visibleWeave = weaveDepth * (1.0 - smoothstep(0.2, 0.55, max(threadsPerPixel.x, threadsPerPixel.y)));
  float hollow = vHollow * (faceShare * 2.0 - 1.0);
  float cavity = clamp(1.0 - hollow * 0.5, 0.45, 1.12);
  #ifdef IS_HEM
    diffuseColor.rgb = hemColor * (0.82 + 0.18 * sin(vHemTurn));
    patternMask = vec3(0.0);
    cavity = 1.0;
  #else
    vec3 printed = mix(diffuseColor.rgb, firstInk, patternMask.r);
    printed = mix(printed, secondInk, patternMask.g);
    vec3 reverse = mix(backColor, mix(printed, backColor, 0.55), max(patternMask.r, patternMask.g));
    diffuseColor.rgb = mix(reverse, printed, faceShare);
    diffuseColor.rgb *= mix(1.0, 0.72 + 0.4 * weaveSample.b, min(visibleWeave * 2.0, 1.0));
  #endif
  float facing = abs(dot(normalize(vNormal), normalize(vViewPosition)));
  float grazing = pow(1.0 - facing, 1.6) * grazingStrength;
  #ifndef IS_HEM
    diffuseColor.rgb = mix(diffuseColor.rgb, grazingColor * (0.35 + dot(diffuseColor.rgb, vec3(0.333)) * 1.1), grazing);
  #endif
  diffuseColor.rgb *= cavity;
`

const FABRIC_ROUGHNESS_GLSL = /* glsl */ `
  roughnessFactor = clamp(roughnessFactor + (1.0 - faceShare) * 0.14 + patternMask.b * 0.1, 0.05, 1.0);
`

const FABRIC_NORMAL_GLSL = /* glsl */ `
  #ifndef IS_HEM
    vec2 threadSlope = weaveSample.rg * 2.0 - 1.0;
    normal = normalize(normal - (tbn[0] * threadSlope.x + tbn[1] * threadSlope.y) * visibleWeave);
  #endif
`

const FABRIC_FIBRE_GLSL = /* glsl */ `
  #ifdef USE_ANISOTROPY
    vec3 warpFibre = material.anisotropyT;
    vec3 weftFibre = material.anisotropyB;
    float turn = smoothstep(0.2, 0.8, patternMask.b) * 1.5708;
    material.anisotropyT = warpFibre * cos(turn) + weftFibre * sin(turn);
    material.anisotropyB = weftFibre * cos(turn) - warpFibre * sin(turn);
  #endif
`

const FABRIC_GLOW_GLSL = /* glsl */ `
  vec3 keyInView = normalize((viewMatrix * vec4(keyDirection, 0.0)).xyz);
  float throughLight = max(dot(-normal, keyInView), 0.0);
  reflectedLight.directDiffuse += diffuseColor.rgb * keyColor * throughLight * glow;
  reflectedLight.indirectDiffuse *= cavity;
  reflectedLight.indirectSpecular *= mix(1.0, cavity, 0.8);
`

const HEM_RADIUS = 0.0105

export interface FabricUniforms {
  previousPattern: { value: Texture }
  nextPattern: { value: Texture }
  patternBlend: { value: number }
  backColor: { value: Color }
  firstInk: { value: Color }
  secondInk: { value: Color }
  hemColor: { value: Color }
  weaveScale: { value: number }
  weaveDepth: { value: number }
  glow: { value: number }
  grazingColor: { value: Color }
  grazingStrength: { value: number }
}

export interface FabricMaterials {
  sheet: MeshPhysicalMaterial
  hem: MeshPhysicalMaterial
  sheetDepth: MeshDepthMaterial
  hemDepth: MeshDepthMaterial
  uniforms: FabricUniforms
}

interface FabricMaterialOptions {
  clothPoints: Texture
  weave: Texture
  pattern: Texture
  fabric: FabricName
  keyPosition: Vector3
}

function bendVertices(shader: WebGLProgramParametersWithUniforms, isHem: boolean, isDepthOnly: boolean) {
  const placeVertex = SHEET_VERTEX_GLSL + (isHem ? HEM_VERTEX_GLSL : '')
  const definitions = `#define HEM_RADIUS ${HEM_RADIUS}\n${SURFACE_GLSL}`
  if (isDepthOnly) {
    const attributeLine = isHem ? 'attribute vec4 tangent;\n' : ''
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${attributeLine}${definitions}`)
      .replace('#include <begin_vertex>', `${placeVertex}\nvec3 transformed = clothSurface;`)
    return
  }
  const objectNormal = isHem ? 'hemNormal' : 'clothNormal'
  const objectTangent = isHem ? 'cross(hemOutward, clothNormal)' : 'normalize(clothAcross)'
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>\n${definitions}\nuniform vec3 keyDirection;\nvarying vec2 vClothUv;\nvarying float vHollow;\nvarying float vHemTurn;`,
    )
    .replace(
      '#include <beginnormal_vertex>',
      `${placeVertex}
  vec3 objectNormal = ${objectNormal};
  #ifdef USE_TANGENT
    vec3 objectTangent = ${objectTangent};
  #endif
  vClothUv = position.xy / ${CLOTH_POINTS - 1}.0;
  vHollow = clamp(dot(clothBend, clothNormal) / length(clothAcross) * 2.4, -1.0, 1.0);
  vHemTurn = position.z + (position.x + position.y) * 9.0;`,
    )
    .replace('#include <begin_vertex>', 'vec3 transformed = clothSurface;')
    .replace(
      '#include <shadowmap_vertex>',
      ShaderChunk.shadowmap_vertex.replace(
        'vec4 shadowWorldPosition;',
        'shadowWorldNormal *= sign(dot(shadowWorldNormal, keyDirection));\n\tvec4 shadowWorldPosition;',
      ),
    )
}

function dyeFragments(shader: WebGLProgramParametersWithUniforms) {
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\n${FABRIC_FRAGMENT_PARS_GLSL}`)
    .replace('#include <map_fragment>', FABRIC_COLOR_GLSL)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${FABRIC_ROUGHNESS_GLSL}`)
    .replace('#include <normal_fragment_maps>', FABRIC_NORMAL_GLSL)
    .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n${FABRIC_FIBRE_GLSL}`)
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${FABRIC_GLOW_GLSL}`)
}

export function createFabricMaterials(options: FabricMaterialOptions): FabricMaterials {
  const look = FABRIC_LOOKS[options.fabric]
  const uniforms: FabricUniforms = {
    previousPattern: { value: options.pattern },
    nextPattern: { value: options.pattern },
    patternBlend: { value: 1 },
    backColor: { value: new Color(look.back) },
    firstInk: { value: new Color(look.firstInk) },
    secondInk: { value: new Color(look.secondInk) },
    hemColor: { value: new Color(look.hem) },
    weaveScale: { value: look.weaveScale },
    weaveDepth: { value: look.weaveDepth },
    glow: { value: look.glow },
    grazingColor: { value: new Color(look.grazing) },
    grazingStrength: { value: look.grazingStrength },
  }
  const fixedUniforms = {
    clothPoints: { value: options.clothPoints },
    weave: { value: options.weave },
    keyDirection: { value: options.keyPosition.clone().normalize() },
    keyColor: { value: new Color('#fff0dc') },
  }

  const createSurface = (isHem: boolean) => {
    const material = new MeshPhysicalMaterial({
      color: look.face,
      roughness: look.roughness,
      metalness: 0,
      sheen: 1,
      sheenColor: new Color(look.sheen).multiplyScalar(look.sheenStrength),
      sheenRoughness: look.sheenRoughness,
      anisotropy: Math.max(look.anisotropy, 0.001),
      specularIntensity: look.specular,
      ior: look.refraction,
      side: DoubleSide,
    })
    if (isHem) material.defines = { ...material.defines, IS_HEM: '' }
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, uniforms, fixedUniforms)
      bendVertices(shader, isHem, false)
      dyeFragments(shader)
    }
    material.customProgramCacheKey = () => `silk-drape-${isHem ? 'hem' : 'sheet'}`
    return material
  }

  const createDepth = (isHem: boolean) => {
    const material = new MeshDepthMaterial({ side: DoubleSide })
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, fixedUniforms)
      bendVertices(shader, isHem, true)
    }
    material.customProgramCacheKey = () => `silk-drape-depth-${isHem ? 'hem' : 'sheet'}`
    return material
  }

  return {
    sheet: createSurface(false),
    hem: createSurface(true),
    sheetDepth: createDepth(false),
    hemDepth: createDepth(true),
    uniforms,
  }
}

const targetColor = new Color()

function approachNumber(current: number, target: number, share: number) {
  return current + (target - current) * share
}

export function approachFabricLook({ sheet, hem, uniforms }: FabricMaterials, look: FabricLook, share: number) {
  for (const material of [sheet, hem]) {
    material.color.lerp(targetColor.set(look.face), share)
    material.sheenColor.lerp(targetColor.set(look.sheen).multiplyScalar(look.sheenStrength), share)
    material.sheenRoughness = approachNumber(material.sheenRoughness, look.sheenRoughness, share)
    material.roughness = approachNumber(material.roughness, look.roughness, share)
    material.anisotropy = Math.max(approachNumber(material.anisotropy, look.anisotropy, share), 0.001)
    material.ior = approachNumber(material.ior, look.refraction, share)
    material.specularIntensity = approachNumber(material.specularIntensity, look.specular, share)
  }
  uniforms.patternBlend.value = approachNumber(uniforms.patternBlend.value, 1, share)
  uniforms.backColor.value.lerp(targetColor.set(look.back), share)
  uniforms.firstInk.value.lerp(targetColor.set(look.firstInk), share)
  uniforms.secondInk.value.lerp(targetColor.set(look.secondInk), share)
  uniforms.hemColor.value.lerp(targetColor.set(look.hem), share)
  uniforms.weaveScale.value = look.weaveScale
  uniforms.weaveDepth.value = approachNumber(uniforms.weaveDepth.value, look.weaveDepth, share)
  uniforms.grazingColor.value.lerp(targetColor.set(look.grazing), share)
  uniforms.grazingStrength.value = approachNumber(uniforms.grazingStrength.value, look.grazingStrength, share)
  uniforms.glow.value = approachNumber(uniforms.glow.value, look.glow, share)
}

export function switchPattern({ uniforms }: FabricMaterials, pattern: Texture) {
  if (uniforms.nextPattern.value === pattern) return
  uniforms.previousPattern.value = uniforms.nextPattern.value
  uniforms.nextPattern.value = pattern
  uniforms.patternBlend.value = 0
}
