import { BREEZE_GLSL } from '../figure/breeze'
import { POSE_GLSL } from '../figure/pose'

export interface GarmentPattern {
  define: string
  glsl: string
}

export const FABRIC_VERTEX_PARS_GLSL = /* glsl */ `
attribute vec2 pattern;
attribute vec4 traits;
#ifdef HAS_ANCHOR
attribute vec3 anchor;
#endif
varying vec2 vPattern;
varying vec4 vTraits;
varying vec3 vRest;
${POSE_GLSL}
${BREEZE_GLSL}

vec3 dressedPoint(vec3 rest) {
  #ifdef HAS_ANCHOR
    vec3 swayRoot = anchor;
  #else
    vec3 swayRoot = rest;
  #endif
  return posedPoint(rest) + breezeAt(swayRoot, 0.0) * traits.y;
}
`

export const SEWING_GLSL = /* glsl */ `varying vec2 vPattern;
varying vec4 vTraits;
varying vec3 vRest;

struct Stitching {
  vec2 slope;
  float thread;
  float shade;
};

vec2 fabricSlope = vec2(0.0);
float paintCover = 0.0;
float threadCover = 0.0;
vec3 clothFacing = vec3(0.0, 0.0, 1.0);

float bandShare(float value, float centre, float halfWidth, float blur) {
  return 1.0 - smoothstep(halfWidth - blur, halfWidth + blur, abs(value - centre));
}

void sewLine(float across, float along, vec2 heading, float pixel, inout Stitching sewing) {
  float reach = across / 0.022;
  float groove = exp(-reach * reach);
  sewing.slope += heading * reach * groove * 0.9;
  sewing.shade *= 1.0 - 0.3 * exp(-abs(across) / 0.03);
  float ripple = softNoise(vec3(along * 9.0, across * 3.0, 4.0)) - 0.5;
  float pucker = exp(-abs(across) / 0.09);
  sewing.slope += vec2(heading.y, heading.x) * sin(along * 46.0 + ripple * 9.0) * pucker * 0.16;
  float stitch = fract(along / 0.05);
  float dash = smoothstep(0.1, 0.2, stitch) * (1.0 - smoothstep(0.76, 0.86, stitch));
  float strand = dash * bandShare(across, 0.0, 0.0062, max(pixel * 0.8, 0.0025));
  sewing.thread = max(sewing.thread, strand * (1.0 - smoothstep(0.012, 0.03, pixel)));
  sewing.slope = mix(sewing.slope, heading * clamp(across / 0.0062, -1.0, 1.0) * -1.1, strand);
}
`

const TOP_PATTERN_GLSL = /* glsl */ `
  float isBinding = 1.0 - smoothstep(0.098, 0.104, vPattern.y);
  float ribPhase = vPattern.x * 6.28318 * RIB_COUNT;
  float ribFade = 1.0 - smoothstep(0.01, 0.026, pixelSpan);
  float ribHeight = 0.5 + 0.5 * cos(ribPhase);
  float loopPhase = vPattern.y * 6.28318 / 0.02 + 1.6 * abs(sin(ribPhase * 0.5));
  float loopFade = 1.0 - smoothstep(0.002, 0.007, pixelSpan);
  fabricSlope.x += -sin(ribPhase) * 0.85 * ribFade * (1.0 - 0.45 * isBinding);
  fabricSlope.y += cos(loopPhase) * 0.22 * loopFade * ribHeight;
  float bindingEdge = exp(-pow((vPattern.y - 0.104) / 0.014, 2.0));
  float heather = softNoise(vec3(vPattern * vec2(60.0, 26.0), 2.0));
  diffuseColor.rgb *= 0.9 + 0.16 * heather;
  diffuseColor.rgb *= mix(1.0, 0.7 + 0.36 * ribHeight, 0.7 * ribFade + 0.1);
  diffuseColor.rgb *= 1.0 - 0.45 * bindingEdge;
`

const TROUSERS_PATTERN_GLSL = /* glsl */ `
  Stitching sewing = Stitching(vec2(0.0), 0.0, 1.0);
  float centreGap = vPattern.x > 4.25 ? vPattern.x - 8.5 : vPattern.x;
  float flyCurve = 0.24 * (1.0 - smoothstep(1.0, 1.45, vPattern.y));
  if (vPattern.y < 1.45) sewLine(centreGap - flyCurve, vPattern.y, vec2(1.0, 0.0), pixelSpan, sewing);
  float centreSeam = exp(-pow(centreGap / 0.012, 2.0));
  float melange = softNoise(vec3(vPattern * vec2(46.0, 9.0), 5.0));
  diffuseColor.rgb *= 0.8 + 0.4 * melange;
  diffuseColor.rgb *= sewing.shade * (1.0 - 0.4 * centreSeam);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 2.2, sewing.thread);
  fabricSlope += sewing.slope;
`

const TOP_PATTERN: GarmentPattern = { define: 'IS_TOP', glsl: TOP_PATTERN_GLSL }
const TROUSERS_PATTERN: GarmentPattern = { define: 'IS_TROUSERS', glsl: TROUSERS_PATTERN_GLSL }

