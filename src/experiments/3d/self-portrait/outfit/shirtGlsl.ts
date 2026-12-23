import type { GarmentPattern } from '../../../../components/portrait/cloth/fabricGlsl'
import { glslDecimal } from '../../../../components/portrait/figure/glslText'
import { COLLAR } from './cloth/collarShape'
import { PLACKET } from './cloth/placket'
import { NECK_CURVE, NECK_HALF_WIDTH, SHIRT_CUT } from './cloth/shirtPattern'

const decimal = (value: number) => glslDecimal(value, 4)
const PLACKET_TACK = SHIRT_CUT.opening + 0.07

const SHIRT_PATTERN_GLSL = /* glsl */ `
  float panel = floor(vTraits.w * 3.1875 + 0.5);
  float side = abs(vPattern.x);
  float mirror = vPattern.x < 0.0 ? -1.0 : 1.0;
  Stitching sewing = Stitching(vec2(0.0), 0.0, 1.0);
  if (panel == 2.0) {
    float tipShare = min(side / ${decimal(COLLAR.tipAt)}, 1.0);
    float outerWidth = mix(${decimal(COLLAR.napeWidth)}, ${decimal(COLLAR.tipWidth)}, tipShare * tipShare);
    float frontSlope = ${decimal(COLLAR.tipWidth / (COLLAR.halfLength - COLLAR.tipAt))};
    float outerGap = outerWidth - vPattern.y;
    float frontGap = ((${decimal(COLLAR.halfLength)} - side) * frontSlope - vPattern.y) / sqrt(1.0 + frontSlope * frontSlope);
    float edgeGap = min(outerGap, frontGap);
    vec2 heading = outerGap < frontGap ? vec2(0.0, -1.0) : -normalize(vec2(frontSlope * mirror, 1.0));
    if (vPattern.y > 0.0) sewLine(edgeGap - 0.075, outerGap < frontGap ? vPattern.x : vPattern.y, heading, pixelSpan, sewing);
  } else if (panel == 3.0) {
    float bandPlace = vPattern.x - ${decimal(PLACKET.centre)};
    side = abs(bandPlace);
    mirror = bandPlace < 0.0 ? -1.0 : 1.0;
    if (vPattern.y > ${decimal(PLACKET_TACK)}) sewLine(side - ${decimal(PLACKET.halfWidth - 0.034)}, vPattern.y, vec2(mirror, 0.0), pixelSpan, sewing);
    if (side < ${decimal(PLACKET.halfWidth - 0.034)} || mirror < 0.0) sewLine(vPattern.y - ${decimal(PLACKET_TACK)}, vPattern.x, vec2(0.0, 1.0), pixelSpan, sewing);
    float buttonPlace = vPattern.y - ${decimal(SHIRT_CUT.opening + PLACKET.firstButton)};
    float slotAlong = abs(buttonPlace - floor(buttonPlace / ${decimal(PLACKET.buttonGap)} + 0.5) * ${decimal(PLACKET.buttonGap)});
    float slot = (1.0 - smoothstep(0.088, 0.094, slotAlong)) * (1.0 - smoothstep(0.009, 0.013, side));
    sewing.shade *= 1.0 - 0.35 * slot;
  } else {
    if (abs(vPattern.y) < ${decimal(SHIRT_CUT.armhole + 0.03)}) sewLine(side - ${decimal(SHIRT_CUT.sleeve)}, vPattern.y, vec2(mirror, 0.0), pixelSpan, sewing);
    if (panel == 0.0) {
      float openingShare = vPattern.y / ${decimal(SHIRT_CUT.opening)};
      float frontEdge = ${decimal(NECK_HALF_WIDTH)} * (1.0 - mix(openingShare, openingShare * openingShare, ${decimal(NECK_CURVE)}));
      float tackShare = ${decimal(PLACKET_TACK / SHIRT_CUT.opening)};
      if (openingShare > 0.3 && openingShare < tackShare) sewLine((side - max(frontEdge, 0.0)) * 0.9 - 0.05, vPattern.y, vec2(mirror, 0.0), pixelSpan, sewing);
      if (mirror > 0.0 && openingShare > 0.3 && openingShare < tackShare) sewLine((side - max(frontEdge, 0.0)) * mix(0.8, 1.0, min(openingShare, 1.0)) - ${decimal(PLACKET.centre + PLACKET.halfWidth - 0.034)}, vPattern.y, vec2(1.0, 0.0), pixelSpan, sewing);
      if (side < 0.056 && openingShare > 1.0 && openingShare < 1.2) sewLine(vPattern.y - ${decimal(PLACKET_TACK)}, vPattern.x, vec2(0.0, 1.0), pixelSpan, sewing);
      sewLine(vPattern.y + 0.72, vPattern.x, vec2(0.0, 1.0), pixelSpan, sewing);
      sewLine(${decimal(SHIRT_CUT.hem - 0.14)} - abs(vPattern.y), vPattern.x, vec2(0.0, 1.0), pixelSpan, sewing);
    }
  }
  float slub = softNoise(vec3(vPattern.x * 30.0, vPattern.y * 1.7, 1.0)) * 0.55 + softNoise(vec3(vPattern.x * 1.9, vPattern.y * 34.0, 6.0)) * 0.45;
  diffuseColor.rgb *= 0.93 + 0.12 * slub;
  diffuseColor.rgb = mix(diffuseColor.rgb, threadColor, sewing.thread);
  diffuseColor.rgb *= sewing.shade;
  threadCover = sewing.thread;
  fabricSlope += sewing.slope;
`

const TANK_PATTERN_GLSL = /* glsl */ `
  float isBinding = step(0.1, vTraits.w);
  vec2 knit = isBinding > 0.5 ? vPattern : vec2(vPattern.x, vPattern.y);
  float ribPhase = knit.x * 6.28318 * RIB_COUNT;
  float ribFade = 1.0 - smoothstep(0.008, 0.022, pixelSpan);
  float ribHeight = 0.5 + 0.5 * cos(ribPhase);
  float loopPhase = knit.y * 6.28318 / 0.018 + 1.6 * abs(sin(ribPhase * 0.5));
  float loopFade = 1.0 - smoothstep(0.002, 0.007, pixelSpan);
  fabricSlope.x += -sin(ribPhase) * 0.8 * ribFade;
  fabricSlope.y += cos(loopPhase) * 0.25 * loopFade * ribHeight;
  float heather = softNoise(vec3(knit * vec2(60.0, 26.0), 2.0));
  diffuseColor.rgb *= (0.8 + 0.4 * heather) * mix(1.0, 0.55 + 0.6 * ribHeight, 0.8 * ribFade + 0.1);
  float stretched = (1.0 - isBinding) * (1.0 - smoothstep(0.0, 0.45, ribHeight)) * mix(0.4, 1.0, ribFade);
  diffuseColor.rgb = mix(diffuseColor.rgb, skinColor, stretched * SHEERNESS);
`

export const SHIRT_PATTERN: GarmentPattern = { define: 'IS_SHIRT', glsl: SHIRT_PATTERN_GLSL }
export const TANK_PATTERN: GarmentPattern = { define: 'IS_TANK', glsl: TANK_PATTERN_GLSL }
