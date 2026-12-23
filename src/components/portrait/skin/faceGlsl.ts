import { glslDecimal } from '../figure/glslText'
import type { MouthShape } from '../sculpt/lipShape'

export function createFaceGlsl(mouth: MouthShape) {
  return /* glsl */ `
float bumpAt(float value, float centre, float width) {
  float reach = (value - centre) / width;
  return exp(-reach * reach);
}

float patchAt(vec3 rest, vec3 centre, vec3 radius) {
  vec3 reach = (vec3(abs(rest.x), rest.yz) - centre) / radius;
  return exp(-dot(reach, reach));
}

float lipSeamHeight(float side) {
  float reach = abs(side) / ${glslDecimal(mouth.halfWidth)};
  return ${glslDecimal(mouth.centreY)} - ${glslDecimal(mouth.seamDip)} * bumpAt(reach, 0.0, 0.2) + ${glslDecimal(mouth.seamRise)} * bumpAt(reach, 0.4, 0.25) - ${glslDecimal(mouth.cornerDrop)} * smoothstep(0.42, 1.1, reach);
}

vec2 lipPlacement(vec3 rest) {
  float reach = abs(rest.x) / ${glslDecimal(mouth.halfWidth)};
  float seam = lipSeamHeight(rest.x);
  float offset = rest.y - seam;
  float bounded = clamp(reach, 0.0, 1.0);
  float upper = ${glslDecimal(mouth.upperHeight)} * (1.0 - pow(bounded, ${glslDecimal(mouth.upperFalloff)})) - ${glslDecimal(mouth.cupidDip)} * bumpAt(bounded, 0.0, 0.16) + 0.003;
  float lower = ${glslDecimal(mouth.lowerHeight)} * pow(1.0 - pow(bounded, ${glslDecimal(mouth.lowerFalloff)}), 0.95) + 0.003;
  return vec2(offset > 0.0 ? offset / upper : -offset / lower, reach);
}

float lipMask(vec3 rest) {
  vec2 placement = lipPlacement(rest);
  return (1.0 - smoothstep(0.84, 1.1, placement.x)) * (1.0 - smoothstep(0.88, 1.04, placement.y)) * step(0.55, rest.z);
}
`
}

export const FRECKLE_GLSL = /* glsl */ `
float freckleMask(vec3 rest, float density) {
  float total = 0.0;
  for (int layer = 0; layer < 2; layer++) {
    float scale = layer == 0 ? 21.0 : 34.0;
    vec3 point = rest * scale + float(layer) * 19.3;
    vec3 cell = floor(point);
    float wobble = 0.12 * (softNoise(point * 5.0) - 0.5);
    for (int stepX = -1; stepX <= 1; stepX++) {
      for (int stepY = -1; stepY <= 1; stepY++) {
        vec3 neighbour = vec3(cell.xy + vec2(stepX, stepY), 3.0);
        if (cellHash(neighbour + 11.0) < 1.0 - density) continue;
        vec2 centre = neighbour.xy + 0.5 + 0.7 * (vec2(cellHash(neighbour), cellHash(neighbour + 5.0)) - 0.5);
        float size = 0.12 + 0.2 * cellHash(neighbour + 23.0);
        float spot = 1.0 - smoothstep(size * 0.35, size, length(point.xy - centre) + wobble);
        total = max(total, spot * (0.35 + 0.65 * cellHash(neighbour + 31.0)));
      }
    }
  }
  return total;
}
`

export const FACE_READING_GLSL = /* glsl */ `
  vec3 lidPoint = toLidSpace(vRest);
  float lidReachAcross = lidAcross(lidPoint.x);
  float overEye = smoothstep(LID_RADIUS + 0.088, LID_RADIUS + 0.008, lidPoint.z) * smoothstep(1.45, 1.05, abs(lidReachAcross)) * step(0.0, cos(lidPoint.x));
  float aboveUpperEdge = lidPoint.y - upperLidEdge(lidReachAcross);
  float belowLowerEdge = lowerLidEdge(lidReachAcross) - lidPoint.y;
  float onUpperLid = smoothstep(-0.02, 0.03, lidPoint.y - lidMiddle(lidReachAcross));

  float mottle = layeredNoise(vRest * 7.0);
  float fineMottle = softNoise(vRest * 46.0);`

export const LIP_READING_GLSL = /* glsl */ `
  float lips = lipMask(vRest);
  vec2 lipPlace = lipPlacement(vRest);
  float lipLines = softNoise(vec3(vRest.x * 95.0, vRest.y * 14.0, 3.0));`

export const INNER_RIM_GLSL = 'smoothstep(LID_RADIUS - 0.001, LID_RADIUS - 0.006, lidPoint.z) * overEye'
