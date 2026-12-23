import {
  Color,
  DoubleSide,
  MeshDepthMaterial,
  MeshStandardMaterial,
  RGBADepthPacking,
  ShaderChunk,
} from 'three'
import type { DataTexture, WebGLProgramParametersWithUniforms } from 'three'
import { breezeUniforms } from '../figure/breeze'
import { poseUniforms } from '../figure/pose'
import { HAIR_LIGHT_GLSL } from './hairLightGlsl'
import { hairUniforms } from './hairMotion'
import { STRAND_BEGIN_GLSL, STRAND_PLACEMENT_GLSL, STRAND_PROJECT_GLSL, STRAND_VERTEX_PARS_GLSL } from './strandGlsl'

export interface HairTones {
  root: string
  length: string
  warm: string
}

export interface StrandTextures {
  places: DataTexture
  shades: DataTexture
  pointsPerStrand: number
  strandCount: number
  rootSpan: number
}

function placeStrands(shader: WebGLProgramParametersWithUniforms, textures: StrandTextures) {
  Object.assign(shader.uniforms, poseUniforms, breezeUniforms, hairUniforms, {
    strandPlaces: { value: textures.places },
    strandShades: { value: textures.shades },
    pointsPerStrand: { value: textures.pointsPerStrand },
    strandCount: { value: textures.strandCount },
    strandRootSpan: { value: textures.rootSpan },
  })
}

const FRAGMENT_PARS_GLSL = /* glsl */ `
varying vec3 vStrandAlong;
varying vec3 vStrandBent;
varying vec3 vStrandLook;
varying vec4 vStrandDetail;
uniform float strandRootSpan;
uniform vec3 rootColor;
uniform vec3 warmColor;

float fibreHash(vec2 seed) {
  return fract(sin(dot(seed, vec2(127.1, 311.7))) * 43758.5453);
}
`

const FRAGMENT_COLOR_GLSL = /* glsl */ `
  float strandShare = vStrandDetail.x;
  float strandAcross = vStrandDetail.y;
  float strandCoverage = vStrandDetail.z;
  float strandSeed = vStrandLook.z;
  float fibre = floor((strandAcross * 0.5 + 0.5) * 4.0);
  float fibreTone = fibreHash(vec2(strandSeed, fibre));
  float fibreClarity = smoothstep(1.2, 4.0, 1.0 / max(fwidth(strandAcross), 0.0001));
  diffuseColor.rgb = mix(rootColor, diffuse, smoothstep(0.0, 0.25, strandShare));
  diffuseColor.rgb = mix(diffuseColor.rgb, warmColor, vStrandLook.x * (0.35 + 0.65 * smoothstep(0.2, 1.0, strandShare)));
  diffuseColor.rgb *= mix(1.0, 0.7 + 0.6 * fibreTone, fibreClarity);
#ifdef BLENDS_STRANDS
  diffuseColor.a = strandCoverage * smoothstep(0.0, strandRootSpan, strandShare) * smoothstep(1.0, 0.8, strandShare);
#endif
`

const FRAGMENT_NORMAL_GLSL = /* glsl */ `
  hairBent = vStrandBent;
  hairOpenness = vStrandDetail.w;
  hairSoftness = 1.0 - smoothstep(0.35, 1.0, strandCoverage);
  normal = normalize(vStrandBent + vec3(0.0, 0.0, 0.001));
  float endOn = smoothstep(0.55, 0.97, abs(dot(normalize(vStrandAlong), normalize(vViewPosition))));
  hairSoftness = max(hairSoftness, endOn);
  hairOpenness *= 1.0 - 0.78 * endOn;
  float tilt = (1.0 - endOn) * (fibreHash(vec2(strandSeed, 7.0)) - 0.5) * 0.09 + (1.0 - endOn) * (fibreTone - 0.5) * 0.1 * fibreClarity;
  hairAlong = normalize(normalize(vStrandAlong) + normal * tilt);
`

export function createStrandMaterials(textures: StrandTextures, tones: HairTones, isBlended: boolean) {
  const toneUniforms = { rootColor: { value: new Color(tones.root) }, warmColor: { value: new Color(tones.warm) } }
  const surface = new MeshStandardMaterial({
    color: tones.length,
    roughness: 0.5,
    side: DoubleSide,
    transparent: isBlended,
    depthWrite: !isBlended,
  })
  if (isBlended) surface.defines = { ...surface.defines, BLENDS_STRANDS: '' }
  surface.onBeforeCompile = shader => {
    placeStrands(shader, textures)
    Object.assign(shader.uniforms, toneUniforms)
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\n${STRAND_VERTEX_PARS_GLSL}\nvarying vec3 vStrandAlong;\nvarying vec3 vStrandBent;\nvarying vec3 vStrandLook;\nvarying vec4 vStrandDetail;`,
      )
      .replace('#include <beginnormal_vertex>', `${STRAND_PLACEMENT_GLSL}\nvec3 objectNormal = turnedBy(strandTurn, strandOutward);`)
      .replace('#include <begin_vertex>', STRAND_BEGIN_GLSL)
      .replace(
        '#include <project_vertex>',
        `${STRAND_PROJECT_GLSL}
  vStrandAlong = strandAlongView;
  vStrandBent = mat3(modelViewMatrix) * turnedBy(strandTurn, strandBent);
  vStrandLook = vec3(strandLook.xz, strandLook.w * 311.0);
  vStrandDetail = vec4(strandShare, position.y, strandCoverage, strandShade.w);`,
      )
      .replace('#include <shadowmap_vertex>', ShaderChunk.shadowmap_vertex.replaceAll('.shadowNormalBias', '.shadowNormalBias * 2.5'))
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAGMENT_PARS_GLSL}`)
      .replace('#include <map_fragment>', FRAGMENT_COLOR_GLSL)
      .replace('#include <normal_fragment_maps>', FRAGMENT_NORMAL_GLSL)
      .replace('#include <lights_fragment_maps>', '')
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${HAIR_LIGHT_GLSL}`)
  }
  surface.customProgramCacheKey = () => `portrait-hair-${isBlended}`

  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide })
  depth.defines = { CASTS_STRAND_SHADOW: '' }
  depth.onBeforeCompile = shader => {
    placeStrands(shader, textures)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${STRAND_VERTEX_PARS_GLSL}`)
      .replace('#include <begin_vertex>', `${STRAND_PLACEMENT_GLSL}\n${STRAND_BEGIN_GLSL}`)
      .replace('#include <project_vertex>', STRAND_PROJECT_GLSL)
  }
  depth.customProgramCacheKey = () => 'portrait-hair-depth'
  return { surface, depth }
}
