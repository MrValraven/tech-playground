import { BackSide, Mesh, ShaderMaterial, SphereGeometry } from 'three'
import type { Texture } from 'three'
import { ambience } from '../../../alfama-tram/ambience'
import { cloudFunctions, lightsInTheSky } from './skyDomeShader'
import { ditherFunction, skyDeclarations, skyFunctions, skyUniforms } from './skyLight'

const DRAWN_AFTER_THE_CITY = 1000

const vertexShader = `
  varying vec3 direction;
  void main() {
    direction = position;
    vec4 place = projectionMatrix * vec4(mat3(viewMatrix) * position * 1000.0, 1.0);
    gl_Position = vec4(place.xy, place.w * 0.9999995, place.w);
  }`

const fragmentShader = `
  ${skyDeclarations}
  ${skyFunctions}
  ${ditherFunction}
  ${cloudFunctions}
  ${lightsInTheSky}
  varying vec3 direction;

  void main() {
    vec3 heading = normalize(direction);
    vec3 color = skyTowards(heading);
    vec4 clouds = cloudsIn(heading, color);
    color += starsIn(heading) * (1.0 - clouds.a);
    color += sunIn(heading) * (1.0 - clouds.a * 0.55);
    color = moonOver(color, heading, clouds.a);
    color = mix(color, clouds.rgb, clouds.a);
    gl_FragColor = vec4(ditheredLight(color), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

export function createSkyDome(noise: Texture) {
  const geometry = new SphereGeometry(1, 48, 32)
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: { ...skyUniforms, elapsed: ambience.elapsed, noise: { value: noise } },
    vertexShader,
    fragmentShader,
  })
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = DRAWN_AFTER_THE_CITY

  return {
    mesh,
    dispose() {
      geometry.dispose()
      material.dispose()
    },
  }
}
