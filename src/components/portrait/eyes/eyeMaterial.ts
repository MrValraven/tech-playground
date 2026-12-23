import { Color, MeshPhysicalMaterial, Vector3 } from 'three'
import { NOISE_GLSL } from '../figure/noiseGlsl'
import { POSE_GLSL, poseUniforms } from '../figure/pose'
import { glslDecimal } from '../figure/glslText'
import { irisAngle } from '../sculpt/eyeShape'
import type { EyeShape } from '../sculpt/eyeShape'
import { createLidGlsl } from './lidGlsl'

const createEyeColorGlsl = (eye: EyeShape) => /* glsl */ `
  vec3 onEye = normalize(vEyePoint);
  vec3 lookIntoEye = normalize(vEyeView);
  float fromAxis = acos(clamp(onEye.z, -1.0, 1.0));
  float irisEdge = ${glslDecimal(irisAngle(eye))};
  vec2 surfacePlace = onEye.xy / sin(irisEdge);
  float corneaShare = 1.0 - smoothstep(0.8, 1.02, length(surfacePlace));
  vec2 sunken = surfacePlace - lookIntoEye.xy / max(lookIntoEye.z, 0.35) * 0.2 * corneaShare * (1.0 - dot(surfacePlace, surfacePlace) * 0.6);
  float irisReach = length(sunken);
  float irisTurn = atan(sunken.y, sunken.x);
  vec2 around = vec2(cos(irisTurn), sin(irisTurn));
  float fibres = softNoise(vec3(around * 13.0, irisReach * 1.6 + eyeSeed)) * 0.55 + softNoise(vec3(around * 30.0, irisReach * 2.4 + eyeSeed)) * 0.45;
  float ruffle = softNoise(vec3(around * 6.0, eyeSeed + 4.0));
  float pupilReach = 0.36 + 0.012 * ruffle;
  float collarette = bumpOf(irisReach, 0.56 + 0.05 * (ruffle - 0.5), 0.1);
  vec3 irisTone = mix(irisInner, irisOuter, smoothstep(0.42, 0.86, irisReach + (fibres - 0.5) * 0.22));
  irisTone *= 0.5 + 1.15 * smoothstep(0.2, 0.8, fibres);
  irisTone += irisInner * collarette * 0.45;
  float innerGlow = clamp(dot(sunken, normalize(vec2(0.55, -0.75))) * 0.5 + 0.55, 0.0, 1.2);
  irisTone *= 0.62 + 0.95 * innerGlow * innerGlow;
  irisTone *= 1.0 - 0.86 * smoothstep(0.8, 1.0, irisReach);
  irisTone = mix(irisTone, vec3(0.004, 0.003, 0.004), 1.0 - smoothstep(pupilReach - 0.03, pupilReach + 0.025, irisReach));
  float whiteShare = smoothstep(0.95, 1.1, length(surfacePlace));
  float redness = smoothstep(0.55, 1.15, abs(atan(onEye.x, onEye.z)));
  float vesselField = layeredNoise(vec3(onEye.xy * 9.0, 2.0 + eyeSeed));
  float vessels = exp(-abs(vesselField - 0.5) * 60.0) * redness;
  vec3 white = mix(diffuseColor.rgb, vec3(0.78, 0.42, 0.36), redness * 0.32 + vessels * 0.22);
  diffuseColor.rgb = mix(irisTone, white, whiteShare);

  vec3 lidPlace = toLidSpace(vRestPoint);
  float lidReachAcross = lidAcross(lidPlace.x);
  float upperGap = upperLidEdge(lidReachAcross) - upperLidDrop(lidReachAcross) - lidPlace.y;
  float lowerGap = lidPlace.y - lowerLidEdge(lidReachAcross);
  float cornerGap = 1.0 - abs(lidReachAcross);
  float lidShade = mix(0.08, 1.0, smoothstep(-0.02, 0.36, upperGap));
  lidShade *= mix(0.5, 1.0, smoothstep(-0.02, 0.16, lowerGap)) * mix(0.32, 1.0, smoothstep(0.0, 0.5, cornerGap));
  diffuseColor.rgb *= mix(vec3(lidShade), vec3(1.0), vec3(0.1, 0.0, 0.0) * lidShade);
`

