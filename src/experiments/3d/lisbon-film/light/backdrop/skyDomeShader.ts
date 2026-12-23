export const cloudFunctions = `
  uniform sampler2D noise;
  uniform float elapsed;

  vec4 cloudsIn(vec3 heading, vec3 behind) {
    float rise = heading.y;
    if (rise < 0.004) return vec4(0.0);
    vec2 sheet = heading.xz / (rise + 0.13);
    vec2 drift = vec2(elapsed * 0.0016, elapsed * -0.0005);
    vec2 combed = vec2(sheet.x * 0.94 + sheet.y * 0.34, sheet.y * 0.94 - sheet.x * 0.34);
    vec2 bend = texture2D(noise, combed * 0.021 + drift * 0.3).rg - 0.5;
    vec2 swept = combed + bend * 1.5;
    float field = texture2D(noise, swept * vec2(0.034, 0.06) + drift * 0.5 + 0.31).g;
    float strands = texture2D(noise, swept * vec2(0.05, 0.27) + drift).r;
    float fibres = texture2D(noise, (swept + bend * 0.8) * vec2(0.16, 0.95) + drift * 1.9).b;
    float feathers = texture2D(noise, swept * vec2(0.52, 1.3) + drift * 2.6).a;
    float cirrus = smoothstep(0.47, 0.9, field * 0.52 + strands * 0.42 + (fibres - 0.5) * 0.3 + (feathers - 0.5) * 0.1);

    vec2 rolled = combed * 1.35 + bend * 0.9;
    float patches = smoothstep(0.52, 0.76, texture2D(noise, combed * 0.028 - drift * 0.4 + 0.63).b);
    float puffs = texture2D(noise, rolled * vec2(0.22, 0.38) + drift * 1.4 + 0.17).r;
    float curls = texture2D(noise, rolled * vec2(0.7, 1.0) + drift * 2.1).g;
    float flock = smoothstep(0.42, 0.78, puffs * 0.72 + curls * 0.36) * patches;

    float around = atan(heading.x, -heading.z) / 6.28318;
    vec2 shelf = vec2(around * 3.0 + elapsed * 0.00025, rise * 2.1);
    float ledges = textureLod(noise, shelf * vec2(1.0, 1.0) + 0.2, 1.5).g * 0.55 + textureLod(noise, shelf * vec2(3.0, 2.6) + 0.7, 0.5).r * 0.3 + textureLod(noise, shelf * vec2(7.0, 5.0), 0.0).b * 0.15;
    float bars = smoothstep(0.5, 0.68, ledges) * smoothstep(0.02, 0.07, rise) * smoothstep(0.42, 0.14, rise);
    float barEdge = smoothstep(0.74, 0.54, ledges);

    float nearHorizon = smoothstep(0.004, 0.1, rise);
    float barCover = bars * mix(0.34, 0.66, twilight);
    float cover = clamp(cirrus * 0.62 + flock * 0.55, 0.0, 0.86) * nearHorizon * (1.0 - nightShare * 0.45);
    cover = cover + (1.0 - cover) * barCover * (1.0 - nightShare * 0.4);
    float towardGlow = max(dot(heading, normalize(glowDirection + vec3(0.0, 0.03, 0.0))), 0.0);
    float level = dot(normalize(heading.xz), normalize(glowDirection.xz)) * 0.5 + 0.5;
    float brightness = 1.0 - nightShare * 0.83;
    vec3 dayLight = mix(vec3(1.22, 1.3, 1.42), vec3(1.5, 1.44, 1.34), level) * mix(0.92, 1.12, strands);
    vec3 fire = mix(vec3(0.96, 0.5, 0.48), mix(vec3(1.05, 0.66, 0.36), vec3(1.3, 0.5, 0.34), nightShare), smoothstep(0.45, 1.0, level));
    vec3 lit = mix(dayLight, fire * (0.68 + 0.6 * pow(level, 3.0)), twilight) * brightness;
    lit += sunColor * min(1.0, sunStrength / 3.0) * (1.0 - moonShare) * pow(towardGlow, 14.0) * 0.55;
    vec3 shaded = mix(behind * 1.02, mix(zenith, roseColor * brightness, 0.4 * twilight), 0.35);
    float thickness = clamp(flock * 1.1 + cirrus * 0.42 + (curls - 0.5) * 0.5, 0.0, 1.0);
    vec3 color = mix(lit, shaded, thickness * mix(0.34, 0.5, twilight));
    vec3 barBody = mix(mix(behind, zenith * 1.2, 0.3), mix(behind * vec3(0.82, 0.72, 0.8), roseColor * brightness * 0.72, 0.45), twilight);
    vec3 barLight = mix(vec3(1.2, 1.2, 1.24), fire * (0.8 + 0.75 * pow(level, 3.0)) * brightness, twilight);
    color = mix(color, mix(barBody, barLight, barEdge * mix(0.75, 0.25 + 0.6 * level, twilight)), clamp(barCover / max(cover, 0.001), 0.0, 1.0));
    vec3 nightCloud = mix(behind * 1.3, sunColor * 0.12, 0.35 * moonShare) + vec3(0.03, 0.016, 0.01) * (1.0 - rise);
    color = mix(color, nightCloud, smoothstep(0.75, 1.0, nightShare) * (1.0 - twilight * 0.6));
    return vec4(color, cover);
  }`

