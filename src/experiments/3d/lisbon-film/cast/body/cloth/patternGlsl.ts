export const KNIT_GLSL = `
const vec2 STITCH = vec2(0.0062, 0.0046);
float knitHeight(vec2 spot) {
  vec2 place = spot / STITCH;
  float inside = abs(fract(place.x) - 0.5);
  float leg = (inside - 0.25) * 4.0;
  float along = fract(place.y + inside * 1.5) - 0.5;
  float loop = sqrt(max(0.0, 1.0 - leg * leg * 0.92)) * (1.0 - along * along * 2.2);
  return loop * 0.0016;
}
float ribHeight(vec2 spot) {
  float wale = abs(fract(spot.x / 0.0105) - 0.5) * 2.0;
  float raised = smoothstep(0.95, 0.35, wale);
  return raised * 0.0015 + knitHeight(spot) * (0.2 + 0.36 * raised);
}`

export const BLOSSOM_GLSL = `
vec2 scatterOf(vec2 cell) { return vec2(hashOf(cell + 11.0), hashOf(cell + 47.0)); }
vec3 blossomPrint(vec3 ground, vec2 spot, float pixel) {
  vec3 petalLight = vec3(0.19, 0.31, 0.56);
  vec3 petalDeep = vec3(0.075, 0.15, 0.36);
  vec3 heart = vec3(0.78, 0.56, 0.16);
  vec3 leaf = vec3(0.22, 0.31, 0.2);
  vec3 printed = ground;
  float soft = max(pixel, 0.0002);
  for (int layer = 0; layer < 2; layer++) {
    bool isBud = layer == 1;
    float gap = isBud ? 0.0225 : 0.031;
    vec2 place = spot / gap + (isBud ? vec2(0.37, 0.61) : vec2(0.0));
    place.x += 0.5 * mod(floor(place.y), 2.0);
    vec2 cell = floor(place);
    vec2 jitter = scatterOf(cell + (isBud ? 90.0 : 0.0));
    if (isBud && jitter.x > 0.62) continue;
    vec2 centre = 0.5 + (jitter - 0.5) * 0.36;
    vec2 offset = (fract(place) - centre) * gap;
    float reach = length(offset);
    float turned = atan(offset.y, offset.x) + jitter.x * 6.28;
    float radius = isBud ? 0.0021 : mix(0.0056, 0.0074, jitter.y);
    float lobes = isBud ? 1.0 : 0.7 + 0.3 * abs(cos(turned * 2.5));
    vec2 leafAxis = vec2(cos(jitter.y * 6.28), sin(jitter.y * 6.28));
    vec2 leafSpot = offset - leafAxis * radius * 1.25;
    vec2 leafPlace = vec2(dot(leafSpot, leafAxis), dot(leafSpot, vec2(-leafAxis.y, leafAxis.x)));
    float leafEdge = (length(leafPlace * vec2(1.0, 2.3)) - radius * (isBud ? 0.9 : 0.62));
    printed = mix(printed, leaf, (1.0 - smoothstep(-soft, soft, leafEdge)) * 0.8);
    float petals = 1.0 - smoothstep(-soft, soft, reach - radius * lobes);
    vec3 petal = mix(petalDeep, petalLight, smoothstep(0.15, 0.95, reach / radius) * 0.8 + 0.2 * jitter.x);
    printed = mix(printed, petal, petals * 0.92);
    if (!isBud) printed = mix(printed, heart, 1.0 - smoothstep(-soft, soft, reach - radius * 0.24));
  }
  return mix(printed, ground * vec3(0.8, 0.85, 0.94), smoothstep(0.004, 0.011, pixel));
}`