export function createFabricColorGlsl(wovenPatterns: readonly GarmentPattern[]) {
  const branches = [...wovenPatterns, TOP_PATTERN, TROUSERS_PATTERN]
    .map(({ define, glsl }, index) => `  ${index === 0 ? '#if' : '#elif'} defined(${define})\n    ${glsl}\n`)
    .join('')
  const isWoven = [...wovenPatterns, TROUSERS_PATTERN].map(({ define }) => `defined(${define})`).join(' || ')
  return /* glsl */ `
  float pixelSpan = max(length(dFdx(vPattern)), length(dFdy(vPattern)));
  clothFacing = normalize(vNormal);
${branches}  #endif
  #if ${isWoven}
    vec4 creased = texture2D(creases, vPattern * CREASE_REPEAT);
    vec4 broadCreases = texture2D(creases, vPattern.yx * CREASE_REPEAT * 0.41 + 0.37);
    fabricSlope += ((creased.rg * 2.0 - 1.0) * 0.6 + (broadCreases.gr * 2.0 - 1.0)) * CREASE_DEPTH;
    diffuseColor.rgb *= 1.0 + (creased.b - 0.32) * CREASE_DEPTH * 0.35;
  #endif
  #if ${isWoven}
    vec4 threads = texture2D(weave, vPattern * WEAVE_REPEAT);
    float weaveFade = 1.0 - smoothstep(0.12, 0.62, pixelSpan * WEAVE_REPEAT * 8.0);
    fabricSlope += (threads.rg * 2.0 - 1.0) * WEAVE_DEPTH * weaveFade * (1.0 - 0.7 * paintCover * paintMasking) * (1.0 - threadCover);
    diffuseColor.rgb *= mix(1.0, 0.7 + 0.45 * threads.b, weaveFade * (1.0 - 0.6 * paintCover * paintMasking));
  #endif
  #ifdef IS_LEATHER
    float hide = softNoise(vRest * vec3(16.0, 40.0, 16.0)) * 0.6 + softNoise(vRest * 90.0) * 0.4;
    diffuseColor.rgb *= 0.72 + 0.5 * hide;
    float beltEdge = abs(vPattern.y + 3.085);
    float beltStitch = bandShare(beltEdge, 0.058, 0.0035, max(pixelSpan, 0.002)) * smoothstep(0.15, 0.25, abs(fract(vPattern.x / 0.04) - 0.5));
    diffuseColor.rgb = mix(diffuseColor.rgb, threadColor * 0.7, beltStitch);
  #endif
  float openness = vTraits.x;
`
}

export const FABRIC_ROUGHNESS_GLSL = /* glsl */ `
  roughnessFactor = mix(roughnessFactor, 0.48, paintCover * paintMasking * 0.8);
  #ifdef HAS_ANCHOR
    roughnessFactor = mix(roughnessFactor, 0.28, vTraits.z);
  #endif
`

export const FABRIC_NORMAL_GLSL = /* glsl */ `
  vec3 acrossView = dFdx(vViewPosition);
  vec3 alongView = dFdy(vViewPosition);
  vec2 acrossPattern = dFdx(vPattern);
  vec2 alongPattern = dFdy(vPattern);
  vec3 alongSide = cross(alongView, clothFacing);
  vec3 acrossSide = cross(clothFacing, acrossView);
  vec3 weftView = alongSide * acrossPattern.x + acrossSide * alongPattern.x;
  vec3 warpView = alongSide * acrossPattern.y + acrossSide * alongPattern.y;
  float weftScale = inversesqrt(max(max(dot(weftView, weftView), dot(warpView, warpView)), 1e-18));
  float frameSign = faceDirection;
  normal = normalize(normal + (weftView * fabricSlope.x + warpView * fabricSlope.y) * weftScale * frameSign);
`

export const FABRIC_LIGHT_GLSL = /* glsl */ `
  vec3 bounce = vec3(openness) + (1.0 - openness) * openness * diffuseColor.rgb * 0.7;
  reflectedLight.indirectDiffuse *= bounce;
  reflectedLight.indirectSpecular *= smoothstep(0.05, 0.8, openness);
  reflectedLight.directDiffuse *= mix(vec3(1.0), bounce, 0.75);
  reflectedLight.directSpecular *= smoothstep(0.0, 0.6, openness);
  sheenSpecularIndirect *= openness;
`

export const STAGE_FADE_GLSL = /* glsl */ `
  #ifndef STAGE_FADE_START
    #define STAGE_FADE_START -6.6
    #define STAGE_FADE_END -7.95
  #endif
  gl_FragColor.rgb = mix(gl_FragColor.rgb, stageTone, smoothstep(STAGE_FADE_START, STAGE_FADE_END, vRest.y));
`

export const METALNESS_GLSL = /* glsl */ `
  float metalnessFactor = metalness;
  #ifdef HAS_ANCHOR
    metalnessFactor = vTraits.z;
  #endif
`
