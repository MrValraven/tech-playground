import { ShaderChunk } from 'three'
import type { IUniform, MeshStandardMaterial, Texture } from 'three'
import { ditherFunction, skyDeclarations, skyFunctions, skyUniforms } from './skyLight'
import { rooftopRegion } from './rooftopMap'

export interface TownPaint {
  vertexDeclarations?: string
  placeVertex?: string
  fragmentDeclarations?: string
  paintSurface?: string
  uniforms?: Record<string, IUniform>
}

export interface TownSettings {
  rooftops: { value: Texture }
  lampShare: { value: number }
}

const shadeFunctions = `
  uniform sampler2D rooftops;
  uniform vec4 rooftopRegion;
  uniform float townLampShare;
  varying vec3 townSpot;

  float townHash(vec2 cell) {
    vec2 mixed = fract(cell * vec2(123.34, 456.21));
    mixed += dot(mixed, mixed + 45.32);
    return fract(mixed.x * mixed.y);
  }
  float townNoise(vec2 place) {
    vec2 cell = floor(place);
    vec2 share = fract(place);
    share = share * share * (3.0 - 2.0 * share);
    return mix(mix(townHash(cell), townHash(cell + vec2(1.0, 0.0)), share.x), mix(townHash(cell + vec2(0.0, 1.0)), townHash(cell + vec2(1.0, 1.0)), share.x), share.y);
  }

  float townSunlight(vec3 spot, vec3 facing) {
    vec3 start = spot + facing * 1.1 + vec3(0.0, 0.05, 0.0);
    float reach = 0.9;
    float light = 1.0;
    for (int stride = 0; stride < 13; stride++) {
      vec3 probe = start + sunDirection * reach;
      vec2 place = (probe.xz - rooftopRegion.xy) / rooftopRegion.zw;
      if (abs(place.x - 0.5) > 0.5 || abs(place.y - 0.5) > 0.5) break;
      vec2 tops = textureLod(rooftops, place, 0.0).rg;
      float cover = (reach > 15.0 ? tops.g : tops.r) - probe.y;
      light = min(light, 1.0 - smoothstep(-0.12, 0.3 + reach * 0.075, cover));
      reach *= 1.34;
    }
    return light;
  }

  float townOpenness(vec3 spot, vec3 facing) {
    vec2 place = (spot.xz + facing.xz * 2.4 - rooftopRegion.xy) / rooftopRegion.zw;
    float inside = step(abs(place.x - 0.5), 0.5) * step(abs(place.y - 0.5), 0.5);
    float buried = textureLod(rooftops, place, 0.0).g - spot.y;
    return 1.0 - 0.52 * smoothstep(-1.0, 9.0, buried) * inside;
  }

  vec3 streetLampLight(vec3 spot, vec3 facing) {
    vec2 place = (spot.xz + facing.xz * 1.6 - rooftopRegion.xy) / rooftopRegion.zw;
    float inside = step(abs(place.x - 0.5), 0.5) * step(abs(place.y - 0.5), 0.5);
    float street = min(textureLod(rooftops, place, 0.0).r, spot.y);
    float height = spot.y - street;
    float beat = 0.5 + 0.5 * cos(spot.x * 0.42 + floor(spot.z / 9.0) * 2.1);
    float pool = exp(-height * 0.42) * (0.16 + 0.84 * beat * beat * beat);
    return vec3(1.0, 0.56, 0.24) * pool * 1.5 * inside;
  }`

const directLightCall = 'RE_Direct( directLight'
const lampLoops = ['( NUM_POINT_LIGHTS > 0 )', '( NUM_SPOT_LIGHTS > 0 )']

function sunOnlyLights() {
  const withoutLamps = lampLoops.reduce((chunk, loop) => chunk.replaceAll(loop, '( 0 > 0 )'), ShaderChunk.lights_fragment_begin)
  return withoutLamps.replaceAll(directLightCall, `directLight.color *= townSun;\n${directLightCall}`)
}

export function settleInTown(material: MeshStandardMaterial, settings: TownSettings, paint: TownPaint = {}) {
  const { vertexDeclarations = '', placeVertex = '', fragmentDeclarations = '', paintSurface = '' } = paint
  const isPainted = paintSurface !== ''
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, skyUniforms, paint.uniforms, {
      rooftops: settings.rooftops,
      rooftopRegion: { value: rooftopRegion },
      townLampShare: settings.lampShare,
    })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 townSpot;\n${vertexDeclarations}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${placeVertex}`)
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 townPlace = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          townPlace = instanceMatrix * townPlace;
        #endif
        townSpot = (modelMatrix * townPlace).xyz;`
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\n${skyDeclarations}\n${skyFunctions}\n${ditherFunction}\n${shadeFunctions}\n${fragmentDeclarations}`
      )
      .replace('#include <color_fragment>', `#include <color_fragment>\n${paintSurface}`)
      .replace('#include <roughnessmap_fragment>', isPainted ? 'float roughnessFactor = paintedRoughness;' : '#include <roughnessmap_fragment>')
      .replace('#include <emissivemap_fragment>', isPainted ? 'totalEmissiveRadiance += paintedGlow;' : '#include <emissivemap_fragment>')
      .replace(
        '#include <lights_fragment_begin>',
        `vec3 townFacing = inverseTransformDirection(nonPerturbedNormal, viewMatrix);
        float townSun = townSunlight(townSpot, townFacing);
        ${sunOnlyLights()}`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        float openness = townOpenness(townSpot, townFacing);
        reflectedLight.indirectDiffuse *= openness;
        reflectedLight.indirectSpecular *= openness;
        float eveningDepth = 1.0 - 0.8 * nightShare * smoothstep(160.0, 620.0, length(townSpot - cameraPosition));
        reflectedLight.directDiffuse *= eveningDepth;
        reflectedLight.indirectDiffuse *= eveningDepth;
        if (townLampShare > 0.0) reflectedLight.directDiffuse += streetLampLight(townSpot, townFacing) * townLampShare * BRDF_Lambert(material.diffuseColor);`
      )
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = ditheredLight(hazeOver(gl_FragColor.rgb, townSpot));')
  }
  const ownKey = `red shawl town ${placeVertex.length} ${paintSurface.length}`
  material.customProgramCacheKey = () => ownKey
  return material
}
