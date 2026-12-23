import { BufferAttribute, BufferGeometry, DoubleSide, MeshStandardMaterial } from 'three'
import { placeJewelVertices } from '../../../../components/portrait/jewellery/placementShaders'
import { catchlightUniforms } from '../../../../components/portrait/eyes/eyeMaterial'
import type { LensMesh } from './lensMeshes'

export function createLensGeometry({ points, normals, backNormals, place, indices }: LensMesh) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(points, 3))
  geometry.setAttribute('normal', new BufferAttribute(normals, 3))
  geometry.setAttribute('backNormal', new BufferAttribute(backNormals, 3))
  geometry.setAttribute('lensPlace', new BufferAttribute(place, 3))
  geometry.setIndex(new BufferAttribute(indices, 1))
  return geometry
}

const LENS_VERTEX_PARS_GLSL = /* glsl */ `
attribute vec3 backNormal;
attribute vec3 lensPlace;
varying vec3 vBackNormal;
varying vec3 vLensPlace;
`

const LENS_VERTEX_GLSL = /* glsl */ `
  vBackNormal = normalMatrix * posedDirection(restCentre, backNormal);
  vLensPlace = lensPlace;
`

const LENS_PARS_GLSL = /* glsl */ `
varying vec3 vBackNormal;
varying vec3 vLensPlace;
uniform vec3 catchlightColor;

const vec3 WINDOW_PLACE = vec3(-0.6, -0.17, 0.782);

float paneSpan(float value, float low, float high, float softness) {
  return smoothstep(low - softness, low + softness, value) * smoothstep(high + softness, high - softness, value);
}

float windowPanes(vec3 direction) {
  vec3 forward = normalize(WINDOW_PLACE);
  vec3 sideways = normalize(cross(vec3(0.0, 1.0, 0.0), forward));
  vec3 upward = cross(forward, sideways);
  float ahead = dot(direction, forward);
  if (ahead < 0.2) return 0.0;
  float across = dot(direction, sideways) / ahead;
  float up = dot(direction, upward) / ahead;
  float softness = 0.007 + fwidth(across) + fwidth(up);
  float columns = paneSpan(across, -0.105, -0.009, softness) + paneSpan(across, 0.009, 0.105, softness);
  float rows = paneSpan(up, -0.115, -0.01, softness) + paneSpan(up, 0.01, 0.125, softness);
  return columns * rows * mix(0.45, 1.0, smoothstep(-0.115, 0.125, up));
}
`

const LENS_REFLECTION_GLSL = /* glsl */ `
  #include <lights_fragment_end>
  vec3 lensColor = vec3(0.0);
  float lensCover = 0.0;
  #ifdef USE_ENVMAP
    vec3 frontNormal = geometryNormal;
    vec3 rearNormal = normalize(vBackNormal) * faceDirection;
    float facing = clamp(dot(frontNormal, geometryViewDir), 0.0, 1.0);
    float grazing = pow(1.0 - facing, 5.0);
    if (vLensPlace.z > 1.5) {
      vec3 shine = getIBLRadiance(geometryViewDir, frontNormal, 0.16);
      float edge = pow(1.0 - facing, 1.7);
      lensColor = vec3(0.3, 0.285, 0.27) * (0.35 + 1.2 * edge) + shine * (0.12 + 0.5 * edge);
      lensCover = 0.24 + 0.4 * edge;
    } else {
      vec3 frontShine = getIBLRadiance(geometryViewDir, frontNormal, 0.05);
      vec3 rearShine = getIBLRadiance(geometryViewDir, rearNormal, 0.09);
      vec3 frontWay = transformDirectionByInverseViewMatrix(reflect(-geometryViewDir, frontNormal), viewMatrix);
      vec3 rearWay = transformDirectionByInverseViewMatrix(reflect(-geometryViewDir, rearNormal), viewMatrix);
      float drift = clamp((1.0 - facing) * 1.5 + 0.16 * vLensPlace.x - 0.1 * vLensPlace.y, 0.0, 1.0);
      vec3 coating = mix(vec3(0.32, 0.14, 1.0), vec3(0.14, 0.85, 0.5), smoothstep(0.16, 0.7, drift));
      float haze = smoothstep(-0.56, -0.14, frontWay.y) * smoothstep(1.0, 0.45, abs(frontWay.x));
      lensColor = frontShine * mix(coating * 0.06, vec3(1.0), grazing) + rearShine * mix(coating.brg * 0.022, vec3(0.5), grazing);
      lensColor += catchlightColor * coating * haze * 0.02;
      lensColor += catchlightColor * (windowPanes(frontWay) * (0.05 * coating + 0.13) + windowPanes(rearWay) * 0.03 * coating.brg);
      float rimEdge = smoothstep(0.95, 1.0, vLensPlace.z);
      lensColor += frontShine * rimEdge * vec3(0.12, 0.15, 0.14);
      lensCover = 0.04 + 0.15 * haze + 0.5 * grazing + 0.16 * rimEdge;
    }
  #endif
`

const LENS_OUTPUT_GLSL = /* glsl */ `
  gl_FragColor = vec4(1.0 - exp(-lensColor), min(lensCover, 0.9));
`

export function createLensMaterial() {
  const material = new MeshStandardMaterial({
    color: '#000000',
    roughness: 0.05,
    metalness: 0,
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    toneMapped: false,
    side: DoubleSide,
  })
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, catchlightUniforms)
    placeJewelVertices(shader, { placement: 'worn', isLit: true, parsGlsl: LENS_VERTEX_PARS_GLSL, mainGlsl: LENS_VERTEX_GLSL })
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${LENS_PARS_GLSL}`)
      .replace('#include <lights_fragment_end>', LENS_REFLECTION_GLSL)
      .replace('#include <opaque_fragment>', LENS_OUTPUT_GLSL)
      .replace('#include <colorspace_fragment>', '')
      .replace('#include <premultiplied_alpha_fragment>', '')
  }
  material.customProgramCacheKey = () => 'self-portrait-lens'
  return material
}
