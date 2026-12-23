import { ShaderChunk } from 'three'

const FIRST_LINE = /#if NUM_SUN_LIGHT_SHADOWS > 0\s+float getSunShadow\(/
const FOLLOWING_BLOCK = /#if NUM_POINT_LIGHT_SHADOWS > 0\s+#if defined\( SHADOWMAP_TYPE_PCF \)\s+float getPointShadow\(/

const filmSunShadow = `#if NUM_SUN_LIGHT_SHADOWS > 0 && defined( SHADOWMAP_TYPE_PCF )

  vec2 sunDiscSpot(int tap, int tapCount, float turn) {
    float distanceShare = sqrt((float(tap) + 0.5) / float(tapCount));
    float angle = float(tap) * 2.399963229728653 + turn;
    return vec2(cos(angle), sin(angle)) * distanceShare;
  }

  float readSunMap(sampler2DShadow shadowMap, int mapIndex, vec2 atlasSize, float softness, bool isDetailed, vec3 worldSpot, vec3 worldNormal, float turn) {
    mat4 toMap = sunShadowMatrix[mapIndex];
    vec4 scale = sunShadowCascade[mapIndex];
    vec3 rightward = vec3(toMap[0][0], toMap[1][0], toMap[2][0]) / scale.x;
    vec3 upward = vec3(toMap[0][1], toMap[1][1], toMap[2][1]) / scale.y;
    vec3 inward = vec3(toMap[0][2], toMap[1][2], toMap[2][2]) / scale.z;
    float texelLength = 1.0 / (scale.x * atlasSize.x);
    float facing = max(-dot(worldNormal, inward), 0.12);
    vec2 leaning = clamp(vec2(dot(worldNormal, rightward), dot(worldNormal, upward)) / facing, -3.0, 3.0);
    vec3 spot = (toMap * vec4(worldSpot + worldNormal * texelLength * 1.6, 1.0)).xyz;
    spot.z -= texelLength * 0.8 * scale.z;
    float widest = max(softness * scale.w, texelLength * 1.6);
    float radius = widest;
    float lit = 0.0;
    if (isDetailed) {
      float highCover = 0.0;
      for (int tap = 0; tap < 4; tap++) {
        vec2 offset = sunDiscSpot(tap, 4, turn) * widest;
        highCover += 1.0 - texture(shadowMap, vec3(spot.xy + offset * scale.xy, spot.z + (dot(offset, leaning) - 0.45) * scale.z));
      }
      radius = mix(max(widest * 0.3, texelLength * 1.4), widest, smoothstep(0.0, 2.4, highCover));
      for (int tap = 0; tap < 16; tap++) {
        vec2 offset = sunDiscSpot(tap, 16, turn) * radius;
        lit += texture(shadowMap, vec3(spot.xy + offset * scale.xy, spot.z + dot(offset, leaning) * scale.z));
      }
      return lit / 16.0;
    }
    for (int tap = 0; tap < 5; tap++) {
      vec2 offset = sunDiscSpot(tap, 5, turn) * radius;
      lit += texture(shadowMap, vec3(spot.xy + offset * scale.xy, spot.z + dot(offset, leaning) * scale.z));
    }
    return lit / 5.0;
  }

  float getSunShadow(sampler2DShadow shadowMap, SunLightShadow sunLightShadow, int shadowIndex) {
    vec3 worldSpot = vSunShadowWorldPosition.xyz;
    vec3 worldNormal = vSunShadowWorldNormal / max(length(vSunShadowWorldNormal), 0.0001);
    float turn = interleavedGradientNoise(gl_FragCoord.xy) * PI2;
    vec3 nearSpot = (sunShadowMatrix[0] * vec4(worldSpot, 1.0)).xyz;
    vec2 fromCenter = abs(vec2(nearSpot.x * 4.0 - 1.0, nearSpot.y * 2.0 - 1.0));
    float nearEdge = max(fromCenter.x, fromCenter.y);
    bool isWholeCityNear = sunShadowCascade[1].w <= 0.0;
    float nearShare = isWholeCityNear ? step(nearEdge, 0.995) : 1.0 - smoothstep(0.9, 0.97, nearEdge);
    float lit = 1.0;
    if (nearShare < 1.0 && !isWholeCityNear) {
      vec3 farSpot = (sunShadowMatrix[1] * vec4(worldSpot, 1.0)).xyz;
      vec2 fromFarCenter = abs(vec2(farSpot.x * 4.0 - 3.0, farSpot.y * 2.0 - 1.0));
      if (max(fromFarCenter.x, fromFarCenter.y) < 0.995 && farSpot.z < 1.0) {
        lit = readSunMap(shadowMap, 1, sunLightShadow.shadowMapSize, sunLightShadow.shadowRadius, false, worldSpot, worldNormal, turn);
      }
    }
    if (nearShare > 0.0) {
      lit = mix(lit, readSunMap(shadowMap, 0, sunLightShadow.shadowMapSize, sunLightShadow.shadowRadius, true, worldSpot, worldNormal, turn), nearShare);
    }
    return mix(1.0, lit, sunLightShadow.shadowIntensity);
  }

  #endif

  `

const EVERY_LAMP = /RE_Direct\( directLight,/g
const onlyLitLamps = `
  #if NUM_SUN_LIGHT_SHADOWS > 0
    if ( directLight.visible )
  #endif
  RE_Direct( directLight,`

interface ReplacedChunks {
  shadow: string
  lamps: string
}

let original: ReplacedChunks | null = null

export function installFilmSunShadow() {
  if (original !== null) return
  const { shadowmap_pars_fragment: shadow, lights_fragment_begin: lamps } = ShaderChunk
  const start = shadow.search(FIRST_LINE)
  const end = shadow.search(FOLLOWING_BLOCK)
  if (start < 0 || end < start) {
    throw new Error('The Red Shawl: this version of three.js words its sun shadow shader differently, so the film sun shadow could not be installed.')
  }
  ShaderChunk.shadowmap_pars_fragment = shadow.slice(0, start) + filmSunShadow + shadow.slice(end)
  ShaderChunk.lights_fragment_begin = lamps.replace(EVERY_LAMP, onlyLitLamps)
  original = { shadow, lamps }
}

export function restoreSunShadow() {
  if (original === null) return
  ShaderChunk.shadowmap_pars_fragment = original.shadow
  ShaderChunk.lights_fragment_begin = original.lamps
  original = null
}
