import { BREEZE_GLSL } from '../figure/breeze'
import { POSE_GLSL } from '../figure/pose'
import { HAIR_POSE_GLSL } from './hairMotion'
import { STRANDS_PER_ROW } from './strandSet'

export const STRAND_VERTEX_PARS_GLSL = /* glsl */ `
uniform highp sampler2D strandPlaces;
uniform highp sampler2D strandShades;
uniform int pointsPerStrand;
uniform float drawingHeight;
uniform float strandDetail;
uniform float strandCount;
uniform float strandRootSpan;
#ifdef CASTS_STRAND_SHADOW
const float SHADOW_WIDTH_SCALE = 12.0;
#endif
attribute vec4 strandLook;
${POSE_GLSL}
${BREEZE_GLSL}
${HAIR_POSE_GLSL}

ivec2 strandTexel(int point) {
  int strand = gl_InstanceID;
  return ivec2((strand % ${STRANDS_PER_ROW}) * pointsPerStrand + point, strand / ${STRANDS_PER_ROW});
}
`

export const STRAND_PLACEMENT_GLSL = /* glsl */ `
  int strandPoint = int(position.x + 0.5);
  vec4 strandPlace = texelFetch(strandPlaces, strandTexel(strandPoint), 0);
  vec4 strandShade = texelFetch(strandShades, strandTexel(strandPoint), 0);
  vec3 strandBefore = texelFetch(strandPlaces, strandTexel(max(strandPoint - 1, 0)), 0).xyz;
  vec3 strandAfter = texelFetch(strandPlaces, strandTexel(min(strandPoint + 1, pointsPerStrand - 1)), 0).xyz;
  float strandShare = position.x / float(pointsPerStrand - 1);
  vec3 strandBent = strandShade.xyz * 2.0 - 1.0;
  vec3 strandOutward = normalize(strandBent + vec3(0.0, 0.001, 0.0));
  vec4 strandTurn = hairTurnAt(strandPlace.xyz, strandPlace.w);
  vec3 strandAlong = turnedBy(strandTurn, normalize(strandAfter - strandBefore));
`

export const STRAND_BEGIN_GLSL = /* glsl */ `
  vec3 transformed = posedHairPoint(strandPlace.xyz, strandTurn, strandPlace.w, strandOutward, strandLook.z);
`

export const STRAND_PROJECT_GLSL = /* glsl */ `
  vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
  vec3 strandAlongView = normalize(mat3(modelViewMatrix) * strandAlong);
  vec3 strandAcross = cross(strandAlongView, normalize(-mvPosition.xyz));
  float strandBroadside = length(strandAcross);
  strandAcross /= max(strandBroadside, 0.001);
  float strandTaper = mix(0.35, 1.0, smoothstep(0.0, strandRootSpan * 2.0, strandShare)) * mix(1.0, 0.16, smoothstep(0.72, 1.0, strandShare));
#ifdef CASTS_STRAND_SHADOW
  float strandWidth = max(strandLook.y, 0.0) * mix(SHADOW_WIDTH_SCALE, 3.0, smoothstep(0.55, 0.95, strandShare));
#else
  float strandRank = float(gl_InstanceID) / strandCount;
  float strandPresence = strandDetail > 0.999 ? 1.0 : smoothstep(strandDetail, strandDetail - 0.1, strandRank);
  float strandWidth = abs(strandLook.y) * strandPresence * pow(strandDetail, -0.75) * mix(0.5, 1.0, smoothstep(0.05, 0.6, strandBroadside));
#endif
  float strandHalfWidth = 0.5 * strandWidth * strandTaper;
  float pixelHalfWidth = -mvPosition.z / (projectionMatrix[1][1] * drawingHeight);
#ifdef BLENDS_STRANDS
  float thinnestShare = 1.1;
#else
  float thinnestShare = mix(0.9, 0.45, smoothstep(0.7, 1.0, strandShare));
#endif
  float drawnHalfWidth = max(strandHalfWidth, thinnestShare * pixelHalfWidth * step(0.0001, strandHalfWidth));
  float strandCoverage = strandHalfWidth / max(drawnHalfWidth, 0.00001);
  mvPosition.xyz += strandAcross * position.y * drawnHalfWidth;
  gl_Position = projectionMatrix * mvPosition;
`
