export const PRINT_VERTEX = `
varying vec2 place;
void main() {
  place = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`

export const PRINT_FRAGMENT = `
uniform sampler2D dancers;
uniform sampler2D festa;
uniform vec2 pictureShare;
uniform float paperAspect;
varying vec2 place;

float scatter(vec2 spot) {
  vec3 mixed = fract(vec3(spot.xyx) * 0.1031);
  mixed += dot(mixed, mixed.yzx + 33.33);
  return fract((mixed.x + mixed.y) * mixed.z);
}
float drift(vec2 spot) {
  vec2 cell = floor(spot);
  vec2 inside = fract(spot);
  inside = inside * inside * (3.0 - 2.0 * inside);
  return mix(mix(scatter(cell), scatter(cell + vec2(1.0, 0.0)), inside.x), mix(scatter(cell + vec2(0.0, 1.0)), scatter(cell + vec2(1.0, 1.0)), inside.x), inside.y);
}
float clouds(vec2 spot) {
  return drift(spot) * 0.5 + drift(spot * 2.1 + 7.3) * 0.27 + drift(spot * 4.3 + 1.7) * 0.15 + drift(spot * 9.1) * 0.08;
}
vec3 softFesta(vec2 spot) {
  vec3 total = vec3(0.0);
  float weights = 0.0;
  for (int tap = 0; tap < 96; tap++) {
    float share = (float(tap) + 0.5) / 96.0;
    float angle = float(tap) * 2.39996;
    vec2 offset = vec2(cos(angle), sin(angle) * paperAspect) * sqrt(share) * 0.0125;
    vec3 seen = texture2D(festa, spot + offset).rgb;
    total += seen;
    weights += 1.0;
  }
  return total / weights;
}
vec4 softDancers(vec2 spot, float reach) {
  vec4 total = texture2D(dancers, spot) * 2.0;
  for (int tap = 0; tap < 8; tap++) {
    float angle = float(tap) * 0.7854;
    total += texture2D(dancers, spot + vec2(cos(angle), sin(angle) * paperAspect) * reach);
  }
  return total / 10.0;
}
float scratch(vec2 spot, vec2 from, vec2 to, float width) {
  vec2 along = to - from;
  float share = clamp(dot(spot - from, along) / dot(along, along), 0.0, 1.0);
  float wander = (drift(spot * 40.0) - 0.5) * 0.004;
  return smoothstep(width, 0.0, abs(length(spot - from - along * share) + wander)) * step(0.001, share) * step(share, 0.999);
}

void main() {
  vec2 centred = place - 0.5;
  vec2 picturePlace = centred / pictureShare + 0.5;
  float edge = max(abs(centred.x) - pictureShare.x * 0.5, (abs(centred.y) - pictureShare.y * 0.5) / paperAspect);
  float isPicture = smoothstep(0.0012, -0.0012, edge);

  vec4 people = softDancers(picturePlace, 0.0007);
  vec3 seen = people.rgb + softFesta(picturePlace) * (1.0 - people.a);
  vec3 halo = vec3(0.0);
  for (int tap = 0; tap < 40; tap++) {
    float angle = float(tap) * 2.39996;
    vec2 offset = vec2(cos(angle), sin(angle) * paperAspect) * sqrt((float(tap) + 0.5) / 40.0) * 0.05;
    vec3 bright = texture2D(festa, picturePlace + offset).rgb + texture2D(dancers, picturePlace + offset).rgb;
    halo += max(bright - 0.9, 0.0);
  }
  seen += halo / 40.0 * 0.55;

  float redness = clamp((seen.r - max(seen.g, seen.b) * 1.15) / max(seen.r, 0.02), 0.0, 1.0);
  float tint = smoothstep(0.86, 0.96, redness) * smoothstep(0.03, 0.08, seen.r);
  float light = dot(seen, vec3(0.34, 0.5, 0.16));
  light = mix(light, seen.r * 0.4, tint);
  light *= mix(1.0, 0.5, smoothstep(0.3, 0.78, length(centred * vec2(1.0, 0.9))));
  float tone = 1.0 - exp(-light * 1.75);
  tone = pow(tone, 0.82);
  tone = smoothstep(-0.02, 1.02, tone);
  float grain = (scatter(place * vec2(2048.0, 1536.0)) - 0.5) * 0.05 + (drift(place * vec2(820.0, 615.0)) - 0.5) * 0.07;
  tone = clamp(tone + grain * (1.0 - tone * 0.6), 0.0, 1.0);

  vec3 shadowInk = vec3(0.052, 0.028, 0.017);
  vec3 middleInk = vec3(0.37, 0.222, 0.128);
  vec3 lightInk = vec3(0.86, 0.745, 0.565);
  vec3 sepia = tone < 0.5 ? mix(shadowInk, middleInk, tone * 2.0) : mix(middleInk, lightInk, tone * 2.0 - 1.0);
  vec3 handRed = mix(vec3(0.07, 0.004, 0.006), vec3(0.72, 0.07, 0.06), smoothstep(0.02, 0.85, tone));
  handRed = mix(handRed, vec3(0.92, 0.42, 0.33), smoothstep(0.78, 1.0, tone) * 0.5);
  float brushed = tint * (0.9 + 0.1 * drift(place * vec2(90.0, 60.0)));
  vec3 picture = mix(sepia, handRed, brushed);

  float age = clouds(place * vec2(5.0, 3.75) + 3.0);
  vec3 paper = mix(vec3(0.83, 0.755, 0.62), vec3(0.72, 0.59, 0.41), smoothstep(0.42, 0.78, age));
  paper *= 0.97 + 0.05 * drift(place * vec2(600.0, 450.0));
  float outer = min(min(place.x, 1.0 - place.x), min(place.y, 1.0 - place.y) / paperAspect);
  paper = mix(paper, vec3(0.6, 0.44, 0.27), smoothstep(0.016, 0.0, outer + (drift(place * 34.0) - 0.5) * 0.012) * 0.6);
  picture = mix(picture, vec3(0.73, 0.585, 0.4), smoothstep(0.6, 0.9, age) * 0.1);
  vec3 color = mix(paper, picture, isPicture);
  color *= 1.0 - 0.28 * smoothstep(0.0022, 0.0, abs(edge));

  float worn = 0.0;
  worn = max(worn, scratch(place, vec2(0.885, 1.0), vec2(1.0, 0.855), 0.0022));
  worn = max(worn, scratch(place, vec2(0.0, 0.1), vec2(0.075, 0.0), 0.002));
  worn = max(worn, scratch(place, vec2(0.375, 0.6), vec2(0.42, 0.52), 0.0009) * 0.6);
  worn = max(worn, scratch(place, vec2(0.69, 0.13), vec2(0.8, 0.165), 0.0008) * 0.6);
  worn = max(worn, scratch(place, vec2(0.33, 0.93), vec2(0.35, 0.84), 0.0008) * 0.5);
  worn = max(worn, smoothstep(0.0018, 0.0006, length((place - vec2(0.24, 0.3)) * vec2(1.0, 1.0 / paperAspect))) * 0.8);
  worn = max(worn, smoothstep(0.0024, 0.0008, length((place - vec2(0.83, 0.72)) * vec2(1.0, 1.0 / paperAspect))) * 0.7);
  color = mix(color, vec3(0.88, 0.82, 0.7), worn * 0.8);

  vec2 corner = min(place, 1.0 - place) * vec2(1.0, 1.0 / paperAspect);
  float along = abs(centred.x) - 0.5 > (abs(centred.y) - 0.5) / paperAspect ? place.y / paperAspect : place.x;
  float deckle = 0.0042 + 0.0026 * sin(along * 300.0) + (drift(place * vec2(60.0, 45.0)) - 0.5) * 0.0036;
  float rounded = min(min(corner.x, corner.y), length(max(vec2(0.022) - corner, 0.0)) > 0.0 && corner.x < 0.022 && corner.y < 0.022 ? 0.022 - length(vec2(0.022) - corner) : 1.0);
  float isPaper = smoothstep(-0.0006, 0.0006, rounded - deckle);
  gl_FragColor = vec4(color, isPaper);
}`