export const lightsInTheSky = `
  vec3 scattered(vec3 cell) {
    vec3 mixed = fract(cell * vec3(0.1031, 0.1030, 0.0973));
    mixed += dot(mixed, mixed.yxz + 33.33);
    return fract((mixed.xxy + mixed.yxx) * mixed.zyx);
  }

  vec3 starLayer(vec3 heading, float density, float rarity, float size) {
    vec3 place = heading * density;
    vec3 cell = floor(place);
    vec3 seed = scattered(cell);
    if (seed.x < rarity) return vec3(0.0);
    vec3 star = normalize(cell + 0.3 + 0.4 * scattered(cell + 17.0));
    float gap = length(heading - star);
    float pixel = length(fwidth(heading));
    float width = max(size, pixel * 0.75);
    float glint = exp(-gap * gap / (width * width)) * min(1.0, size * size * 2.2 / (width * width));
    float twinkle = 0.78 + 0.22 * sin(elapsed * (1.2 + seed.y * 3.0) + seed.z * 40.0);
    vec3 tint = mix(vec3(0.72, 0.82, 1.0), vec3(1.0, 0.86, 0.7), seed.z);
    return tint * glint * twinkle * (0.25 + pow(seed.y, 3.0) * 1.7);
  }

  vec3 starsIn(vec3 heading) {
    float darkness = smoothstep(0.86, 1.0, nightShare) * smoothstep(0.05, 0.42, heading.y);
    if (darkness < 0.001) return vec3(0.0);
    vec3 stars = starLayer(heading, 34.0, 0.86, 0.0009) * 1.35 + starLayer(heading, 71.0, 0.82, 0.0007) * 0.6;
    return stars * darkness * (1.0 - twilight * 0.7);
  }

  vec3 sunIn(vec3 heading) {
    float presence = (1.0 - moonShare) * min(1.0, sunStrength / 1.2) * step(nightShare, 0.8);
    if (presence < 0.001) return vec3(0.0);
    float gap = length(heading - sunDirection);
    float low = 1.0 - smoothstep(0.02, 0.4, sunDirection.y);
    float disc = smoothstep(0.0165, 0.0135, gap);
    float halo = exp(-gap * 26.0) * 0.85 + exp(-gap * 8.0) * 0.24;
    vec3 heart = mix(vec3(1.0, 0.97, 0.9), vec3(1.0, 0.8, 0.52), low);
    return presence * (heart * disc * mix(24.0, 9.0, low) + mix(sunColor, heart, 0.35) * halo * mix(0.75, 1.0, low));
  }

  vec3 moonOver(vec3 color, vec3 heading, float veil) {
    if (moonShare < 0.001) return color;
    vec3 across = normalize(cross(vec3(0.0, 1.0, 0.0), sunDirection));
    vec3 upward = cross(sunDirection, across);
    vec2 spot = vec2(dot(heading, across), dot(heading, upward)) / 0.0175;
    float reach = dot(heading, sunDirection) > 0.0 ? length(spot) : 9.0;
    float gap = length(heading - sunDirection);
    float disc = smoothstep(1.0, 0.93, reach);
    float seas = texture2D(noise, spot * 0.09 + 0.4).r * 0.65 + texture2D(noise, spot * 0.21 + 0.1).g * 0.35;
    float shade = mix(1.0, 0.58, smoothstep(0.42, 0.68, seas)) * (0.82 + 0.18 * sqrt(max(0.0, 1.0 - reach * reach)));
    vec3 face = vec3(1.0, 0.95, 0.84) * shade * 1.35;
    vec3 glow = vec3(0.5, 0.58, 0.82) * (exp(-gap * 30.0) * 0.34 + exp(-gap * 7.0) * 0.085);
    color += glow * moonShare * (1.0 + veil * 0.6);
    return mix(color, face, disc * moonShare * (1.0 - veil * 0.4));
  }`
