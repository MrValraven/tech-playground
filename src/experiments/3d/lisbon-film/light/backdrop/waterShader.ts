import { createSurfaceFragmentShader } from '../../../alfama-tram/riverside/riverShaders'
import { waveFieldShader } from '../../../alfama-tram/riverside/waves'
import { STEEPEST_WAVE, WAVES_PER_TILE } from './cloudNoise'
import { ditherFunction, skyFunctions } from './skyLight'
import { BEND_LENGTH, BEND_SLOPE, EDGE, STRAIGHT_LENGTH } from './townPlan'

const EDGE_OF_SET = EDGE.toFixed(1)
const FRONT_OF_SET = '40.0'

const beyondSet = `
  float beyondSet(vec2 place) {
    return length(max(vec2(abs(place.x) - ${EDGE_OF_SET}, place.y - ${FRONT_OF_SET}), 0.0));
  }`

export const waterVertexShader = `
  ${waveFieldShader}
  ${beyondSet}
  varying vec3 world;
  void main() {
    world = position;
    world.y += waveField(position.xz).x * (1.0 - smoothstep(60.0, 220.0, beyondSet(position.xz)));
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  }`

const shoreLine = `
  float shoreLine(float x) {
    float curved = max(abs(x) - ${(EDGE + STRAIGHT_LENGTH).toFixed(1)}, 0.0);
    return 30.0 - ${BEND_SLOPE} * (sqrt(curved * curved + ${(BEND_LENGTH * BEND_LENGTH).toFixed(1)}) - ${BEND_LENGTH.toFixed(1)});
  }`

