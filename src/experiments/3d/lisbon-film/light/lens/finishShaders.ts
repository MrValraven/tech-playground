import { filmCurveShader } from './filmCurve'
import { focusedPicture } from './focusShaders'

export const firstGlowShader = `
  ${focusedPicture}
  in vec2 spot;
  out vec4 glow;
  void main() {
    ivec2 last = textureSize(sceneColor, 0) - 1;
    vec2 texel = 1.0 / vec2(textureSize(sceneColor, 0));
    vec4 total = vec4(0.0);
    for (int index = 0; index < 4; index++) {
      vec2 place = spot + (vec2(index & 1, index >> 1) * 2.0 - 1.0) * texel;
      vec3 color = focusedColorAt(clamp(ivec2(place / texel), ivec2(0), last), place);
      float brightness = max(color.r, max(color.g, color.b));
      total += vec4(color * smoothstep(0.55, 2.2, brightness), 1.0) / (1.0 + brightness * 0.25);
    }
    glow = vec4(total.rgb / total.a, 1.0);
  }`

export const narrowGlowShader = `
  uniform sampler2D source;
  in vec2 spot;
  out vec4 glow;
  void main() {
    vec2 texel = 1.0 / vec2(textureSize(source, 0));
    vec3 inner = vec3(0.0);
    vec3 outer = vec3(0.0);
    for (int index = 0; index < 4; index++) {
      inner += texture(source, spot + (vec2(index & 1, index >> 1) * 2.0 - 1.0) * texel).rgb;
    }
    for (int row = -1; row <= 1; row++) {
      for (int column = -1; column <= 1; column++) {
        float weight = (2.0 - abs(float(row))) * (2.0 - abs(float(column)));
        outer += texture(source, spot + vec2(column, row) * 2.0 * texel).rgb * weight;
      }
    }
    glow = vec4(inner * 0.125 + outer / 32.0, 1.0);
  }`

export const widenGlowShader = `
  uniform sampler2D source;
  uniform sampler2D finer;
  uniform float spreading;
  in vec2 spot;
  out vec4 glow;
  void main() {
    vec2 texel = 1.0 / vec2(textureSize(source, 0));
    vec3 wide = vec3(0.0);
    for (int row = -1; row <= 1; row++) {
      for (int column = -1; column <= 1; column++) {
        wide += texture(source, spot + vec2(column, row) * texel).rgb * (2.0 - abs(float(row))) * (2.0 - abs(float(column)));
      }
    }
    glow = vec4(mix(texture(finer, spot).rgb, wide / 16.0, spreading), 1.0);
  }`

export const finishShader = `
  ${focusedPicture}
  uniform sampler2D glowMap;
  uniform float exposure;
  uniform float saturation;
  uniform float warmth;
  uniform float aspect;
  in vec2 spot;
  out vec4 developed;

${filmCurveShader}

  float brightnessOf(vec3 color) {
    return dot(color, vec3(0.2126, 0.7152, 0.0722));
  }

  vec3 encoded(vec3 color) {
    vec3 squareRoot = sqrt(color);
    vec3 fourthRoot = sqrt(squareRoot);
    vec3 eighthRoot = sqrt(fourthRoot);
    return mix(color * 12.92, 0.662002687 * squareRoot + 0.684122060 * fourthRoot - 0.323583601 * eighthRoot - 0.0225411470 * color, step(0.0031308, color));
  }

  float roundingNoise(vec2 pixel) {
    return fract(52.9829189 * fract(dot(pixel, vec2(0.06711056, 0.00583715)))) - 0.5;
  }

  void main() {
    vec3 color = focusedColorAt(ivec2(gl_FragCoord.xy), spot);
    color += texture(glowMap, spot).rgb * vec3(0.17, 0.145, 0.13);
    vec2 fromCenter = (spot - 0.5) * vec2(aspect, 1.0) / length(vec2(aspect, 1.0)) * 2.0;
    float edge = dot(fromCenter, fromCenter);
    color *= exposure * (1.0 - 0.3 * edge * edge - 0.08 * edge);
    color *= vec3(1.0 + warmth * 0.16, 1.0 + warmth * 0.02, 1.0 - warmth * 0.2);
    color = mix(color, vec3(brightnessOf(color)), 0.035);
    color = developedLight(max(color, vec3(0.0)));
    float brightness = brightnessOf(color);
    color = max(mix(vec3(brightness), color, saturation), vec3(0.0));
    float shadowShare = 1.0 - smoothstep(0.0, 0.32, brightness);
    color = mix(color, color * vec3(0.95, 0.99, 1.09), shadowShare * 0.6);
    color = mix(color, color * vec3(1.015, 1.0, 0.965), smoothstep(0.35, 0.95, brightness));
    color = mix(vec3(0.0052, 0.0050, 0.0088), vec3(1.0), color);
    color = encoded(clamp(color, 0.0, 1.0));
    developed = vec4(color + roundingNoise(gl_FragCoord.xy) / 255.0, 1.0);
  }`

