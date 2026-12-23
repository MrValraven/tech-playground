import { focusMath, litScene } from './atmosphereShader'

export const focusLayersShader = `
  ${litScene}
  ${focusMath}
  layout(location = 0) out vec4 farLayer;
  layout(location = 1) out vec4 nearLayer;
  layout(location = 2) out vec4 blurSizes;
  layout(location = 3) out vec4 clearLayer;

  void main() {
    ivec2 corner = ivec2(gl_FragCoord.xy) * 2;
    ivec2 last = textureSize(sceneColor, 0) - 1;
    farLayer = vec4(0.0);
    nearLayer = vec4(0.0);
    clearLayer = vec4(0.0);
    vec2 sizes = vec2(0.0);
    vec2 calm = vec2(0.0);
    for (int index = 0; index < 4; index++) {
      ivec2 pixel = min(corner + ivec2(index & 1, index >> 1), last);
      float viewDistance = distanceFrom(texelFetch(sceneDepth, pixel, 0).r);
      float blur = blurAt(viewDistance);
      vec3 color = litColorAt(pixel, viewDistance);
      float steadiness = 1.0 / (1.0 + max(color.r, max(color.g, color.b)) * 0.12);
      vec2 presence = vec2(smoothstep(0.05, 0.9, blur), smoothstep(0.05, 0.9, -blur));
      farLayer += vec4(color, 1.0) * presence.x * steadiness;
      nearLayer += vec4(color, 1.0) * presence.y * steadiness;
      clearLayer += vec4(color, 1.0) * max(1.0 - presence.x - presence.y, 0.0) * 0.25;
      sizes += max(vec2(blur, -blur), 0.0) * presence;
      calm += presence;
    }
    vec2 heldSizes = sizes / max(calm, 0.0001);
    farLayer.rgb /= max(farLayer.a, 0.0001);
    nearLayer.rgb /= max(nearLayer.a, 0.0001);
    farLayer = vec4(farLayer.rgb, 1.0) * calm.x * 0.25;
    nearLayer = vec4(nearLayer.rgb, 1.0) * calm.y * 0.25;
    blurSizes = vec4(heldSizes, 0.0, 1.0);
  }`

export const gatherTilesShader = `
  uniform sampler2D source;
  uniform int channel;
  out vec4 widest;
  void main() {
    ivec2 corner = ivec2(gl_FragCoord.xy) * 4;
    ivec2 last = textureSize(source, 0) - 1;
    float size = 0.0;
    for (int row = 0; row < 4; row++) {
      for (int column = 0; column < 4; column++) {
        size = max(size, texelFetch(source, min(corner + ivec2(column, row), last), 0)[channel]);
      }
    }
    widest = vec4(size);
  }`

export const spreadTilesShader = `
  uniform sampler2D source;
  out vec4 widest;
  void main() {
    ivec2 tile = ivec2(gl_FragCoord.xy);
    ivec2 last = textureSize(source, 0) - 1;
    float size = 0.0;
    for (int row = -3; row <= 3; row++) {
      for (int column = -3; column <= 3; column++) {
        float neighbour = texelFetch(source, clamp(tile + ivec2(column, row), ivec2(0), last), 0).r;
        float gap = length(max(abs(vec2(column, row)) - 1.0, 0.0)) * 16.0;
        size = max(size, neighbour * step(gap, neighbour));
      }
    }
    widest = vec4(size);
  }`

