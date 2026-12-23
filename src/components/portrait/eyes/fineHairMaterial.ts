import { Color, MeshPhysicalMaterial } from 'three'
import { POSE_GLSL, poseUniforms } from '../figure/pose'
import { hairUniforms } from '../hair/hairMotion'
import type { EyeShape } from '../sculpt/eyeShape'
import { createLidGlsl } from './lidGlsl'

const WIDEN_TO_PIXEL_GLSL = /* glsl */ `
  float viewDistance = -(modelViewMatrix * vec4(posedPoint(restPoint), 1.0)).z;
  float pixelReach = 0.6 * viewDistance / (0.5 * projectionMatrix[1][1] * drawingHeight);
  float widenedGirth = max(girth, pixelReach);
  vec3 transformed = posedPoint(restPoint + restNormal * (widenedGirth - girth));
  vCover = girth / widenedGirth;
  vTone = tone;
`

export interface FineHairColours {
  color: string
  tipColor: string
}

interface FineHairOptions extends FineHairColours {
  name: string
  eye: EyeShape
  isOnLid: boolean
  isAllAround?: boolean
}

const FACE_OUTWARD_GLSL = 'normalize(vec3(restPoint.x * 0.9, 0.12, 0.8))'
const HEAD_OUTWARD_GLSL = 'normalize(vec3(restPoint.x, restPoint.y * 0.55 + 0.12, restPoint.z + 0.05))'

export function createFineHairMaterial({ name, eye, color, tipColor, isOnLid, isAllAround = false }: FineHairOptions) {
  const material = new MeshPhysicalMaterial({ color, roughness: 0.85, specularIntensity: 0.08, transparent: true, depthWrite: false })
  const tip = { value: new Color(tipColor) }
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, poseUniforms, { tipColor: tip, drawingHeight: hairUniforms.drawingHeight })
    const placement = isOnLid
      ? `vec3 rootLid = toLidSpace(hairRoot);
  float mirror = position.x < 0.0 ? -1.0 : 1.0;
  float shift = lidShiftAt(rootLid);
  vec3 lidCentre = vec3(EYE_CENTRE.x * mirror, EYE_CENTRE.yz);
  vec3 restPoint = turnWithLid(position - lidCentre, rootLid.x, shift, mirror) + lidCentre;
  vec3 restNormal = turnWithLid(normal, rootLid.x, shift, mirror);`
      : 'vec3 restPoint = position;\nvec3 restNormal = normal;'
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\nattribute vec3 hairRoot;\nattribute float tone;\nattribute float girth;\nuniform float drawingHeight;\nvarying float vTone;\nvarying float vCover;\n${POSE_GLSL}\n${createLidGlsl(eye)}`,
      )
      .replace('#include <beginnormal_vertex>', `${placement}\nvec3 faceOutward = ${isAllAround ? HEAD_OUTWARD_GLSL : FACE_OUTWARD_GLSL};\nvec3 objectNormal = posedDirection(restPoint, normalize(faceOutward + restNormal * 0.3));`)
      .replace('#include <begin_vertex>', WIDEN_TO_PIXEL_GLSL)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vTone;\nvarying float vCover;\nuniform vec3 tipColor;')
      .replace('#include <map_fragment>', 'diffuseColor.rgb = mix(diffuseColor.rgb, tipColor, vTone);\ndiffuseColor.a *= vCover;')
  }
  material.customProgramCacheKey = () => `portrait-fine-hair-${name}-${isOnLid}-${isAllAround}`
  return material
}
