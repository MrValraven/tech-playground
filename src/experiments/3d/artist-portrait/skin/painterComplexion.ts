import { FRECKLE_GLSL, INNER_RIM_GLSL } from '../../../../components/portrait/skin/faceGlsl'
import type { Complexion } from '../../../../components/portrait/skin/skinMaterial'

const FINGER_SWIPE_GLSL = /* glsl */ `
float fingerSwipe(vec3 rest, vec2 start, vec2 end, float width, float seed) {
  vec2 along = end - start;
  float share = dot(rest.xy - start, along) / dot(along, along);
  float across = dot(rest.xy - start, normalize(vec2(-along.y, along.x))) + 0.012 * sin(share * 3.0 + seed);
  float ragged = softNoise(vec3(share * 5.0, across * 110.0, seed));
  float streaks = softNoise(vec3(share * 2.2, across * 210.0, seed + 5.0));
  float edge = 1.0 - smoothstep(width * 0.62, width, abs(across) + width * 0.35 * (ragged - 0.4));
  float lengthwise = smoothstep(-0.05, 0.06, share + 0.05 * (ragged - 0.5)) * (1.0 - smoothstep(0.35, 1.05, share + 0.3 * (streaks - 0.5)));
  return edge * lengthwise * smoothstep(0.12 + share * 0.45, 0.4 + share * 0.45, streaks + 0.25);
}
`

const SKIN_GLSL = /* glsl */ `
  float blush = patchAt(vRest, vec3(0.45, -0.31, 0.64), vec3(0.2, 0.17, 0.4)) * 0.5;
  blush = max(blush, patchAt(vRest, vec3(0.0, -0.37, 1.08), vec3(0.13, 0.1, 0.2)) * 0.2);
  blush = max(blush, patchAt(vRest, vec3(0.13, -0.43, 0.93), vec3(0.06, 0.07, 0.1)) * 0.12);
  blush = max(blush, patchAt(vRest, vec3(0.0, -1.07, 0.86), vec3(0.14, 0.09, 0.2)) * 0.3);
  diffuseColor.rgb = mix(diffuseColor.rgb, blushColor, blush * (0.7 + 0.6 * mottle));
  float ruddy = 0.55 * patchAt(vRest, vec3(0.13, -0.45, 0.93), vec3(0.07, 0.09, 0.12)) + 0.3 * patchAt(vRest, vec3(0.0, -0.88, 0.86), vec3(0.2, 0.06, 0.2)) + 0.32 * smoothstep(0.52, 0.8, 0.62 * softNoise(vRest * 13.0 + 4.0) + 0.38 * softNoise(vRest * 27.0 + 9.0)) * step(-1.4, vRest.y);
  diffuseColor.rgb = mix(diffuseColor.rgb, blushColor, ruddy * 0.3);
  float sallow = patchAt(vRest, vec3(0.0, 0.42, 0.85), vec3(0.6, 0.3, 0.6)) + 0.6 * patchAt(vRest, vec3(0.2, -0.95, 0.75), vec3(0.3, 0.2, 0.4));
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.97, 0.975, 0.9), sallow * 0.8);
  diffuseColor.rgb *= 0.91 + 0.18 * mottle;
  diffuseColor.rgb *= 0.94 + 0.12 * fineMottle;
  diffuseColor.rgb *= 0.965 + 0.07 * softNoise(vRest * 120.0);
  float beforeBrowPeak = max(0.42 - abs(vRest.x), 0.0);
  float afterBrowPeak = max(abs(vRest.x) - 0.42, 0.0);
  float browLine = 0.247 - 0.235 * beforeBrowPeak * smoothstep(0.0, 0.12, beforeBrowPeak) - 1.35 * afterBrowPeak * afterBrowPeak;
  float browThickness = mix(0.034, 0.013, smoothstep(0.2, 0.58, abs(vRest.x)));
  float browTint = exp(-pow((vRest.y - browLine) / browThickness, 2.0)) * smoothstep(0.09, 0.2, abs(vRest.x)) * smoothstep(0.63, 0.55, abs(vRest.x)) * step(0.3, vRest.z);
  diffuseColor.rgb = mix(diffuseColor.rgb, linerColor * 2.5, browTint * 0.55);
  float underEye = smoothstep(0.5, 0.05, belowLowerEdge) * smoothstep(-0.02, 0.06, belowLowerEdge) * overEye;
  diffuseColor.rgb = mix(diffuseColor.rgb, blushColor * vec3(0.86, 0.8, 0.9), underEye * 0.28);

  float freckleField = patchAt(vRest, vec3(0.3, -0.24, 0.8), vec3(0.24, 0.13, 0.5)) + patchAt(vRest, vec3(0.0, -0.18, 0.95), vec3(0.16, 0.16, 0.3));
  float freckles = freckleField > 0.15 ? freckleMask(vRest, 0.42) * smoothstep(0.15, 0.75, freckleField) : 0.0;
  diffuseColor.rgb = mix(diffuseColor.rgb, freckleColor, freckles * 0.42);
  float beautyMark = 1.0 - smoothstep(0.009, 0.014, length(vRest.xy - vec2(-0.3, -0.6)));
  diffuseColor.rgb = mix(diffuseColor.rgb, freckleColor * 0.35, beautyMark * step(0.3, vRest.z) * 0.9);

  float paintSmear = 0.0;
  if (vRest.z > 0.2 && length(vRest.xy - vec2(0.5, -0.3)) < 0.24) {
    paintSmear = fingerSwipe(vRest, vec2(0.41, -0.335), vec2(0.61, -0.2), 0.042, 2.0);
    paintSmear = max(paintSmear, 1.0 - smoothstep(0.008, 0.012, length(vRest.xy - vec2(0.37, -0.42)) + 0.003 * fineMottle));
    paintSmear = max(paintSmear, 1.0 - smoothstep(0.005, 0.008, length(vRest.xy - vec2(0.435, -0.455))));
  }
  diffuseColor.rgb = mix(diffuseColor.rgb, paintColor, paintSmear * 0.94);
`

