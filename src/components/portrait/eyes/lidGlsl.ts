import { glslDecimal } from '../figure/glslText'
import type { EyeShape } from '../sculpt/eyeShape'

export function createLidGlsl(eye: EyeShape) {
  return /* glsl */ `
uniform float blink;
uniform float lidFollow;

const vec3 EYE_CENTRE = vec3(${glslDecimal(eye.centreX)}, ${glslDecimal(eye.centreY)}, ${glslDecimal(eye.centreZ)});
const float EYE_RADIUS = ${glslDecimal(eye.radius)};
const float LID_RADIUS = ${glslDecimal(eye.radius + eye.lidThickness)};

vec3 toLidSpace(vec3 rest) {
  vec3 offset = vec3(abs(rest.x), rest.yz) - EYE_CENTRE;
  float reach = length(offset) + 1e-6;
  return vec3(atan(offset.x, offset.z), asin(clamp(offset.y / reach, -1.0, 1.0)), reach);
}

vec3 fromLidSpace(vec3 lidPoint, float mirror) {
  float level = cos(lidPoint.y) * lidPoint.z;
  vec3 offset = vec3(sin(lidPoint.x) * level, sin(lidPoint.y) * lidPoint.z, cos(lidPoint.x) * level);
  vec3 rest = offset + EYE_CENTRE;
  rest.x *= mirror;
  return rest;
}

float lidAcross(float azimuth) {
  return (azimuth - ${glslDecimal(eye.innerCorner)}) / ${glslDecimal(eye.outerCorner - eye.innerCorner)} * 2.0 - 1.0;
}

float lidMiddle(float across) {
  return ${glslDecimal(eye.tilt)} * across + ${glslDecimal(eye.lift)};
}

float cornerPower(float across, float outerPower) {
  return mix(${glslDecimal(eye.innerPower)}, outerPower, smoothstep(-1.0, -0.05, across));
}

float upperLidEdge(float across) {
  float skewed = across + ${glslDecimal(eye.upperSkew)} * (1.0 - across * across);
  return lidMiddle(across) + ${glslDecimal(eye.upperHeight)} * pow(clamp(1.0 - skewed * skewed, 0.0, 1.0), cornerPower(across, ${glslDecimal(eye.upperPower)}));
}

float lowerLidEdge(float across) {
  float skewed = across - ${glslDecimal(eye.lowerSkew)} * (1.0 - across * across);
  return lidMiddle(across) - ${glslDecimal(eye.lowerHeight)} * pow(clamp(1.0 - skewed * skewed, 0.0, 1.0), cornerPower(across, ${glslDecimal(eye.lowerPower)}));
}

float closedLidEdge(float across) {
  return mix(lowerLidEdge(across), lidMiddle(across), 0.12);
}

float upperLidDrop(float across) {
  float open = upperLidEdge(across);
  float travel = open - closedLidEdge(across);
  return clamp(blink + lidFollow * (1.0 - blink), -0.25, 1.0) * travel;
}

float lidShiftAt(vec3 lidPoint) {
  float across = lidAcross(lidPoint.x);
  float withinEye = smoothstep(1.35, 1.0, abs(across)) * step(-0.1, cos(lidPoint.x));
  float edge = upperLidEdge(across);
  float middle = lidMiddle(across);
  float upperShare = (1.0 - smoothstep(0.0, ${glslDecimal(eye.lidReach)}, lidPoint.y - edge)) * smoothstep(middle - 0.02, middle + 0.06, lidPoint.y);
  float lowerShare = smoothstep(-0.45, 0.0, lidPoint.y - lowerLidEdge(across)) * (1.0 - smoothstep(middle - 0.06, middle + 0.02, lidPoint.y));
  float nearEye = smoothstep(LID_RADIUS + 0.088, LID_RADIUS + 0.003, lidPoint.z);
  return withinEye * nearEye * (-upperShare * upperLidDrop(across) + lowerShare * 0.05 * blink);
}

vec3 turnWithLid(vec3 direction, float azimuth, float shift, float mirror) {
  vec3 axis = vec3(cos(azimuth), 0.0, -sin(azimuth) * mirror);
  float cosine = cos(-shift);
  float sine = sin(-shift);
  return direction * cosine + cross(axis, direction) * sine + axis * dot(axis, direction) * (1.0 - cosine);
}
`
}