const openWater = (boatCount: number) => `
  uniform vec4 farBoatPlaces[${boatCount}];
  uniform vec4 farBoatPaints[${boatCount}];

  uniform sampler2D noise;
  uniform sampler2D waveSlopes;

  float strayNoise(vec2 place) {
    return texture2D(noise, place * 0.125).r;
  }

  vec2 openSlope(vec2 place, float stretchAcross, float stretchAlong, out float lost) {
    vec2 slope = vec2(0.0);
    lost = 0.0;
    float scale = 1.15;
    float steepness = 0.062;
    mat2 turning = mat2(0.86, 0.51, -0.51, 0.86);
    vec2 spot = place;
    mat2 back = mat2(1.0);
    for (int octave = 0; octave < 6; octave++) {
      float waveLength = 1.9 / scale;
      float keep = 1.0 - smoothstep(0.16, 0.62, max(stretchAcross, stretchAlong * 0.6) / waveLength);
      if (keep > 0.001) {
        float pace = 0.75 / sqrt(scale) * scale;
        vec2 crest = spot * vec2(0.62, 1.0) * scale + vec2(elapsed * 0.18, elapsed) * pace * 0.62 + float(octave) * 7.7;
        vec2 wave = (texture2D(waveSlopes, crest * ${(1 / WAVES_PER_TILE).toFixed(6)}).rg - 0.5) * ${(STEEPEST_WAVE * 2).toFixed(1)};
        slope += (back * (wave * vec2(0.62, 1.0))) * steepness * keep * 2.2;
      }
      lost += (1.0 - keep) * steepness * steepness * 2.4;
      spot = turning * spot;
      back = back * transpose(turning);
      scale *= octave < 3 ? 1.9 : 1.0;
      if (octave == 3) scale = 0.42;
      if (octave == 4) scale = 0.15;
    }
    return slope;
  }

  float sparkleAt(vec2 place, float cellSize, float share) {
    vec2 cell = floor(place / cellSize);
    float seed = scatter(cell + 0.37);
    float beat = sin(elapsed * (2.2 + seed * 3.6) + seed * 91.0) * 0.5 + 0.5;
    vec2 offset = fract(place / cellSize) - 0.5;
    return pow(beat, 6.0) * step(share, fract(seed * 17.3)) * smoothstep(0.5, 0.18, length(offset));
  }

  vec3 openWater(vec3 spot) {
    vec2 place = spot.xz;
    vec3 sight = cameraPosition - spot;
    float range = length(sight);
    vec3 toCamera = sight / range;
    float grainAcross = max(length(vec2(dFdx(place.x), dFdy(place.x))) * abs(toCamera.z), length(vec2(dFdx(place.y), dFdy(place.y))) * abs(toCamera.x));
    float footprint = length(fwidth(place));
    grainAcross = min(grainAcross, footprint);
    float lost;
    vec2 slope = openSlope(place, grainAcross, footprint, lost);
    float gusts = strayNoise(place * vec2(0.011, 0.032) + vec2(elapsed * 0.012, elapsed * 0.02));
    float lanes = strayNoise(place * vec2(0.0036, 0.017) + 11.0 - elapsed * 0.004);
    float wind = mix(0.62, 1.42, smoothstep(0.3, 0.68, gusts * 0.55 + lanes * 0.45));
    slope *= wind;
    float variance = (lost + 0.0012) * wind * wind;
    float roughness = sqrt(variance);

    vec3 normal = normalize(vec3(-slope.x, 1.0, -slope.y));
    float facing = clamp(dot(normal, toCamera), 0.0, 1.0);
    float mirror = 0.02 + 0.98 * pow(1.0 - facing, 5.0 * exp(-2.4 * roughness)) / (1.0 + 18.0 * pow(roughness, 1.5));
    vec3 bounce = reflect(-toCamera, normal);
    bounce.y = abs(bounce.y) + roughness * 0.75 + 0.012;
    bounce = normalize(bounce);
    vec3 reflected = skyTowards(bounce);

    float shoreRise = 0.032 + roughness * 0.35;
    float farLand = smoothstep(shoreRise * 1.5, 0.0, bounce.y) * smoothstep(260.0, 900.0, range) * step(0.0, place.y);
    reflected = mix(reflected, reflected * vec3(0.66, 0.7, 0.76), farLand);
    float offShore = place.y - shoreLine(place.x);
    if (bounce.z < 0.0 && offShore > 0.0) {
      float reach = (offShore + 6.0) / max(-bounce.z, 0.02);
      float height = bounce.y * reach;
      float isTown = smoothstep(26.0, 6.0, height) * smoothstep(260.0, 60.0, offShore) * smoothstep(420.0, 160.0, abs(place.x));
      vec3 fronts = mix(vec3(0.5, 0.4, 0.3), vec3(0.42, 0.24, 0.16), softNoise(vec2((place.x + bounce.x * reach) * 0.16, 3.0))) * daylightOn(0.55);
      fronts += vec3(1.0, 0.56, 0.22) * lampShare * 0.24 * smoothstep(0.35, 0.8, softNoise(vec2((place.x + bounce.x * reach) * 0.42, 8.0)));
      reflected = mix(reflected, fronts, isTown * 0.7);
    }

    vec2 course = normalize(bounce.xz);
    float climb = bounce.y / max(length(bounce.xz), 0.05);
    for (int index = 0; index < ${boatCount}; index++) {
      vec4 boat = farBoatPlaces[index];
      vec4 paint = farBoatPaints[index];
      vec2 offset = boat.xy - place;
      float ahead = dot(course, offset);
      if (ahead < 0.0) continue;
      float aside = course.x * offset.y - course.y * offset.x;
      float height = climb * ahead;
      if (abs(aside) > boat.z + 6.0 + ahead * 0.12) continue;
      float blur = 0.6 + ahead * (0.02 + roughness * 0.25);
      float isBoat = smoothstep(boat.z + blur, boat.z - blur, abs(aside)) * smoothstep(boat.w + blur, boat.w * 0.4 - blur, height);
      reflected = mix(reflected, paint.rgb * (daylightOn(0.5) + 0.02) * (1.0 - nightShare * 0.5), isBoat * 0.72);
      reflected += vec3(1.0, 0.62, 0.28) * lampShare * paint.a * 0.7 * exp(-aside * aside / (0.7 + ahead * 0.02)) * exp(-ahead * 0.02);
    }

    vec3 pigment = mix(vec3(0.02, 0.105, 0.115), vec3(0.035, 0.125, 0.115), gusts);
    pigment = mix(pigment, vec3(0.032, 0.1, 0.12), smoothstep(60.0, 420.0, range));
    vec3 color = pigment * daylightOn(0.25 + 0.75 * max(sunDirection.y, 0.0)) * 1.42;
    color = mix(color, reflected, mirror);

    vec3 halfway = normalize(toCamera + sunDirection);
    vec2 needed = -halfway.xz / max(halfway.y, 0.05) - slope;
    float spread = variance * 1.6 + 0.0035;
    float chance = exp(-dot(needed, needed) / (2.0 * spread)) / (6.28318 * spread);
    float glancing = max(facing, 0.05) * max(sunDirection.y, 0.05);
    float glitter = chance * (0.02 + 0.98 * pow(1.0 - max(dot(halfway, toCamera), 0.0), 5.0)) / (4.0 * glancing);
    float level = log2(max(footprint * 1.1, 0.12));
    float finer = exp2(floor(level));
    float blend = fract(level);
    vec2 leaning = place * vec2(0.7, 1.0);
    float sparkle = mix(sparkleAt(leaning, finer, 0.55), sparkleAt(leaning + 3.1, finer * 2.0, 0.55), blend);
    float glint = min(glitter, 3.2) * (0.16 + sparkle * 5.2);
    color += sunColor * min(sunStrength, 4.0) * glint * mix(0.15, 0.34, moonShare);
    return color;
  }

  vec3 lampPaths(vec3 spot) {
    if (lampShare < 0.01 || abs(spot.x) < ${EDGE_OF_SET}) return vec3(0.0);
    vec3 toCamera = normalize(cameraPosition - spot);
    if (toCamera.z < 0.02) return vec3(0.0);
    float shore = spot.z - shoreLine(spot.x) + 0.5;
    if (shore < 0.0 || shore > 90.0) return vec3(0.0);
    float crossing = spot.x - toCamera.x / toCamera.z * shore;
    float aside = (fract(crossing / 14.6667) - 0.5) * 14.6667 + ripples(spot.xz, 1.0).y * 2.2;
    float rise = toCamera.y / toCamera.z * shore - 5.4;
    float streak = exp(-aside * aside / (0.08 + shore * 0.02)) * exp(-rise * rise / (0.7 + shore * shore * 0.05));
    return vec3(1.0, 0.56, 0.2) * streak * lampShare * 0.9 * smoothstep(90.0, 20.0, shore);
  }`

