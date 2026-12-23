import { Color, MeshPhysicalMaterial } from 'three'

interface StoneRecipe {
  ground: string
  cloud: string
  vein: string
  fineVein: string
  scale: number
  veinWidth: number
  roughness: number
  polish: number
  strata: number
}

const STONE_PARS_GLSL = /* glsl */ `
varying vec3 vStonePoint;
uniform vec3 cloudColor;
uniform vec3 veinColor;
uniform vec3 fineVeinColor;
uniform float stoneScale;
uniform float veinWidth;
uniform float strata;

float stoneHash(vec3 cell) {
  cell = fract(cell * 0.3183099 + vec3(0.71, 0.113, 0.419));
  cell *= 17.0;
  return fract(cell.x * cell.y * cell.z * (cell.x + cell.y + cell.z));
}

float stoneNoise(vec3 point) {
  vec3 cell = floor(point);
  vec3 share = fract(point);
  share = share * share * share * (share * (share * 6.0 - 15.0) + 10.0);
  return mix(
    mix(
      mix(stoneHash(cell), stoneHash(cell + vec3(1, 0, 0)), share.x),
      mix(stoneHash(cell + vec3(0, 1, 0)), stoneHash(cell + vec3(1, 1, 0)), share.x),
      share.y
    ),
    mix(
      mix(stoneHash(cell + vec3(0, 0, 1)), stoneHash(cell + vec3(1, 0, 1)), share.x),
      mix(stoneHash(cell + vec3(0, 1, 1)), stoneHash(cell + vec3(1, 1, 1)), share.x),
      share.y
    ),
    share.z
  );
}

float stoneLayers(vec3 point) {
  float total = 0.0;
  float strength = 0.5;
  for (int layer = 0; layer < 5; layer++) {
    total += stoneNoise(point) * strength;
    point = point * 2.03 + vec3(11.3, 4.7, 7.9);
    strength *= 0.5;
  }
  return total;
}

float stoneVein(vec3 point, float width) {
  float field = stoneLayers(point);
  float swell = stoneNoise(point * 0.8 + 57.0);
  float spread = width * (0.15 + 1.7 * swell * swell) + fwidth(field) * 0.6;
  return exp(-abs(field - 0.48) / spread) * smoothstep(0.1, 0.5, stoneNoise(point * 0.55 + 91.0));
}
`

const STONE_COLOR_GLSL = /* glsl */ `
  vec3 stonePoint = vStonePoint * stoneScale;
  vec3 drift = vec3(stoneLayers(stonePoint * 0.7), stoneLayers(stonePoint * 0.7 + 21.0), stoneLayers(stonePoint * 0.7 + 43.0));
  vec3 slanted = vec3(
    stonePoint.x * 0.8 + stonePoint.y * 0.6,
    (stonePoint.y * 0.8 - stonePoint.x * 0.6) * 0.38,
    stonePoint.z
  ) + drift * 1.5;
  float clouds = stoneLayers(slanted * 0.8 + 9.0);
  float broadVein = stoneVein(slanted * 0.62 + 5.0, veinWidth);
  float thinVein = stoneVein(slanted * 1.55 + 17.0, veinWidth * 0.35);
  float bedding = stoneLayers(vec3(stonePoint.x * 0.35, stonePoint.y * 3.4 + drift.x * 1.2, stonePoint.z * 0.35));
  float grain = stoneNoise(vStonePoint * 190.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, cloudColor, mix(smoothstep(0.3, 0.7, clouds), smoothstep(0.25, 0.75, bedding), strata));
  diffuseColor.rgb = mix(diffuseColor.rgb, fineVeinColor, thinVein * 0.5 * (1.0 - strata * 0.75));
  diffuseColor.rgb = mix(diffuseColor.rgb, veinColor, broadVein * 0.85 * (1.0 - strata * 0.8));
  float pores = smoothstep(0.7, 0.8, stoneNoise(vStonePoint * vec3(60.0, 110.0, 60.0))) * smoothstep(0.5, 0.62, bedding) * strata;
  diffuseColor.rgb *= (0.97 + 0.06 * grain) * (1.0 - 0.28 * pores);
`

function createStone(recipe: StoneRecipe) {
  const material = new MeshPhysicalMaterial({
    color: recipe.ground,
    roughness: recipe.roughness,
    metalness: 0,
    clearcoat: recipe.polish,
    clearcoatRoughness: 0.08,
  })
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, {
      cloudColor: { value: new Color(recipe.cloud) },
      veinColor: { value: new Color(recipe.vein) },
      fineVeinColor: { value: new Color(recipe.fineVein) },
      stoneScale: { value: recipe.scale },
      veinWidth: { value: recipe.veinWidth },
      strata: { value: recipe.strata },
    })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vStonePoint;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvStonePoint = position;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${STONE_PARS_GLSL}`)
      .replace('#include <map_fragment>', STONE_COLOR_GLSL)
  }
  material.customProgramCacheKey = () => 'silk-drape-stone'
  return material
}

export const stones = {
  statuary: createStone({
    ground: '#efe8dd',
    cloud: '#d8cfc4',
    vein: '#857b7d',
    fineVein: '#b8a184',
    scale: 2.6,
    veinWidth: 0.012,
    roughness: 0.32,
    polish: 0.55,
    strata: 0,
  }),
  portoro: createStone({
    ground: '#120d10',
    cloud: '#2b1f22',
    vein: '#d9a860',
    fineVein: '#8f7a66',
    scale: 3.6,
    veinWidth: 0.026,
    roughness: 0.22,
    polish: 1,
    strata: 0,
  }),
  travertine: createStone({
    ground: '#cfc6bd',
    cloud: '#bdb0a6',
    vein: '#f0e4d4',
    fineVein: '#8f857e',
    scale: 2.6,
    veinWidth: 0.02,
    roughness: 0.46,
    polish: 0.3,
    strata: 1,
  }),
  rosso: createStone({
    ground: '#6e1c1d',
    cloud: '#8f2f28',
    vein: '#f0dcd0',
    fineVein: '#3a0d12',
    scale: 3,
    veinWidth: 0.018,
    roughness: 0.24,
    polish: 1,
    strata: 0,
  }),
}
