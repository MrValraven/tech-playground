import { waveFieldShader } from './waves'

const noiseShader = `
  float scatter(vec2 cell) {
    vec2 mixed = fract(cell * vec2(123.34, 456.21));
    mixed += dot(mixed, mixed + 45.32);
    return fract(mixed.x * mixed.y);
  }
  float softNoise(vec2 place) {
    vec2 cell = floor(place);
    vec2 share = fract(place);
    share = share * share * (3.0 - 2.0 * share);
    return mix(
      mix(scatter(cell), scatter(cell + vec2(1.0, 0.0)), share.x),
      mix(scatter(cell + vec2(0.0, 1.0)), scatter(cell + vec2(1.0, 1.0)), share.x),
      share.y
    );
  }`

const lightShader = `
  uniform vec3 zenith;
  uniform vec3 horizon;
  uniform vec3 skyFill;
  uniform vec3 sunColor;
  uniform vec3 sunDirection;
  uniform float sunStrength;
  uniform float fillStrength;
  uniform float reflectionStrength;
  uniform float lampShare;
  uniform float wetness;
  vec3 daylightOn(float facing) {
    return (skyFill * fillStrength + sunColor * sunStrength * facing) / 3.14159 + mix(horizon, zenith, 0.5) * reflectionStrength * 0.8;
  }`

export const surfaceVertexShader = `
  ${waveFieldShader}
  varying vec3 world;
  varying vec3 swell;
  void main() {
    world = position;
    swell = waveField(position.xz);
    world.y += swell.x;
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  }`