const EYE_CATCHLIGHT_GLSL = /* glsl */ `
  vec3 mirrored = reflect(-normalize(vViewPosition), clearcoatNormal);
  vec3 keyInView = normalize((viewMatrix * vec4(catchlightDirection, 0.0)).xyz);
  vec3 keyRight = normalize(cross(vec3(0.0, 1.0, 0.0), keyInView));
  vec3 keyUp = cross(keyInView, keyRight);
  vec2 windowPlace = vec2(dot(mirrored, keyRight), dot(mirrored, keyUp)) / max(dot(mirrored, keyInView), 0.05);
  vec2 windowEdge = abs(windowPlace) - vec2(0.13, 0.19);
  float windowReach = length(max(windowEdge, 0.0)) + min(max(windowEdge.x, windowEdge.y), 0.0) - 0.04;
  float windowLight = (1.0 - smoothstep(-0.02, 0.03, windowReach)) * step(0.0, dot(mirrored, keyInView));
  outgoingLight += catchlightColor * windowLight * smoothstep(0.02, 0.14, upperGap) * mix(0.35, 1.0, corneaShare);
`

export const catchlightUniforms = {
  catchlightDirection: { value: new Vector3(-0.5, 0.55, 0.8).normalize() },
  catchlightColor: { value: new Color('#fff3e4').multiplyScalar(2.6) },
}

export interface IrisColours {
  inner: string
  outer: string
}

interface EyeMaterialOptions {
  name: string
  eye: EyeShape
  iris: IrisColours
  seed: number
}

export function createEyeMaterial({ name, eye, iris, seed }: EyeMaterialOptions) {
  const material = new MeshPhysicalMaterial({
    color: '#d3c7bd',
    roughness: 0.42,
    specularIntensity: 0.25,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
  })
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, poseUniforms, catchlightUniforms, {
      irisInner: { value: new Color(iris.inner) },
      irisOuter: { value: new Color(iris.outer) },
      eyeSeed: { value: seed },
    })
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vEyePoint;\nvarying vec3 vEyeView;\nvarying vec3 vRestPoint;\n${POSE_GLSL}`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `mat3 gaze = mat3(modelMatrix);
  vec3 restPoint = (modelMatrix * vec4(position, 1.0)).xyz;
  vec3 worldNormal = posedDirection(restPoint, gaze * normal);
  vec3 objectNormal = transpose(gaze) * worldNormal;`,
      )
      .replace(
        '#include <begin_vertex>',
        `vec3 worldPlace = posedPoint(restPoint);
  vec3 transformed = transpose(gaze) * (worldPlace - modelMatrix[3].xyz);
  vRestPoint = restPoint;
  vEyePoint = position;
  vec4 headTurn = headTurnAt(restPoint);
  vEyeView = transpose(gaze) * turnedBy(vec4(-headTurn.xyz, headTurn.w), cameraPosition - worldPlace);`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vEyePoint;
varying vec3 vEyeView;
varying vec3 vRestPoint;
uniform vec3 irisInner;
uniform vec3 irisOuter;
uniform float eyeSeed;
uniform vec3 catchlightDirection;
uniform vec3 catchlightColor;
float bumpOf(float value, float centre, float width) {
  float reach = (value - centre) / width;
  return exp(-reach * reach);
}
${NOISE_GLSL}
${createLidGlsl(eye)}`,
      )
      .replace('#include <map_fragment>', createEyeColorGlsl(eye))
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
  clearcoatSpecularIndirect *= lidShade * lidShade;
  reflectedLight.indirectSpecular *= lidShade;`,
      )
      .replace('#include <opaque_fragment>', `${EYE_CATCHLIGHT_GLSL}\n#include <opaque_fragment>`)
  }
  material.customProgramCacheKey = () => `portrait-eye-${name}`
  return material
}