export const projectionShader = `
  uniform sampler2D developedPicture;
  uniform float brightnessShare;
  uniform float filmTime;
  uniform float aspect;
  in vec2 spot;
  out vec4 projected;

  float scattered(vec3 place) {
    vec3 folded = fract(place * vec3(0.1031, 0.1030, 0.0973));
    folded += dot(folded, folded.yzx + 33.33);
    return fract((folded.x + folded.y) * folded.z);
  }

  float grainAt(vec2 place, float moment) {
    vec2 cell = floor(place);
    vec2 share = smoothstep(0.0, 1.0, place - cell);
    float lower = mix(scattered(vec3(cell, moment)), scattered(vec3(cell + vec2(1.0, 0.0), moment)), share.x);
    float upper = mix(scattered(vec3(cell + vec2(0.0, 1.0), moment)), scattered(vec3(cell + 1.0, moment)), share.x);
    return mix(lower, upper, share.y) - 0.5;
  }

  vec3 pictureAt(vec2 place) {
    vec2 size = vec2(textureSize(developedPicture, 0));
    vec2 pixel = place * size;
    vec2 middle = floor(pixel - 0.5) + 0.5;
    vec2 share = pixel - middle;
    vec2 before = share * (-0.5 + share * (1.0 - 0.5 * share));
    vec2 nearer = 1.0 + share * share * (-2.5 + 1.5 * share);
    vec2 farther = share * (0.5 + share * (2.0 - 1.5 * share));
    vec2 beyond = share * share * (-0.5 + 0.5 * share);
    vec2 inner = nearer + farther;
    vec2 innerPlace = (middle + farther / inner) / size;
    vec2 beforePlace = (middle - 1.0) / size;
    vec2 beyondPlace = (middle + 2.0) / size;
    vec4 total = vec4(texture(developedPicture, innerPlace).rgb, 1.0) * inner.x * inner.y;
    total += vec4(texture(developedPicture, vec2(innerPlace.x, beforePlace.y)).rgb, 1.0) * inner.x * before.y;
    total += vec4(texture(developedPicture, vec2(innerPlace.x, beyondPlace.y)).rgb, 1.0) * inner.x * beyond.y;
    total += vec4(texture(developedPicture, vec2(beforePlace.x, innerPlace.y)).rgb, 1.0) * before.x * inner.y;
    total += vec4(texture(developedPicture, vec2(beyondPlace.x, innerPlace.y)).rgb, 1.0) * beyond.x * inner.y;
    return clamp(total.rgb / total.a, 0.0, 1.0);
  }

  void main() {
    vec3 color = pictureAt(spot);
    float moment = floor(filmTime * 24.0);
    vec2 grainPlace = vec2(spot.x * aspect, spot.y) * 640.0;
    float grain = grainAt(grainPlace + moment * 3.7, moment) + 0.6 * grainAt(grainPlace * 2.1 - moment * 5.1, moment + 7.0);
    float tone = dot(color, vec3(0.2126, 0.7152, 0.0722));
    color += grain * 0.03 * (0.35 + tone * (1.0 - tone) * 2.6);
    color *= brightnessShare;
    color += (scattered(vec3(gl_FragCoord.xy, moment)) - 0.5) / 255.0;
    projected = vec4(color, 1.0);
  }`
