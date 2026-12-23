export const distanceFromDepth = `
  uniform vec2 clipRange;
  float distanceFrom(float depth) {
    return clipRange.x * clipRange.y / (clipRange.y - depth * (clipRange.y - clipRange.x));
  }`

export const halfDepthShader = `
  uniform highp sampler2D sceneDepth;
  out vec4 measured;
  ${distanceFromDepth}
  void main() {
    ivec2 pixel = min(ivec2(gl_FragCoord.xy) * 2, textureSize(sceneDepth, 0) - 1);
    measured = vec4(distanceFrom(texelFetch(sceneDepth, pixel, 0).r));
  }`

export const shadeShader = `
  uniform highp sampler2D halfDepth;
  uniform vec2 viewSpread;
  in vec2 spot;
  out vec4 shade;

  const int DIRECTIONS = 4;
  const int STEPS = 4;

  float distanceAt(ivec2 pixel) {
    return texelFetch(halfDepth, clamp(pixel, ivec2(0), textureSize(halfDepth, 0) - 1), 0).r;
  }

  vec3 placeOf(vec2 pixel, float viewDistance) {
    vec2 screen = pixel / vec2(textureSize(halfDepth, 0)) * 2.0 - 1.0;
    return vec3(screen * viewSpread * viewDistance, -viewDistance);
  }

  vec3 slopeAlong(ivec2 pixel, ivec2 along, vec3 middle) {
    vec3 ahead = placeOf(vec2(pixel + along) + 0.5, distanceAt(pixel + along)) - middle;
    vec3 behind = middle - placeOf(vec2(pixel - along) + 0.5, distanceAt(pixel - along));
    return abs(ahead.z) < abs(behind.z) ? ahead : behind;
  }

  void main() {
    ivec2 pixel = ivec2(gl_FragCoord.xy);
    float middleDistance = distanceAt(pixel);
    if (middleDistance > 400.0) {
      shade = vec4(1.0);
      return;
    }
    vec3 middle = placeOf(gl_FragCoord.xy, middleDistance);
    vec3 normal = normalize(cross(slopeAlong(pixel, ivec2(1, 0), middle), slopeAlong(pixel, ivec2(0, 1), middle)));
    float height = float(textureSize(halfDepth, 0).y);
    float reach = max(0.42, middleDistance * 0.022);
    float reachInPixels = min(reach / (viewSpread.y * middleDistance) * 0.5 * height, height * 0.16);
    reach = reachInPixels * viewSpread.y * middleDistance * 2.0 / height;
    int cell = (pixel.x & 3) + (pixel.y & 3) * 4;
    float turn = float((cell * 7) & 15) / 16.0;
    float stride = float((cell * 11 + 5) & 15) / 16.0;
    float covered = 0.0;
    for (int direction = 0; direction < DIRECTIONS; direction++) {
      float angle = (float(direction) + turn) * 6.2831853 / float(DIRECTIONS);
      vec2 heading = vec2(cos(angle), sin(angle));
      float highest = 0.0;
      for (int stepIndex = 0; stepIndex < STEPS; stepIndex++) {
        float share = (float(stepIndex) + 0.25 + stride * 0.9) / float(STEPS);
        vec2 place = gl_FragCoord.xy + heading * max(share * share * reachInPixels, float(stepIndex) + 1.0);
        vec3 away = placeOf(floor(place) + 0.5, distanceAt(ivec2(place))) - middle;
        float gap = dot(away, away);
        float rising = dot(away, normal) * inversesqrt(gap + 0.000001) - 0.09;
        highest = max(highest, rising * clamp(1.0 - gap / (reach * reach), 0.0, 1.0));
      }
      covered += highest;
    }
    shade = vec4(clamp(1.0 - covered / float(DIRECTIONS) * 1.25, 0.0, 1.0));
  }`

export const smoothShadeShader = `
  uniform sampler2D rawShade;
  uniform highp sampler2D halfDepth;
  out vec4 shade;
  void main() {
    ivec2 pixel = ivec2(gl_FragCoord.xy);
    ivec2 last = textureSize(rawShade, 0) - 1;
    float middleDistance = texelFetch(halfDepth, pixel, 0).r;
    float total = 0.0;
    float weights = 0.0;
    for (int row = -2; row < 2; row++) {
      for (int column = -2; column < 2; column++) {
        ivec2 neighbour = clamp(pixel + ivec2(column, row), ivec2(0), last);
        float gap = abs(texelFetch(halfDepth, neighbour, 0).r - middleDistance) / middleDistance;
        float weight = max(1.0 - gap * 28.0, 0.0) + 0.0001;
        total += texelFetch(rawShade, neighbour, 0).r * weight;
        weights += weight;
      }
    }
    shade = vec4(total / weights, middleDistance, 0.0, 1.0);
  }`
