import type { GarmentPattern } from '../../../../components/portrait/cloth/fabricGlsl'
import { glslDecimal } from '../../../../components/portrait/figure/glslText'
import { COAT_CUT } from './cloth/coatPattern'

const decimal = (value: number) => glslDecimal(value, 4)

export const PRINT_GLSL = /* glsl */ `
vec4 readPrint(vec2 place) {
  return mix(texture2D(previousPrint, place), texture2D(nextPrint, place), printBlend);
}
`

const COAT_PATTERN_GLSL = /* glsl */ `
  float panel = floor(vTraits.w * 3.1875 + 0.5);
  float isBand = panel == 2.0 ? 1.0 : 0.0;
  float isBody = panel == 0.0 ? 1.0 : 0.0;
  float isPocket = panel == 3.0 ? 1.0 : 0.0;
  float isLining = step(0.5, vTraits.z);
  float side = abs(vPattern.x);
  float mirror = vPattern.x < 0.0 ? -1.0 : 1.0;
  float hemGap = isBand + isPocket > 0.5 ? 10.0 : ${decimal(COAT_CUT.hem)} - abs(vPattern.y);
  float cuffGap = isBand + isPocket > 0.5 ? 10.0 : ${decimal(COAT_CUT.cuff)} - side;
  float sleeveGap = side - ${decimal(COAT_CUT.sleeve)};
  Stitching sewing = Stitching(vec2(0.0), 0.0, 1.0);
  if (isBand > 0.5) {
    sewLine(vPattern.x - 0.035, vPattern.y, vec2(1.0, 0.0), pixelSpan, sewing);
    sewLine(vPattern.x - 0.345, vPattern.y, vec2(1.0, 0.0), pixelSpan, sewing);
  } else if (isPocket > 0.5) {
    float pocketEdge = min(min(vPattern.x, POCKET_WIDTH - vPattern.x), POCKET_HEIGHT - vPattern.y);
    vec2 fromCorner = max(abs(vec2(vPattern.x - POCKET_WIDTH * 0.5, vPattern.y)) - vec2(POCKET_WIDTH * 0.5, POCKET_HEIGHT) + 0.16, 0.0);
    if (fromCorner.x > 0.0 && fromCorner.y > 0.0) pocketEdge = 0.16 - length(fromCorner);
    sewLine(pocketEdge - 0.035, vPattern.x - vPattern.y, vec2(0.0), pixelSpan, sewing);
    sewLine(vPattern.y - 0.15, vPattern.x, vec2(0.0, 1.0), pixelSpan, sewing);
  } else {
    if (abs(vPattern.y) < ${decimal(COAT_CUT.armhole + 0.05)}) {
      sewLine(sleeveGap, vPattern.y, vec2(mirror, 0.0), pixelSpan, sewing);
    }
    if (side > ${decimal(COAT_CUT.frontEdge)}) sewLine(vPattern.y, side, vec2(0.0, 1.0), pixelSpan, sewing);
    if (isBody > 0.5) sewLine(hemGap - 0.2, vPattern.x, vec2(0.0, 1.0), pixelSpan, sewing);
    sewLine(cuffGap - ${decimal(0.62)}, vPattern.y, vec2(mirror, 0.0), pixelSpan, sewing);
  }

  float isTurnedCuff = (1.0 - step(0.6, cuffGap)) * (1.0 - isBand);
  float isHemFold = max(1.0 - step(0.2, hemGap), 0.0);
  float showsLining = mix(isLining * (1.0 - isBand) * (1.0 - isHemFold), 1.0 - isLining, isTurnedCuff);

  vec2 printPlace = isBand > 0.5
    ? vec2(vPattern.x + 1.3, vPattern.y * 0.985 + 0.1)
    : isPocket > 0.5 ? vPattern + vec2(2.05, 0.35) : vPattern + vec2(0.7, 0.3);
  vec4 printed = readPrint(printPlace / PRINT_SPAN);
  float edgeNeed = isPocket > 0.5 ? 0.85 : isBand > 0.5
    ? 0.45 + 0.6 * softNoise(vec3(vPattern.y * 1.3, 3.0, 1.0))
    : max(1.0 - smoothstep(0.1, 2.6, cuffGap), max(1.0 - smoothstep(0.0, 1.1, length((vec2(side, vPattern.y) - vec2(1.42, 3.6)) * vec2(1.0, 0.55))), 0.55 * (1.0 - smoothstep(0.0, 0.7, side - ${decimal(COAT_CUT.frontEdge)}))));
  float isMarked = smoothstep(0.97, 1.03, printed.a + edgeNeed * 0.95) * step(0.08, printed.a);
  float cover = mix(1.0, isMarked, paintMasking);
  vec3 cloth = mix(groundColor, printed.rgb, cover);
  cloth = mix(cloth, bandColor, isBand * bandStrength);
  cloth = max(mix(vec3(dot(cloth, vec3(0.2126, 0.7152, 0.0722))), cloth, PRINT_VIVIDNESS), 0.0) * PRINT_DEPTH;
  paintCover = mix(printed.a * 0.4, isMarked, paintMasking) * (1.0 - showsLining);

  float slub = softNoise(vec3(vPattern.x * 34.0, vPattern.y * 1.6, 1.0)) * 0.55 + softNoise(vec3(vPattern.x * 1.8, vPattern.y * 38.0, 6.0)) * 0.45;
  cloth *= mix(1.0, 0.78 + 0.44 * slub, 0.42 * (1.0 - paintCover * 0.6));
  float rubbed = max(1.0 - smoothstep(0.0, 0.05, min(min(cuffGap, hemGap), 10.0)), sewing.shade < 0.9 ? 0.35 : 0.0);
  rubbed = max(rubbed, isBand * (1.0 - smoothstep(0.0, 0.05, 0.4 - vPattern.x)));
  cloth = mix(cloth, cloth * 1.25 + 0.05, rubbed * wear * softNoise(vRest * 22.0));

  float stripePlace = abs(fract(vPattern.x / 0.17) - 0.5) * 0.17;
  float stripeBlur = max(pixelSpan, 0.002);
  float stripe = bandShare(stripePlace, 0.0, 0.026, stripeBlur) + bandShare(stripePlace, 0.047, 0.005, stripeBlur);
  vec3 lining = mix(liningColor, liningStripeColor, clamp(stripe, 0.0, 1.0) * stripeStrength);
  lining *= 0.86 + 0.28 * slub;
  float isPiping = isBand * smoothstep(0.385, 0.396, vPattern.x);
  diffuseColor.rgb = mix(cloth, lining, showsLining);
  diffuseColor.rgb = mix(diffuseColor.rgb, pipingColor, isPiping);
  diffuseColor.rgb = mix(diffuseColor.rgb, threadColor, sewing.thread);
  threadCover = sewing.thread;
  fabricSlope += sewing.slope * (1.0 - isPiping);
  float cuffStep = exp(-pow((cuffGap - 0.6) / 0.02, 2.0));
  diffuseColor.rgb *= sewing.shade * (1.0 - 0.45 * cuffStep);
`

export const COAT_PATTERN: GarmentPattern = { define: 'IS_COAT', glsl: COAT_PATTERN_GLSL }
