import { Color, MeshPhysicalMaterial, Vector3 } from 'three'
import { PALETTE } from './finishes'

const VERTEX_DECLARATIONS = `
attribute vec3 firstColor;
attribute vec3 secondColor;
attribute vec3 swirlShape;
uniform vec3 lightDirection;
varying vec3 vFirstColor;
varying vec3 vSecondColor;
varying vec3 vSwirlShape;
varying vec3 vBallPoint;
varying vec3 vBallSight;
varying vec3 vBallUp;
varying vec3 vBallLight;
`

const VERTEX_BODY = `
#include <begin_vertex>
vFirstColor = firstColor;
vSecondColor = secondColor;
vSwirlShape = swirlShape;
vBallPoint = normalize(position);
mat3 ballToWorld = mat3(modelMatrix) * mat3(instanceMatrix);
vec3 surfacePoint = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
vBallSight = (surfacePoint - cameraPosition) * ballToWorld;
vBallUp = vec3(0.0, 1.0, 0.0) * ballToWorld;
vBallLight = lightDirection * ballToWorld;
`

const FRAGMENT_DECLARATIONS = `
uniform vec3 skyColor;
uniform vec3 groundColor;
varying vec3 vFirstColor;
varying vec3 vSecondColor;
varying vec3 vSwirlShape;
varying vec3 vBallPoint;
varying vec3 vBallSight;
varying vec3 vBallUp;
varying vec3 vBallLight;

const int SWIRL_STEPS = 34;

vec4 catEyeAt(vec3 point) {
  float twist = point.y * vSwirlShape.x + vSwirlShape.y;
  float angle = atan(point.z, point.x) + twist;
  float reach = length(point.xz);
  float sector = angle / 6.2831853 * 3.0;
  float nearestVane = abs(fract(sector) - 0.5) * 2.0;
  float sideways = (1.0 - nearestVane) * reach * 1.05;
  float outline = 0.7 * sqrt(max(0.0, 1.0 - point.y * point.y * 1.35));
  float body = (1.0 - smoothstep(0.05, 0.13, sideways)) * (1.0 - smoothstep(outline - 0.08, outline, reach));
  float isSecond = step(0.5, fract((floor(sector + 0.5)) * 0.3334 + 0.1));
  vec3 paint = mix(vFirstColor, vSecondColor, smoothstep(0.24, 0.5, reach) * 0.85 * (0.4 + 0.6 * isSecond));
  return vec4(paint, body);
}

vec4 ribbonAt(vec3 point) {
  float reach = length(point.xz);
  float angle = atan(point.z, point.x) + point.y * vSwirlShape.x * 1.7 + vSwirlShape.y;
  float shell = 0.66 * sqrt(max(0.0, 1.0 - point.y * point.y * 1.1));
  float stripe = sin(angle * 4.0);
  float ribbon = smoothstep(0.1, 0.4, stripe) * (1.0 - smoothstep(0.03, 0.09, abs(reach - shell)));
  float core = 1.0 - smoothstep(0.1, 0.19, reach + abs(point.y) * 0.08);
  vec3 paint = mix(vFirstColor, vSecondColor, core);
  return vec4(paint, max(ribbon, core * step(abs(point.y), 0.86)));
}

vec3 lookThroughGlass() {
  vec3 outward = normalize(vBallPoint);
  vec3 sight = normalize(vBallSight);
  vec3 up = normalize(vBallUp);
  vec3 light = normalize(vBallLight);
  vec3 inside = refract(sight, outward, 0.66);
  float chord = max(0.0, -2.0 * dot(inside, outward));
  vec3 farPoint = outward + inside * chord;
  vec3 leaving = refract(inside, -farPoint, 1.5);
  if (dot(leaving, leaving) < 0.01) leaving = reflect(inside, -farPoint);

  vec3 tint = mix(vec3(1.0), vFirstColor, 0.2);
  float upward = smoothstep(-0.35, 0.45, dot(leaving, up));
  vec3 seen = mix(groundColor, skyColor, upward) * tint;
  float focus = pow(max(0.0, dot(normalize(leaving), light)), 5.0);
  seen += vec3(1.0, 0.97, 0.9) * focus * 0.85;

  float clearness = 1.0;
  vec3 painted = vec3(0.0);
  float stride = chord / float(SWIRL_STEPS);
  for (int index = 0; index < SWIRL_STEPS; index++) {
    vec3 point = outward + inside * stride * (float(index) + 0.5);
    vec4 swirl = vSwirlShape.z > 0.5 ? ribbonAt(point) : catEyeAt(point);
    float cover = 1.0 - pow(1.0 - swirl.a * 0.92, stride * 26.0);
    float shade = 0.62 + 0.5 * smoothstep(-0.7, 0.8, dot(point, light));
    painted += clearness * cover * swirl.rgb * shade;
    clearness *= 1.0 - cover;
  }
  float glancing = 1.0 - max(0.0, dot(-sight, outward));
  float rim = smoothstep(0.62, 1.0, glancing);
  vec3 body = painted + seen * clearness;
  float gather = pow(max(0.0, dot(outward, -light)), 2.5) * 0.42;
  body += mix(vec3(1.0), vFirstColor, 0.55) * gather;
  return mix(body, body * (0.3 + 0.35 * tint), rim * 0.75);
}
`

const LIGHT_DIRECTION = new Vector3(0.7, 1.6, 0.8).normalize()

export function createGlassMarbleMaterial() {
  const material = new MeshPhysicalMaterial({
    color: '#000000',
    roughness: 0.02,
    metalness: 0,
    ior: 1.5,
    clearcoat: 1,
    clearcoatRoughness: 0.01,
  })
  material.onBeforeCompile = shader => {
    shader.uniforms.lightDirection = { value: LIGHT_DIRECTION }
    shader.uniforms.skyColor = { value: new Color(PALETTE.sky).multiplyScalar(1.15) }
    shader.uniforms.groundColor = { value: new Color('#7d5a4c') }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX_DECLARATIONS}`)
      .replace('#include <begin_vertex>', VERTEX_BODY)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAGMENT_DECLARATIONS}`)
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += lookThroughGlass();'
      )
  }
  return material
}