const LIPS_AND_LIDS_GLSL = /* glsl */ `
  vec3 lipTone = lipColor * (0.93 + 0.12 * lipLines) * mix(0.18, 1.05, smoothstep(0.02, mix(0.26, 0.7, smoothstep(0.7, 1.0, lipPlace.y)), lipPlace.x));
  diffuseColor.rgb = mix(diffuseColor.rgb, lipTone, lips * mix(0.96, 0.7, smoothstep(0.0, 0.4, lipPlace.x)));

  float lidPaint = onUpperLid * overEye * smoothstep(0.42, 0.06, aboveUpperEdge) * smoothstep(-0.06, 0.0, aboveUpperEdge);
  diffuseColor.rgb = mix(diffuseColor.rgb, shadowColor, lidPaint * 0.6);
  float linerWidth = 0.05 + 0.07 * smoothstep(-0.6, 0.9, lidReachAcross);
  float liner = onUpperLid * overEye * (1.0 - smoothstep(linerWidth, linerWidth + 0.03, aboveUpperEdge)) * smoothstep(-0.95, -0.7, lidReachAcross) * (1.0 - smoothstep(0.98, 1.04, lidReachAcross));
  float wingShare = clamp((lidReachAcross - 0.94) / 0.34, 0.0, 1.0);
  float wingLine = lidMiddle(1.0) + 0.035 + 0.24 * wingShare;
  float wingHalf = mix(0.075, 0.006, wingShare);
  float wing = (1.0 - smoothstep(wingHalf, wingHalf + 0.02, abs(lidPoint.y - wingLine))) * step(0.94, lidReachAcross) * (1.0 - smoothstep(1.24, 1.28, lidReachAcross)) * smoothstep(LID_RADIUS + 0.128, LID_RADIUS + 0.088, lidPoint.z);
  float lowerSmudge = overEye * smoothstep(0.1, 0.0, belowLowerEdge) * smoothstep(-0.4, 0.8, lidReachAcross) * (1.0 - onUpperLid) * 0.55;
  float innerRim = ${INNER_RIM_GLSL};
  diffuseColor.rgb = mix(diffuseColor.rgb, linerColor, max(max(liner, wing) * 0.94, lowerSmudge));
  diffuseColor.rgb = mix(diffuseColor.rgb, blushColor * vec3(1.05, 0.82, 0.8), innerRim * (1.0 - onUpperLid) * 0.8);
  float nostrilDepth = smoothstep(0.38, 0.62, vHollow) * patchAt(vRest, vec3(0.072, -0.485, 0.96), vec3(0.05, 0.06, 0.09));
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.22, 0.08, 0.06), nostrilDepth);
`

export const PAINTER_COMPLEXION: Complexion = {
  declarationsGlsl: FINGER_SWIPE_GLSL + FRECKLE_GLSL,
  skinGlsl: SKIN_GLSL,
  lipsAndLidsGlsl: LIPS_AND_LIDS_GLSL,
  finish: { oily: 'lidPaint', wet: 'innerRim', painted: 'paintSmear' },
}
