import { Matrix4, Quaternion, Vector3 } from 'three'
import { smoothstep } from '../sculpt/fieldMath'

export const NECK_PIVOT = [0, -1.3, -0.3] as const

export const poseUniforms = {
  headQuaternion: { value: new Quaternion() },
  breath: { value: 0 },
  blink: { value: 0 },
  lidFollow: { value: 0 },
}

export const POSE_GLSL = /* glsl */ `
uniform vec4 headQuaternion;
uniform float breath;

vec3 turnedBy(vec4 turn, vec3 direction) {
  return direction + 2.0 * cross(turn.xyz, cross(turn.xyz, direction) + turn.w * direction);
}

float headShareAt(vec3 rest) {
  return smoothstep(-1.95, -0.95, rest.y + 0.3 * max(rest.z, 0.0));
}

vec4 headTurnAt(vec3 rest) {
  return normalize(mix(vec4(0.0, 0.0, 0.0, 1.0), headQuaternion, headShareAt(rest)));
}

vec3 breathAt(vec3 rest) {
  float chest = exp(-pow((rest.y + 3.3) / 0.95, 2.0)) * smoothstep(-0.5, 0.5, rest.z);
  float lift = smoothstep(-5.2, -2.4, rest.y);
  return breath * vec3(0.0, 0.028 * lift, 0.045 * chest);
}

vec3 posedPoint(vec3 rest) {
  vec3 pivot = vec3(${NECK_PIVOT.map(value => value.toFixed(3)).join(', ')});
  return turnedBy(headTurnAt(rest), rest - pivot) + pivot + breathAt(rest);
}

vec3 posedDirection(vec3 rest, vec3 direction) {
  return turnedBy(headTurnAt(rest), direction);
}
`

const restTurn = new Quaternion()
const pivotPoint = new Vector3(...NECK_PIVOT)
const pivotStep = new Matrix4()

export function headShareAt(y: number, z: number) {
  return smoothstep(-1.95, -0.95, y + 0.3 * Math.max(z, 0))
}

export function poseMatrixAt(restY: number, restZ: number, target: Matrix4) {
  const breath = poseUniforms.breath.value
  const chest = Math.exp(-(((restY + 3.3) / 0.95) ** 2)) * smoothstep(-0.5, 0.5, restZ)
  restTurn.identity().slerp(poseUniforms.headQuaternion.value, headShareAt(restY, restZ))
  target.makeRotationFromQuaternion(restTurn)
  pivotStep.makeTranslation(-pivotPoint.x, -pivotPoint.y, -pivotPoint.z)
  target.multiply(pivotStep)
  target.elements[12] += pivotPoint.x
  target.elements[13] += pivotPoint.y + breath * 0.028 * smoothstep(-5.2, -2.4, restY)
  target.elements[14] += pivotPoint.z + breath * 0.045 * chest
  return target
}
