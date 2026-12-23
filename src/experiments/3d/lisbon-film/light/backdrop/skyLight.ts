import { Color, MathUtils, Vector3 } from 'three'
import { ambience } from '../../../alfama-tram/ambience'

const AFTERGLOW_DIRECTION = new Vector3(-0.92, 0.02, 0.4).normalize()
const MOON_RISEN = 0.8

const { sky } = ambience

export const skyUniforms = {
  zenith: { value: sky.zenith },
  horizon: { value: sky.horizon },
  sunColor: { value: sky.sun },
  sunDirection: { value: sky.sunDirection },
  sunStrength: { value: 0 },
  skyFill: { value: sky.skyFill },
  nightShare: { value: 0 },
  glowDirection: { value: new Vector3(1, 0, 0) },
  glowColor: { value: new Color() },
  roseColor: { value: new Color() },
  twilight: { value: 0 },
  moonShare: { value: 0 },
}

const APRICOT = new Color('#ffa04e')
const ROSE = new Color('#d8878c')
const PLUM = new Color('#7a6aa6')

export function readSkyLight() {
  const isMoonUp = sky.nightShare > MOON_RISEN
  const afterglow = MathUtils.clamp((sky.horizon.r / Math.max(sky.horizon.b, 0.001) - 0.42) * 0.72, 0, 1)
  skyUniforms.sunStrength.value = sky.sunStrength
  skyUniforms.nightShare.value = sky.nightShare
  skyUniforms.moonShare.value = isMoonUp ? MathUtils.smoothstep(sky.nightShare, MOON_RISEN, 0.97) : 0
  skyUniforms.glowDirection.value.copy(isMoonUp ? AFTERGLOW_DIRECTION : sky.sunDirection)
  skyUniforms.twilight.value = isMoonUp ? afterglow : 1 - MathUtils.smoothstep(sky.sunDirection.y, 0.05, 0.42)
  skyUniforms.glowColor.value.copy(APRICOT).lerp(sky.horizon, 0.35)
  skyUniforms.roseColor.value.copy(ROSE).lerp(PLUM, sky.nightShare * 0.8)
}

export const skyDeclarations = `
  uniform vec3 zenith;
  uniform vec3 horizon;
  uniform vec3 sunColor;
  uniform vec3 sunDirection;
  uniform float sunStrength;
  uniform vec3 skyFill;`

export const skyFunctions = `
  uniform float nightShare;
  uniform vec3 glowDirection;
  uniform vec3 glowColor;
  uniform vec3 roseColor;
  uniform float twilight;
  uniform float moonShare;

  vec3 skyTowards(vec3 heading) {
    float rise = max(heading.y, 0.0);
    vec2 level = normalize(heading.xz + vec2(0.00001, 0.0));
    float sunward = dot(level, normalize(glowDirection.xz)) * 0.5 + 0.5;
    float brightness = 1.0 - nightShare * 0.86;
    float glowHeart = pow(sunward, 5.0);
    float duskShare = smoothstep(0.05, 0.78, nightShare);
    vec3 lower = mix(horizon, horizon * vec3(0.8, 0.95, 1.14), (1.0 - twilight) * (1.0 - nightShare) * smoothstep(0.5, 0.95, horizon.b / max(horizon.r, 0.01)));
    vec3 blueHour = mix(zenith * vec3(1.25, 1.95, 1.9) + vec3(0.0, 0.014, 0.024), horizon, 0.1);
    lower = mix(lower, blueHour, duskShare * (1.0 - glowHeart * twilight * 0.8));
    lower = mix(lower, glowColor * brightness, twilight * nightShare * (0.05 + 0.42 * sunward * sunward + 0.45 * glowHeart));
    vec3 upper = mix(zenith, zenith * vec3(0.62, 1.32, 1.2), smoothstep(0.1, 0.9, nightShare) * max(twilight, 0.25));
    vec3 color = mix(lower, upper, 1.0 - exp(-rise * 3.3));
    color *= mix(1.32, 1.0, max(nightShare, twilight * 0.7));
    float lowBand = exp(-rise * 7.5);
    float middleBand = exp(-pow((rise - 0.15) * 6.5, 2.0));
    vec3 away = mix(zenith * mix(vec3(1.15), vec3(0.95, 1.5, 1.35), duskShare), roseColor * brightness, 0.42 * (1.0 - duskShare * 0.85));
    color = mix(color, away, twilight * (1.0 - sunward) * lowBand * 0.8);
    float roseShare = (0.12 + 0.2 * sunward) * mix(1.0, 0.35 * sunward, duskShare);
    color = mix(color, roseColor * brightness * 1.05, twilight * middleBand * roseShare);
    color += vec3(0.02, 0.105, 0.03) * brightness * twilight * nightShare * exp(-pow((rise - 0.13) * 5.0, 2.0)) * (0.35 + 0.9 * sunward);
    color += glowColor * brightness * twilight * exp(-rise * 9.0) * (0.08 * (1.0 - duskShare) + 0.66 * glowHeart);
    float cityGlow = exp(-rise * 11.0) * smoothstep(0.8, 1.0, nightShare);
    color += vec3(0.115, 0.058, 0.026) * cityGlow * (0.16 + 0.84 * smoothstep(0.4, -0.7, level.y));
    float towardSun = max(dot(heading, sunDirection), 0.0);
    float daySun = min(1.0, sunStrength / 3.0) * (1.0 - moonShare);
    color += sunColor * daySun * (pow(towardSun, 6.0) * 0.1 + pow(towardSun, 40.0) * 0.22);
    return color;
  }

  vec3 hazeOver(vec3 color, vec3 spot) {
    vec3 sight = spot - cameraPosition;
    float range = length(sight);
    float thickness = pow(max(range - 95.0, 0.0) / 690.0, 1.2) * exp(-max(spot.y + 8.0, 0.0) / 190.0);
    vec2 fromSet = max(vec2(abs(spot.x) - 44.0, max(spot.z - 40.0, -40.0 - spot.z)), 0.0);
    thickness *= smoothstep(0.0, 150.0, length(fromSet));
    if (thickness < 0.002) return color;
    vec3 heading = normalize(vec3(sight.x, max(sight.y, 0.0) + range * (0.035 + 0.1 * nightShare), sight.z));
    return mix(color, skyTowards(heading), 1.0 - exp(-thickness));
  }`

export const ditherFunction = `
  float grainAt(vec2 pixel) {
    return fract(52.9829189 * fract(dot(pixel, vec2(0.06711056, 0.00583715))));
  }
  vec3 ditheredLight(vec3 color) {
    float grain = grainAt(gl_FragCoord.xy) + grainAt(gl_FragCoord.yx + 41.3) - 1.0;
    return color + grain * 0.0075 * pow(max(color, vec3(0.0004)), vec3(0.545));
  }`
