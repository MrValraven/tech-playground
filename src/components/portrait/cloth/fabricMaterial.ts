import { Color, MeshDepthMaterial, MeshPhysicalMaterial, RGBADepthPacking, SRGBColorSpace, Vector3 } from 'three'
import type { Texture, WebGLProgramParametersWithUniforms } from 'three'
import { breezeUniforms } from '../figure/breeze'
import { declareUniforms } from '../figure/glslText'
import type { UniformSet } from '../figure/glslText'
import { NOISE_GLSL } from '../figure/noiseGlsl'
import { poseUniforms } from '../figure/pose'
import {
  FABRIC_LIGHT_GLSL,
  FABRIC_NORMAL_GLSL,
  FABRIC_ROUGHNESS_GLSL,
  FABRIC_VERTEX_PARS_GLSL,
  METALNESS_GLSL,
  SEWING_GLSL,
  STAGE_FADE_GLSL,
  createFabricColorGlsl,
} from './fabricGlsl'
import type { GarmentPattern } from './fabricGlsl'

export interface FabricRecipe {
  defines: Record<string, string>
  roughness: number
  sheen: number
  sheenRoughness: number
  vertexColors?: boolean
}

export type FabricUniforms = UniformSet & {
  weave: { value: Texture }
  creases: { value: Texture }
  threadColor: { value: Color }
  paintMasking: { value: number }
  stageTone: { value: Vector3 }
}

interface FabricOptions {
  name: string
  recipe: FabricRecipe
  uniforms: FabricUniforms
  wovenPatterns?: readonly GarmentPattern[]
  declarationsGlsl?: string
}

export const FABRIC_RECIPES = {
  top: { defines: { IS_TOP: '', RIB_COUNT: '29.0' }, roughness: 0.88, sheen: 0.6, sheenRoughness: 0.6 },
  trousers: { defines: { IS_TROUSERS: '', WEAVE_REPEAT: '13.0', WEAVE_DEPTH: '0.3', CREASE_REPEAT: '0.5', CREASE_DEPTH: '0.035' }, roughness: 0.8, sheen: 0.5, sheenRoughness: 0.5 },
  belt: { defines: { IS_LEATHER: '' }, roughness: 0.5, sheen: 0.1, sheenRoughness: 0.5 },
  trinket: { defines: { HAS_ANCHOR: '' }, vertexColors: true, roughness: 0.45, sheen: 0, sheenRoughness: 0.5 },
} satisfies Record<string, FabricRecipe>

export function stageToneOf(background: string) {
  const stage = new Color(background).getRGB({ r: 0, g: 0, b: 0 }, SRGBColorSpace)
  return new Vector3(stage.r, stage.g, stage.b)
}

function placeVertices(shader: WebGLProgramParametersWithUniforms) {
  Object.assign(shader.uniforms, poseUniforms, breezeUniforms)
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\n${FABRIC_VERTEX_PARS_GLSL}`)
    .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = posedDirection(position, normal);')
    .replace('#include <begin_vertex>', 'vec3 transformed = dressedPoint(position);\nvPattern = pattern;\nvTraits = traits;\nvRest = position;')
}

export function createFabricSurface({ name, recipe, uniforms, wovenPatterns = [], declarationsGlsl = '' }: FabricOptions) {
  const { defines, ...finish } = recipe
  const surface = new MeshPhysicalMaterial({ ...finish, metalness: 0, specularIntensity: 0.6 })
  surface.defines = { ...surface.defines, ...defines }
  surface.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms)
    placeVertices(shader)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${NOISE_GLSL}\n\n${declareUniforms(uniforms)}${SEWING_GLSL}${declarationsGlsl}`)
      .replace('#include <map_fragment>', createFabricColorGlsl(wovenPatterns))
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${FABRIC_ROUGHNESS_GLSL}`)
      .replace('#include <normal_fragment_maps>', FABRIC_NORMAL_GLSL)
      .replace('#include <metalnessmap_fragment>', METALNESS_GLSL)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${FABRIC_LIGHT_GLSL}`)
      .replace('#include <dithering_fragment>', STAGE_FADE_GLSL)
  }
  surface.customProgramCacheKey = () => `portrait-fabric-${name}`
  return surface
}

export function createFabricDepth(hasAnchor: boolean) {
  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking })
  if (hasAnchor) depth.defines = { ...depth.defines, HAS_ANCHOR: '' }
  depth.onBeforeCompile = placeVertices
  depth.customProgramCacheKey = () => `portrait-fabric-depth-${hasAnchor}`
  return depth
}