function stripPainter(boatCount: number, lampCount: number) {
  return createSurfaceFragmentShader(boatCount, lampCount)
    .replace('varying vec3 swell;', 'vec3 swell;')
    .replace('void main() {', 'void paintNearWater() {')
    .replace('#include <tonemapping_fragment>', '')
    .replace('#include <colorspace_fragment>', '')
}

const waveFieldOnly = waveFieldShader.replace('uniform float elapsed;', '').replace('uniform float breeze;', '')

export const createWaterFragmentShader = (stripBoats: number, stripLamps: number, farBoats: number) => `
  ${stripPainter(stripBoats, stripLamps)}
  ${waveFieldOnly}
  ${skyFunctions}
  ${ditherFunction}
  ${beyondSet}
  ${shoreLine}
  ${openWater(farBoats)}

  void main() {
    float beyond = beyondSet(world.xz);
    float openShare = smoothstep(1.5, 44.0, beyond);
    vec3 color = vec3(0.0);
    if (openShare < 1.0) {
      swell = waveField(world.xz);
      paintNearWater();
      color = gl_FragColor.rgb;
    }
    if (openShare > 0.0) color = mix(color, openWater(world), openShare);
    color += lampPaths(world);
    gl_FragColor = vec4(ditheredLight(hazeOver(color, world)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`