export const blurShader = `
  uniform sampler2D farSource;
  uniform sampler2D nearSource;
  uniform sampler2D clearSource;
  uniform sampler2D blurSizes;
  uniform sampler2D nearTiles;
  in vec2 spot;
  layout(location = 0) out vec4 farBlur;
  layout(location = 1) out vec4 nearBlur;

  const int MOST_TAPS = 48;

  float scatteredTurn(vec2 pixel) {
    return fract(52.9829189 * fract(dot(pixel, vec2(0.06711056, 0.00583715)))) * 6.2831853;
  }

  void main() {
    vec2 texel = 1.0 / vec2(textureSize(farSource, 0));
    vec2 ownSizes = texture(blurSizes, spot).rg;
    float nearReach = texture(nearTiles, spot).r;
    float farLimit = ownSizes.x > 0.5 ? ownSizes.x * 1.15 + 0.5 : 1000.0;
    float reach = max(max(ownSizes.x, nearReach), 2.0);
    int taps = clamp(int(reach * reach * 0.8) + 10, 14, MOST_TAPS);
    float spacing = reach * 1.7724539 / sqrt(float(taps));
    float level = clamp(log2(spacing) - 0.3, 0.0, 4.0);
    float turn = scatteredTurn(gl_FragCoord.xy);
    vec4 farTotal = vec4(0.0);
    vec4 nearTotal = vec4(0.0);
    vec4 behindTotal = vec4(0.0);
    bool isInFront = ownSizes.y > 0.05;
    for (int tap = 0; tap < taps; tap++) {
      float gap = sqrt((float(tap) + 0.5) / float(taps)) * reach;
      float angle = float(tap) * 2.399963229728653 + turn;
      vec2 place = spot + vec2(cos(angle), sin(angle)) * gap * texel;
      vec2 sizes = texture(blurSizes, place).rg;
      float softEdge = max(spacing * 0.5, 0.75);
      vec4 farTap = textureLod(farSource, place, level);
      float farSize = max(min(sizes.x, farLimit), 0.0);
      farTotal += farTap * (smoothstep(gap - softEdge, gap + softEdge, farSize + 0.5) / max(farSize * farSize, 1.0));
      if (isInFront) {
        float closeness = 1.0 - 0.9 * gap / reach;
        behindTotal += (farTap + textureLod(clearSource, place, level)) * closeness * closeness;
      }
      if (nearReach > 0.0) {
        vec4 nearTap = textureLod(nearSource, place, level);
        float nearSize = max(sizes.y, 0.0);
        nearTotal += nearTap * (smoothstep(gap - softEdge, gap + softEdge, nearSize + 0.5) / max(nearSize * nearSize, 1.0));
      }
    }
    if (isInFront) farTotal = behindTotal;
    farBlur = farTotal.a > 0.00001 ? vec4(farTotal.rgb / farTotal.a, 1.0) : vec4(0.0);
    float nearCover = clamp(nearTotal.a * reach * reach / float(taps) * 1.15, 0.0, 1.0);
    nearBlur = nearTotal.a > 0.00001 ? vec4(nearTotal.rgb / nearTotal.a * nearCover, nearCover) : vec4(0.0);
  }`

export const calmBlurShader = `
  uniform sampler2D farRaw;
  uniform sampler2D nearRaw;
  in vec2 spot;
  layout(location = 0) out vec4 farBlur;
  layout(location = 1) out vec4 nearBlur;
  void main() {
    vec2 texel = 1.0 / vec2(textureSize(farRaw, 0));
    farBlur = texture(farRaw, spot) * 0.2;
    nearBlur = texture(nearRaw, spot) * 0.2;
    for (int index = 0; index < 8; index++) {
      float angle = float(index) * 0.78539816;
      vec2 place = spot + vec2(cos(angle), sin(angle)) * texel * 1.4;
      farBlur += texture(farRaw, place) * 0.1;
      nearBlur += texture(nearRaw, place) * 0.1;
    }
  }`

export const focusedPicture = `
  ${litScene}
  ${focusMath}
  uniform sampler2D farBlur;
  uniform sampler2D nearBlur;
  uniform bool hasBlur;

  vec3 focusedColorAt(ivec2 pixel, vec2 place) {
    float viewDistance = distanceFrom(texelFetch(sceneDepth, pixel, 0).r);
    vec3 color = litColorAt(pixel, viewDistance);
    if (!hasBlur) return color;
    float blur = blurAt(viewDistance);
    vec4 farTap = texture(farBlur, place);
    vec4 nearTap = texture(nearBlur, place);
    vec3 nearColor = nearTap.a > 0.001 ? nearTap.rgb / nearTap.a : color;
    vec3 behind = farTap.a > 0.001 ? farTap.rgb / farTap.a : blur < 0.0 ? nearColor : color;
    color = mix(color, behind, smoothstep(0.1, 0.8, abs(blur)));
    return mix(color, nearColor, nearTap.a);
  }`
