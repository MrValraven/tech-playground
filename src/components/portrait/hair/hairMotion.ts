import { Quaternion } from 'three'
import { NECK_PIVOT, poseUniforms } from '../figure/pose'

export const hairUniforms = {
  trailingQuaternion: { value: new Quaternion() },
  drawingHeight: { value: 1000 },
  strandDetail: { value: 1 },
}

const FULL_DETAIL_DISTANCE = 7
const LEAST_DETAIL = 0.56

export function chooseStrandDetail(distance: number, fieldOfView: number) {
  const apparentDistance = distance * Math.tan((fieldOfView * Math.PI) / 360) * 4
  hairUniforms.strandDetail.value = Math.min(Math.max(FULL_DETAIL_DISTANCE / apparentDistance, LEAST_DETAIL), 1)
}

const FOLLOW_RATE = 3.4

export function trailHead(elapsed: number) {
  const share = 1 - Math.exp(-FOLLOW_RATE * Math.min(elapsed, 0.05))
  hairUniforms.trailingQuaternion.value.slerp(poseUniforms.headQuaternion.value, share)
}

export const HAIR_POSE_GLSL = /* glsl */ `
uniform vec4 trailingQuaternion;

vec4 hairTurnAt(vec3 rest, float looseness) {
  vec4 followed = normalize(mix(headQuaternion, trailingQuaternion, smoothstep(0.0, 0.12, looseness)));
  return normalize(mix(vec4(0.0, 0.0, 0.0, 1.0), followed, headShareAt(rest)));
}

vec3 posedHairPoint(vec3 rest, vec4 turn, float looseness, vec3 outward, float phase) {
  vec3 pivot = vec3(${NECK_PIVOT.map(value => value.toFixed(3)).join(', ')});
  vec3 sway = breezeAt(rest, phase) * looseness;
  sway -= outward * min(dot(sway, outward), 0.0) * 0.92;
  return turnedBy(turn, rest - pivot) + pivot + breathAt(rest) + sway;
}
`
