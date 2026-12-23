import { INNER_RIM_GLSL } from '../../../../components/portrait/skin/faceGlsl'
import type { Complexion } from '../../../../components/portrait/skin/skinMaterial'
import { glslDecimal } from '../../../../components/portrait/figure/glslText'

interface Mole {
  place: readonly [number, number, number]
  radius: number
}

const MOLES: readonly Mole[] = [
  { place: [0.561, 0.585, 0.506], radius: 0.011 },
  { place: [0.557, 0.287, 0.645], radius: 0.009 },
  { place: [0.712, 0.12, 0.349], radius: 0.012 },
  { place: [0.112, 0.355, 0.863], radius: 0.013 },
  { place: [0.017, -0.238, 1.005], radius: 0.008 },
  { place: [-0.27, -0.454, 0.782], radius: 0.015 },
  { place: [0.351, -0.912, 0.655], radius: 0.013 },
]

const MOLE_GLSL = /* glsl */ `
float moleMask(vec3 rest) {
  vec4 moles[${MOLES.length}];
  ${MOLES.map(({ place, radius }, index) => `moles[${index}] = vec4(${[...place, radius].map(value => glslDecimal(value)).join(', ')});`).join('\n  ')}
  float ragged = 0.35 * (softNoise(rest * 90.0) - 0.5);
  float total = 0.0;
  for (int index = 0; index < ${MOLES.length}; index++) {
    float reach = length(rest - moles[index].xyz) / moles[index].w + ragged;
    total = max(total, 1.0 - smoothstep(0.55, 1.1, reach));
  }
  return total;
}
`

const SKIN_GLSL = /* glsl */ `
  float rosy = patchAt(vRest, vec3(0.44, -0.27, 0.62), vec3(0.24, 0.2, 0.4)) * 0.2;
  rosy = max(rosy, patchAt(vRest, vec3(0.0, -0.4, 1.03), vec3(0.17, 0.14, 0.24)) * 0.78);
  rosy = max(rosy, patchAt(vRest, vec3(0.13, -0.45, 0.85), vec3(0.09, 0.09, 0.12)) * 0.6);
  rosy = max(rosy, smoothstep(0.78, 0.9, abs(vRest.x)) * step(-0.62, vRest.y) * step(vRest.y, 0.16) * 0.55);
  rosy = max(rosy, patchAt(vRest, vec3(0.2, -0.6, 0.8), vec3(0.2, 0.06, 0.2)) * 0.3);
  diffuseColor.rgb = mix(diffuseColor.rgb, blushColor, rosy * (0.65 + 0.6 * mottle));
  float ruddy = smoothstep(0.52, 0.8, 0.62 * softNoise(vRest * 13.0 + 4.0) + 0.38 * softNoise(vRest * 27.0 + 9.0)) * step(-1.4, vRest.y);
  diffuseColor.rgb = mix(diffuseColor.rgb, blushColor, ruddy * 0.05);
  float sallow = patchAt(vRest, vec3(0.0, 0.42, 0.7), vec3(0.6, 0.3, 0.6)) + 0.7 * smoothstep(-1.2, -1.45, vRest.y);
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.97, 0.965, 0.9), clamp(sallow, 0.0, 1.0) * 0.8);
  diffuseColor.rgb *= 0.9 + 0.2 * mottle;
  diffuseColor.rgb *= 0.93 + 0.14 * fineMottle;
  diffuseColor.rgb *= 0.96 + 0.08 * softNoise(vRest * 120.0);
  diffuseColor.rgb *= mix(vec3(1.0), vec3(1.42, 1.2, 1.14), patchAt(vRest, vec3(0.545, 0.035, 0.67), vec3(0.075, 0.075, 0.12)));
  float insideCorners = 1.0 - smoothstep(0.35, 1.05, abs(lidReachAcross));
  float underEye = smoothstep(0.62, 0.08, belowLowerEdge) * smoothstep(-0.02, 0.08, belowLowerEdge) * overEye * insideCorners;
  diffuseColor.rgb = mix(diffuseColor.rgb, blushColor * vec3(0.72, 0.66, 0.76), underEye * 0.16);
  float upperHollow = onUpperLid * overEye * smoothstep(0.55, 0.1, aboveUpperEdge) * insideCorners;
  diffuseColor.rgb = mix(diffuseColor.rgb, blushColor * vec3(0.86, 0.78, 0.78), upperHollow * 0.2);
  diffuseColor.rgb = mix(diffuseColor.rgb, freckleColor * 0.45, moleMask(vRest) * 0.88);
  float follicles = 0.72 + 0.56 * softNoise(vRest * 95.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, stubbleColor, clamp(vGrowth * follicles, 0.0, 1.0) * 0.5);
`

const LIPS_AND_LIDS_GLSL = /* glsl */ `
  float onLowerLip = smoothstep(0.006, -0.006, vRest.y - lipSeamHeight(vRest.x));
  vec3 lipTone = lipColor * mix(vec3(1.02, 1.0, 0.98), vec3(1.04, 0.94, 0.98), onLowerLip) * (0.86 + 0.22 * lipLines);
  lipTone *= mix(0.36, 1.04, smoothstep(0.0, mix(0.15, 0.5, smoothstep(0.75, 1.0, lipPlace.y)), lipPlace.x));
  diffuseColor.rgb = mix(diffuseColor.rgb, lipTone, lips * mix(0.96, mix(0.78, 0.9, onLowerLip), smoothstep(0.0, 0.85, lipPlace.x)));
  float lashLine = onUpperLid * overEye * (1.0 - smoothstep(0.03, 0.075, aboveUpperEdge)) * smoothstep(-0.95, -0.6, lidReachAcross) * (1.0 - smoothstep(0.98, 1.04, lidReachAcross));
  diffuseColor.rgb = mix(diffuseColor.rgb, stubbleColor * 0.7, lashLine * 0.6);
  float innerRim = ${INNER_RIM_GLSL};
  diffuseColor.rgb = mix(diffuseColor.rgb, blushColor * vec3(1.05, 0.82, 0.8), innerRim * (1.0 - onUpperLid) * 0.75);
  float nostrilDepth = smoothstep(0.3, 0.55, vHollow) * patchAt(vRest, vec3(0.085, -0.47, 0.87), vec3(0.07, 0.06, 0.1));
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.1, 0.035, 0.03), nostrilDepth);
`

export const TIAGO_COMPLEXION: Complexion = {
  declarationsGlsl: MOLE_GLSL,
  skinGlsl: SKIN_GLSL,
  lipsAndLidsGlsl: LIPS_AND_LIDS_GLSL,
  finish: { wet: 'innerRim', lipRoughness: 0.5 },
  hasGrowth: true,
}
