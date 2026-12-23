import { distanceFromDepth } from './shadeShaders'

export const litScene = `
  uniform sampler2D sceneColor;
  uniform highp sampler2D sceneDepth;
  uniform highp sampler2D shadeMap;
  uniform vec3 hazeColor;
  uniform vec3 hazeSunColor;
  uniform vec3 hazeSunward;
  uniform float hazeStrength;
  uniform vec2 viewSpread;
  ${distanceFromDepth}

  float shadeFor(ivec2 pixel, float viewDistance) {
    ivec2 last = textureSize(shadeMap, 0) - 1;
    vec2 blended = texture(shadeMap, (vec2(pixel) + 0.5) * 0.5 / vec2(last + 1)).rg;
    if (abs(blended.g - viewDistance) < viewDistance * 0.01) return blended.r;
    vec2 place = (vec2(pixel) - 0.5) * 0.5;
    ivec2 corner = ivec2(floor(place));
    vec2 share = place - vec2(corner);
    float total = 0.0;
    float weights = 0.0;
    for (int index = 0; index < 4; index++) {
      ivec2 offset = ivec2(index & 1, index >> 1);
      ivec2 neighbour = clamp(corner + offset, ivec2(0), last);
      vec2 closeness = mix(1.0 - share, share, vec2(offset));
      vec2 shadeAndDistance = texelFetch(shadeMap, neighbour, 0).rg;
      float gap = abs(shadeAndDistance.g - viewDistance) / viewDistance;
      float weight = (closeness.x * closeness.y + 0.02) * (max(1.0 - gap * 24.0, 0.0) + 0.001);
      total += shadeAndDistance.r * weight;
      weights += weight;
    }
    return total / weights;
  }

  vec3 litColorAt(ivec2 pixel, float viewDistance) {
    vec3 seen = texelFetch(sceneColor, pixel, 0).rgb;
    vec3 color = any(isnan(seen)) ? vec3(0.0) : clamp(seen, 0.0, 60.0);
    if (viewDistance > clipRange.y * 0.98) return color;
    float brightness = dot(color, vec3(0.2126, 0.7152, 0.0722));
    float shade = mix(1.0, shadeFor(pixel, viewDistance), 0.95 - 0.6 * smoothstep(0.35, 1.8, brightness));
    vec3 tint = vec3(-0.06, 0.04, -0.02) * log(max(shade, 0.001));
    color *= shade * (1.0 + tint + tint * tint * 0.5);
    vec2 screen = (vec2(pixel) + 0.5) / vec2(textureSize(sceneColor, 0)) * 2.0 - 1.0;
    vec3 heading = normalize(vec3(screen * viewSpread, -1.0));
    float facingSun = max(dot(heading, hazeSunward), 0.0);
    float facingSunSquared = facingSun * facingSun;
    float sunward = facingSunSquared * facingSunSquared * facingSun;
    float thickness = 1.0 - exp(-max(viewDistance - 5.0, 0.0) * hazeStrength * 0.014);
    return mix(color, hazeColor + hazeSunColor * sunward, thickness * min(0.25 + hazeStrength * 0.65, 0.9));
  }`

export const focusMath = `
  uniform float focusDistance;
  uniform float blurScale;
  uniform float blurLimit;

  float blurAt(float viewDistance) {
    float blur = blurScale * (viewDistance - focusDistance) / viewDistance;
    float size = max(abs(blur) - 0.15, 0.0);
    float share = size / blurLimit;
    return sign(blur) * size / pow(1.0 + share * share * share, 1.0 / 3.0);
  }`
