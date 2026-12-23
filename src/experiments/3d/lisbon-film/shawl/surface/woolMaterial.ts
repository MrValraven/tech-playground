import { Color, DoubleSide, MeshPhysicalMaterial } from 'three'
import { ambience } from '../../../alfama-tram/ambience'
import { catchLanternLight } from '../../../alfama-tram/lanternLight'
import type { EmbroideryTextures } from '../embroidery/embroideryTextures'
import { GLOW_DECLARATIONS, SUN_GLOW, SUNWARD_DECLARATIONS, SUNWARD_SHADOW } from './glowGlsl'

const WEAVE_DECLARATIONS = `
uniform sampler2D relief;
vec2 sewn;
const float CLOTH_METRES = 0.675;
const float YARN = 0.0011;
float yarnHeight(vec2 yarns) {
  float warp = sin(yarns.x * 6.28318);
  float weft = sin(yarns.y * 6.28318);
  float twill = sin((yarns.x + yarns.y) * 1.570796);
  return mix(warp * warp, weft * weft, smoothstep(-0.25, 0.25, twill));
}
vec2 yarnSlope(vec2 yarns) {
  float height = yarnHeight(yarns);
  return vec2(yarnHeight(yarns + vec2(0.04, 0.0)) - height, yarnHeight(yarns + vec2(0.0, 0.04)) - height) / 0.04;
}`

const WEAVE_COLOR = `
#include <map_fragment>
sewn = texture2D(relief, vMapUv).rg;
vec2 yarns = vMapUv * CLOTH_METRES / YARN;
float yarnFade = 1.0 - smoothstep(0.15, 0.36, max(fwidth(yarns.x), fwidth(yarns.y)));
float woolShare = 1.0 - smoothstep(0.2, 0.7, sewn.g);
diffuseColor.rgb *= 1.0 + (yarnHeight(yarns) - 0.5) * 0.42 * yarnFade * woolShare;
diffuseColor.rgb *= mix(1.0, 0.78 + 0.34 * sewn.r, sewn.g);
glowShare = mix(1.0, 0.3, sewn.g);`

const WEAVE_ROUGHNESS = `
#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, 0.46, sewn.g);`

const WEAVE_NORMAL = `
#include <normal_fragment_maps>
vec2 texel = max(vec2(1.0 / 2048.0), fwidth(vMapUv) * 0.7);
vec2 slope = vec2(
  texture2D(relief, vMapUv + vec2(texel.x, 0.0)).r - texture2D(relief, vMapUv - vec2(texel.x, 0.0)).r,
  texture2D(relief, vMapUv + vec2(0.0, texel.y)).r - texture2D(relief, vMapUv - vec2(0.0, texel.y)).r
) * 0.00085 / (texel * 2.0 * CLOTH_METRES);
slope += yarnSlope(yarns) * 0.00013 / YARN * yarnFade * woolShare;
vec3 spotAcross = dFdx(-vViewPosition);
vec3 spotDown = dFdy(-vViewPosition);
vec2 placeAcross = dFdx(vMapUv) * CLOTH_METRES;
vec2 placeDown = dFdy(vMapUv) * CLOTH_METRES;
float turnedArea = placeAcross.x * placeDown.y - placeAcross.y * placeDown.x;
if (abs(turnedArea) > 1e-14) {
  vec3 firstAxis = (spotAcross * placeDown.y - spotDown * placeAcross.y) / turnedArea;
  vec3 secondAxis = (spotDown * placeAcross.x - spotAcross * placeDown.x) / turnedArea;
  normal = normalize(normal - clamp(slope.x, -1.6, 1.6) * firstAxis / max(dot(firstAxis, firstAxis), 0.2) - clamp(slope.y, -1.6, 1.6) * secondAxis / max(dot(secondAxis, secondAxis), 0.2));
}`

export function createWoolMaterial({ color, relief }: EmbroideryTextures, glowStrength: number, hasShading = false) {
  color.repeat.set(2, 2)
  const material = new MeshPhysicalMaterial({
    map: color,
    vertexColors: hasShading,
    side: DoubleSide,
    roughness: 0.9,
    sheen: 0.4,
    sheenRoughness: 0.42,
    sheenColor: new Color('#e0483a'),
    envMapIntensity: 0.9,
  })
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, {
      relief: { value: relief },
      sunward: { value: ambience.sky.sunDirection },
      glowTint: { value: new Color('#ff2410') },
      glowStrength: { value: glowStrength },
    })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>${SUNWARD_DECLARATIONS}`)
      .replace('#include <shadowmap_vertex>', SUNWARD_SHADOW)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${GLOW_DECLARATIONS}${WEAVE_DECLARATIONS}`)
      .replace('#include <map_fragment>', WEAVE_COLOR)
      .replace('#include <roughnessmap_fragment>', WEAVE_ROUGHNESS)
      .replace('#include <normal_fragment_maps>', WEAVE_NORMAL)
      .replace('#include <lights_fragment_end>', SUN_GLOW)
  }
  catchLanternLight(material)
  return material
}