export const createSurfaceFragmentShader = (boatCount: number, lampCount: number) => `
  ${noiseShader}
  ${lightShader}
  uniform float elapsed;
  uniform float breeze;
  uniform vec4 riverPlan;
  uniform vec4 cityPlan;
  uniform vec4 boatPlaces[${boatCount}];
  uniform vec4 boatShapes[${boatCount}];
  uniform vec3 boatHulls[${boatCount}];
  uniform vec3 boatUppers[${boatCount}];
  uniform vec4 lamps[${lampCount}];
  varying vec3 world;
  varying vec3 swell;

  vec3 slopedNoise(vec2 place) {
    vec2 cell = floor(place);
    vec2 share = fract(place);
    vec2 ease = share * share * share * (share * (share * 6.0 - 15.0) + 10.0);
    vec2 steepness = 30.0 * share * share * (share * (share - 2.0) + 1.0);
    float near = scatter(cell);
    float right = scatter(cell + vec2(1.0, 0.0));
    float far = scatter(cell + vec2(0.0, 1.0));
    float corner = scatter(cell + vec2(1.0, 1.0));
    float twist = near - right - far + corner;
    return vec3(
      near + (right - near) * ease.x + (far - near) * ease.y + twist * ease.x * ease.y,
      steepness * (vec2(right - near, far - near) + twist * ease.yx)
    );
  }

  vec3 ripples(vec2 place, float detail) {
    vec2 broad = vec2(0.95, 1.9);
    vec2 crossing = vec2(2.3, 3.9);
    vec2 fine = vec2(6.1, 8.7);
    vec2 leaning = vec2(place.x + place.y * 0.45, place.y - place.x * 0.32);
    vec3 first = slopedNoise(place * broad + vec2(elapsed * 0.4, elapsed * 0.55));
    vec3 second = slopedNoise(leaning * crossing + vec2(-elapsed * 0.7, elapsed * 0.62));
    vec3 third = slopedNoise(place * fine + vec2(elapsed * 1.1, -elapsed * 1.3));
    return vec3(
      first.x * 0.55 + second.x * 0.45,
      first.yz * broad * 0.05 + second.yz * crossing * 0.03 + third.yz * fine * 0.0085 * detail
    );
  }

  vec3 rainRings(vec2 place, float density) {
    vec2 scaled = place * density;
    vec2 cell = floor(scaled);
    float seed = scatter(cell);
    float beat = elapsed * 1.25 + seed * 7.0;
    float age = fract(beat);
    float drop = scatter(cell + floor(beat) * 0.37);
    vec2 offset = fract(scaled) - 0.5 - (vec2(drop, fract(drop * 9.7)) - 0.5) * 0.4;
    float reach = length(offset);
    float ring = smoothstep(0.07, 0.0, abs(reach - age * 0.3)) * (1.0 - age);
    return vec3(offset / max(reach, 0.001) * ring, ring);
  }

  vec3 facadeColor(vec2 spot, float dusk) {
    float house = floor(spot.x / 6.2);
    float tone = scatter(vec2(house, 3.0));
    vec3 wall = tone < 0.25 ? vec3(0.83, 0.68, 0.47) : tone < 0.5 ? vec3(0.74, 0.33, 0.24) : tone < 0.72 ? vec3(0.86, 0.8, 0.68) : vec3(0.5, 0.6, 0.62);
    vec2 pane = fract(vec2(spot.x / 1.55, spot.y / 2.7));
    float isWindow = smoothstep(0.22, 0.3, pane.x) * smoothstep(0.78, 0.7, pane.x) * smoothstep(0.2, 0.28, pane.y) * smoothstep(0.86, 0.78, pane.y);
    float isLit = step(0.42, scatter(floor(vec2(spot.x / 1.55, spot.y / 2.7)) + 5.0));
    vec3 lit = wall * daylightOn(0.55);
    return mix(lit, mix(lit * 0.55, vec3(1.0, 0.62, 0.27) * 1.5, isLit * dusk), isWindow);
  }

  vec3 skyIn(vec3 heading) {
    vec3 color = mix(horizon, zenith, pow(clamp(heading.y, 0.0, 1.0), 0.55));
    float sunward = max(dot(heading, sunDirection), 0.0);
    return color + sunColor * (pow(sunward, 8.0) * 0.25 + pow(sunward, 240.0) * 9.0) * min(1.0, sunStrength / 3.0);
  }

  void main() {
    vec2 place = world.xz;
    float fromWall = place.y - riverPlan.z;
    float grain = length(fwidth(place));
    float detail = 1.0 - smoothstep(0.08, 0.5, grain);

    vec3 chopped = ripples(place, detail);
    float chop = chopped.x;
    vec2 slope = swell.yz * 1.2 + chopped.yz * (0.7 + breeze * 1.1);

    float froth = 0.0;
    float shade = 0.0;
    vec2 stirred = place + (chopped.yz * 0.55);
    float strands = 1.0 - abs(2.0 * softNoise(stirred * 2.3 + vec2(elapsed * 0.22, -elapsed * 0.17)) - 1.0);
    float threads = 1.0 - abs(2.0 * softNoise(stirred * 5.9 - vec2(elapsed * 0.31, elapsed * 0.12)) - 1.0);
    float bubbles = softNoise(stirred * 15.0);
    float lace = strands * 0.42 + threads * 0.36 + bubbles * 0.22;

    for (int index = 0; index < ${boatCount}; index++) {
      vec4 boat = boatPlaces[index];
      vec4 shape = boatShapes[index];
      if (shape.x < 0.05) continue;
      vec2 offset = place - boat.xy;
      vec2 local = vec2(dot(offset, boat.zw), dot(offset, vec2(-boat.w, boat.z)));
      vec2 share = abs(local) / shape.xy;
      float outline = pow(pow(share.x, 3.2) + pow(share.y, 2.2), 0.4);
      if (outline < 0.86) discard;
      float gap = (outline - 1.0) * shape.y;
      shade = max(shade, smoothstep(1.5, -0.1, gap) * 0.62);
      froth = max(froth, smoothstep(0.42, 0.0, gap) * (0.5 + shape.w * 0.4));

      float speed = shape.w;
      if (speed > 0.01) {
        float astern = -local.x - shape.x * 0.82;
        float trail = max(astern, 0.0);
        float width = shape.y * (0.62 + trail * 0.045);
        float path = smoothstep(width, width * 0.35, abs(local.y)) * smoothstep(-0.4, 0.5, astern) * exp(-trail / (shape.x * 0.95));
        froth = max(froth, path * (0.25 + speed * 0.75) * 0.9);
        float fromBow = shape.x * 0.92 - local.x;
        if (fromBow > 0.0) {
          float arm = abs(local.y) - shape.y * 0.5 - fromBow * 0.31;
          float crest = exp(-arm * arm * 14.0) * exp(-fromBow / (shape.x * 1.5)) * speed;
          froth = max(froth, crest * 0.82);
          float feather = sin(arm * 7.0 + fromBow * 1.6) * exp(-max(arm, 0.0) * 1.2) * step(-1.6, arm) * exp(-fromBow / (shape.x * 2.4)) * speed;
          slope += vec2(boat.z, boat.w) * feather * 0.16;
          slope += vec2(-boat.w, boat.z) * sign(local.y) * feather * 0.16;
        }
      }
    }

    vec3 rings = rainRings(place, 1.7) + rainRings(place + 13.7, 2.6);
    slope += rings.xy * wetness * detail * 0.8;

    vec3 normal = normalize(vec3(-slope.x, 1.0, -slope.y));
    vec3 toCamera = normalize(cameraPosition - world);
    float facing = max(dot(normal, toCamera), 0.0);
    float mirror = clamp(0.05 + 1.05 * pow(1.0 - facing, 4.2), 0.0, 1.0);
    vec3 bounce = reflect(-toCamera, normal);
    bounce.y = abs(bounce.y) + 0.02;
    bounce = normalize(bounce);

    vec3 reflected = skyIn(bounce);
    if (bounce.z < 0.0) {
      float reach = (place.y - cityPlan.x) / -bounce.z;
      vec2 spot = vec2(world.x + bounce.x * reach, world.y + bounce.y * reach);
      float isInSquare = step(cityPlan.z, spot.x) * step(spot.x, cityPlan.w);
      float skyline = cityPlan.y + mix(7.5, 2.4, isInSquare) + scatter(vec2(floor(spot.x / 6.2), 9.0)) * 2.6;
      float isBuilt = smoothstep(skyline + 1.4, skyline - 1.4, spot.y);
      reflected = mix(reflected, facadeColor(vec2(spot.x, spot.y - cityPlan.y), lampShare), isBuilt * 0.78);
      float wallReach = fromWall / -bounce.z;
      float wallHeight = world.y + bounce.y * wallReach;
      vec3 stone = vec3(0.5, 0.44, 0.35) * daylightOn(0.4);
      reflected = mix(reflected, stone, smoothstep(cityPlan.y + 0.25, cityPlan.y - 0.35, wallHeight));
    }
    for (int index = 0; index < ${boatCount}; index++) {
      vec4 boat = boatPlaces[index];
      vec4 shape = boatShapes[index];
      if (shape.x < 0.05) continue;
      float reach = (boat.y - place.y) / (abs(bounce.z) < 0.001 ? 0.001 : bounce.z);
      if (reach < 0.0) continue;
      vec2 spot = vec2(world.x + bounce.x * reach - boat.x, bounce.y * reach);
      float isHull = smoothstep(shape.x + 0.3 + reach * 0.12, shape.x - 0.4 - reach * 0.12, abs(spot.x)) * smoothstep(shape.z + 0.2, shape.z - 0.5, spot.y);
      if (isHull < 0.01) continue;
      float upper = smoothstep(0.16, 0.38, spot.y / shape.z);
      vec3 paint = mix(boatHulls[index], boatUppers[index], upper) * daylightOn(0.6);
      float band = smoothstep(0.34, 0.38, spot.y / shape.z) * smoothstep(0.54, 0.5, spot.y / shape.z) * step(0.3, fract(spot.x * 0.9));
      paint += vec3(1.0, 0.62, 0.27) * band * lampShare * step(6.0, shape.x);
      reflected = mix(reflected, paint, isHull);
    }

    float depth = smoothstep(0.0, 3.4, fromWall);
    vec3 pigment = mix(vec3(0.05, 0.2, 0.17), vec3(0.014, 0.115, 0.13), depth);
    pigment = mix(pigment, vec3(0.07, 0.33, 0.29), clamp(swell.x * 3.4 + (chop - 0.5) * 0.7, 0.0, 1.0) * 0.55);
    vec3 color = pigment * daylightOn(0.25 + 0.75 * max(sunDirection.y, 0.0)) * 1.5;
    color *= 1.0 - shade * 0.75;
    color = mix(color, reflected, mirror * (1.0 - shade * 0.35));

    for (int index = 0; index < ${lampCount}; index++) {
      vec3 toLamp = lamps[index].xyz - world;
      vec2 course = normalize(bounce.xz);
      float ahead = dot(course, toLamp.xz);
      if (ahead < 0.0) continue;
      float aside = course.x * toLamp.z - course.y * toLamp.x;
      float miss = bounce.y / max(length(bounce.xz), 0.05) * ahead - toLamp.y;
      float streak = exp(-aside * aside / (0.05 + ahead * ahead * 0.006)) * exp(-miss * miss / (0.5 + ahead * ahead * 0.05));
      color += vec3(1.0, 0.56, 0.2) * streak * lampShare * lamps[index].w * (0.35 + mirror * 2.6);
      vec2 near = toLamp.xz;
      color += vec3(1.0, 0.5, 0.17) * pigment * lampShare * lamps[index].w * 1.5 / (1.0 + dot(near, near) * 0.3);
    }

    float wash = 0.75 + 0.3 * sin(elapsed * 0.9 + place.x * 0.7) + swell.x * 2.0;
    froth = max(froth, smoothstep(wash, 0.0, fromWall) * 0.72);
    froth = max(froth, smoothstep(0.07, 0.135, swell.x / (0.55 + breeze)) * breeze * 0.42);
    float foam = smoothstep(1.02 - froth, 1.3 - froth * 1.05, lace) * smoothstep(0.02, 0.2, froth);
    color = mix(color, vec3(0.86, 0.9, 0.88) * daylightOn(0.6), foam * 0.9);
    color += skyFill * rings.z * wetness * detail * 0.22;

    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

export const cutVertexShader = `
  ${waveFieldShader}
  attribute float rise;
  attribute float along;
  varying vec3 world;
  varying float travelled;
  varying float surfaceLevel;
  varying float faceLight;
  uniform float riverLevel;
  void main() {
    world = position;
    travelled = along;
    surfaceLevel = riverLevel + waveField(position.xz).x;
    if (rise > 0.5) world.y = surfaceLevel;
    faceLight = 0.82 + 0.18 * abs(normal.z);
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  }`

export const createCutFragmentShader = (boatCount: number) => `
  ${noiseShader}
  ${lightShader}
  uniform float elapsed;
  uniform vec4 riverPlan;
  uniform float bedLevel;
  uniform vec4 boatPlaces[${boatCount}];
  uniform vec4 boatShapes[${boatCount}];
  varying vec3 world;
  varying float travelled;
  varying float surfaceLevel;
  varying float faceLight;

  float bedHeight(float along) {
    return bedLevel + 0.42 + sin(along * 0.21 + 0.6) * 0.17 + sin(along * 0.83) * 0.08 + softNoise(vec2(along * 2.4, 4.0)) * 0.07;
  }

  vec3 riverBed(float along, float height, float top) {
    float buried = top - height;
    float layer = softNoise(vec2(along * 0.35, height * 9.0)) * 0.6 + softNoise(vec2(along * 1.4, height * 26.0)) * 0.4;
    vec3 soil = mix(vec3(0.36, 0.28, 0.17), vec3(0.62, 0.5, 0.31), layer);
    soil = mix(vec3(0.72, 0.62, 0.42), soil, smoothstep(0.0, 0.14, buried));
    for (int size = 0; size < 2; size++) {
      vec2 grid = vec2(along, height) * (size == 0 ? 4.6 : 9.5);
      vec2 cell = floor(grid);
      float seed = scatter(cell + float(size) * 17.0);
      vec2 offset = fract(grid) - 0.5 - (vec2(seed, fract(seed * 7.3)) - 0.5) * 0.35;
      offset.x *= 0.62 + seed * 0.3;
      float pebble = smoothstep(0.27, 0.22, length(offset)) * step(0.62, seed);
      vec3 stone = mix(vec3(0.42, 0.4, 0.37), vec3(0.74, 0.68, 0.58), fract(seed * 13.0)) * (0.85 + offset.y * 1.2);
      soil = mix(soil, stone, pebble);
    }
    return soil;
  }

  float fishShape(vec2 offset, float size, float beat) {
    offset /= size;
    offset.y += sin(offset.x * 2.2 + beat) * 0.09 * smoothstep(0.6, -1.4, offset.x);
    float body = smoothstep(1.05, 0.9, length(offset * vec2(1.0, 2.7)));
    float tail = step(offset.x, -0.8) * step(-1.42, offset.x) * smoothstep(0.03, 0.0, abs(offset.y) - (-0.75 - offset.x) * 0.62);
    return max(body, tail);
  }

  void main() {
    float along = travelled;
    float height = world.y;
    float depth = max(surfaceLevel - height, 0.0);
    float total = surfaceLevel - bedLevel;
    float share = clamp(depth / total, 0.0, 1.0);
    float top = bedHeight(along);
    vec3 light = daylightOn(0.45) * faceLight;

    vec3 water = mix(vec3(0.2, 0.62, 0.56), vec3(0.045, 0.3, 0.33), smoothstep(0.0, 0.42, share));
    water = mix(water, vec3(0.012, 0.115, 0.165), smoothstep(0.3, 1.0, share));

    float distantBed = top + 0.3 + softNoise(vec2(along * 0.32, 11.0)) * 0.5;
    water = mix(water, vec3(0.03, 0.17, 0.18), smoothstep(distantBed + 0.07, distantBed - 0.07, height) * 0.75);

    float slant = along + depth * 0.55;
    float shafts = softNoise(vec2(slant * 1.15 + elapsed * 0.12, elapsed * 0.21)) * softNoise(vec2(slant * 2.7 - elapsed * 0.17, 5.0));
    water += vec3(0.16, 0.42, 0.36) * smoothstep(0.24, 0.7, shafts) * exp(-depth * 0.95) * (0.3 + 0.7 * min(1.0, sunStrength / 3.0));

    float weedCell = floor(along / 0.34);
    for (int neighbour = -1; neighbour <= 1; neighbour++) {
      float cell = weedCell + float(neighbour);
      float seed = scatter(vec2(cell, 21.0));
      if (seed < 0.52) continue;
      float tall = 0.25 + fract(seed * 31.0) * 0.72;
      float up = (height - top + 0.06) / tall;
      if (up < 0.0 || up > 1.0) continue;
      float lean = sin(elapsed * 0.9 + cell * 1.7 + up * 2.4) * 0.12 * up * up;
      float blade = abs(along - (cell + 0.5) * 0.34 - lean) - 0.035 * (1.0 - up * up);
      water = mix(water, mix(vec3(0.02, 0.17, 0.1), vec3(0.09, 0.34, 0.16), up), smoothstep(0.012, 0.0, blade) * 0.85);
    }

    for (int fish = 0; fish < 9; fish++) {
      float seed = scatter(vec2(float(fish), 77.0));
      float shoal = floor(float(fish) / 3.0);
      float course = mod(shoal, 2.0) < 0.5 ? 1.0 : -1.0;
      float span = riverPlan.y - riverPlan.x;
      float swim = mod(shoal * 31.0 + mod(float(fish), 3.0) * 0.72 + course * elapsed * (0.55 + shoal * 0.08), span);
      float level = bedLevel + total * (0.42 + 0.13 * shoal) + (seed - 0.5) * 0.42 + sin(elapsed * 0.7 + seed * 6.0) * 0.06;
      vec2 offset = vec2((along - swim) * course, height - level);
      if (abs(offset.x) > 0.6) continue;
      float size = 0.15 + seed * 0.07;
      float isFish = fishShape(offset, size, elapsed * 9.0 + seed * 6.0);
      vec3 scales = mix(vec3(0.05, 0.2, 0.23), vec3(0.62, 0.78, 0.74), smoothstep(0.35, -0.35, offset.y / size));
      water = mix(water, scales, isFish * 0.85);
    }

    for (int index = 0; index < ${boatCount}; index++) {
      vec4 shape = boatShapes[index];
      if (shape.x < 0.05 || faceLight < 0.95) continue;
      float behind = riverPlan.w - boatPlaces[index].y - shape.y;
      vec2 offset = vec2(world.x - boatPlaces[index].x, depth) / vec2(shape.x, 0.72);
      float hull = smoothstep(1.0, 0.72, pow(abs(offset.x), 3.0) + offset.y * offset.y);
      water = mix(water, vec3(0.02, 0.07, 0.08), hull * 0.72 * exp(-behind * 0.55));
    }

    vec3 color = water * light * 1.25;
    vec3 soil = riverBed(along, height, top) * light * 0.95;
    soil = mix(soil, soil * vec3(0.5, 0.85, 0.85), smoothstep(0.22, 0.0, top - height) * 0.6);
    color = mix(color, soil, smoothstep(-0.012, 0.012, top - height));
    color *= 1.0 - smoothstep(0.16, 0.0, abs(top - height)) * step(top, height) * 0.35;

    float skin = smoothstep(0.075, 0.015, depth);
    color = mix(color, mix(horizon, vec3(0.75, 0.95, 0.9), 0.5) * (daylightOn(0.4) * 0.9 + 0.05), skin * 0.75);
    color += vec3(1.0, 0.55, 0.2) * lampShare * 0.018 * exp(-depth * 1.5);

    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`
