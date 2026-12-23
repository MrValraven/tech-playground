import { BufferAttribute, BufferGeometry, Color, Matrix3, Matrix4, Mesh, MeshStandardMaterial, SphereGeometry, Euler } from 'three'
import { NOISE_GLSL } from '../../../../../../components/portrait/figure/noiseGlsl'
import { catchLanternLight } from '../../../../alfama-tram/lanternLight'
import type { FacePlan } from '../plans/facePlan'
import { followHead, HEAD_SHADE_PARS, shadeOnHead } from '../skin/headLight'
import type { HeadUniforms } from '../skin/headLight'
import { smooth } from '../sculpt/forms'

const TOE_IN = 0.035
const CORNEA_RISE = 0.0055
const TUCKED_UNDER_LID = '0.014'

function buildEyeballs({ eye }: FacePlan) {
  const ball = new SphereGeometry(eye.radius, 32, 25).rotateX(Math.PI / 2)
  const irisAngle = Math.asin(eye.irisRadius / eye.radius)
  const source = ball.getAttribute('position')
  for (let index = 0; index < source.count; index++) {
    const fromAxis = Math.acos(Math.min(1, Math.max(-1, source.getZ(index) / eye.radius)))
    const share = Math.max(0, 1 - (fromAxis / (irisAngle * 1.15)) ** 2)
    const reach = 1 + (CORNEA_RISE * share * share * (3 - 2 * share)) / eye.radius
    source.setXYZ(index, source.getX(index) * reach, source.getY(index) * reach, source.getZ(index) * reach)
  }
  ball.computeVertexNormals()
  const count = source.count
  const points = new Float32Array(count * 6)
  const normals = new Float32Array(count * 6)
  const sides = new Float32Array(count * 2)
  const faces: number[] = []
  const ballFaces = ball.getIndex()?.array ?? []
  for (const half of [0, 1]) {
    points.set(source.array, half * count * 3)
    normals.set(ball.getAttribute('normal').array, half * count * 3)
    sides.fill(half === 0 ? 1 : -1, half * count, (half + 1) * count)
    for (const face of ballFaces) faces.push(face + half * count)
  }
  ball.dispose()
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(points, 3))
  geometry.setAttribute('normal', new BufferAttribute(normals, 3))
  geometry.setAttribute('eyeSide', new BufferAttribute(sides, 1))
  geometry.setIndex(faces)
  return geometry
}

const FRAGMENT_PARS = `
varying vec3 onEye;
varying vec3 viewFromEye;
varying float whichEye;
uniform vec3 irisInner;
uniform vec3 irisOuter;
uniform vec3 eyeCentre;
uniform vec4 lidShape;
uniform vec2 lidLean;
uniform vec2 lidsClosed;
uniform float irisReach;
uniform float wetShare;
${NOISE_GLSL}
${HEAD_SHADE_PARS}
float lidArch(float across, float shift) {
  float leaned = across + shift * (1.0 - across * across);
  return pow(clamp(1.0 - pow(abs(leaned), 2.15), 0.0, 1.0), 0.82);
}
vec2 lidGaps(vec3 spot) {
  float across = (abs(spot.x) - eyeCentre.x) / lidShape.x;
  float corner = eyeCentre.y + lidLean.x * clamp(across, -1.2, 1.2);
  float upper = corner + lidShape.y * lidArch(across, lidLean.y);
  float lower = corner - lidShape.z * lidArch(across, -0.16);
  float closed = mix(lower, upper, 0.14);
  return vec2(mix(upper, closed, lidsClosed.x) - spot.y, spot.y - mix(lower, closed, lidsClosed.y));
}
float glint(vec3 bounce, vec3 toward, vec2 size, float softness) {
  vec3 rightward = normalize(cross(vec3(0.0, 1.0, 0.0), toward));
  vec3 upward = cross(toward, rightward);
  vec2 place = vec2(dot(bounce, rightward), dot(bounce, upward)) / max(dot(bounce, toward), 0.05);
  vec2 edge = abs(place) - size;
  float reach = length(max(edge, 0.0)) + min(max(edge.x, edge.y), 0.0) - softness;
  return (1.0 - smoothstep(-softness, softness, reach)) * step(0.0, dot(bounce, toward));
}`

const EYE_TONE = `#include <color_fragment>
vec2 gaps = lidGaps(headSpot);
if (min(gaps.x, gaps.y) < -${TUCKED_UNDER_LID}) discard;
vec3 eyeDirection = normalize(onEye);
vec3 viewInEye = normalize(viewFromEye);
vec2 place = eyeDirection.xy / irisReach;
float inIris = 1.0 - smoothstep(0.93, 1.05, length(place));
vec2 sunken = place - viewInEye.xy / max(viewInEye.z, 0.4) * 0.17 * inIris * (1.0 - dot(place, place) * 0.7);
float reach = length(sunken);
float turn = atan(sunken.y, sunken.x);
vec2 around = vec2(cos(turn), sin(turn));
float fibres = softNoise(vec3(around * 9.0, reach * 1.4 + whichEye * 5.0)) * 0.6 + softNoise(vec3(around * 24.0, reach * 2.2)) * 0.4;
vec3 irisTone = mix(irisInner, irisOuter, smoothstep(0.35, 0.92, reach + (fibres - 0.5) * 0.3));
irisTone *= 0.62 + 0.8 * fibres;
irisTone += irisInner * 0.5 * exp(-pow((reach - 0.5) / 0.09, 2.0)) * fibres;
float cupped = clamp(0.62 - sunken.y * 0.75, 0.0, 1.4);
irisTone *= 0.55 + 0.95 * cupped * cupped;
irisTone *= 1.0 - 0.82 * smoothstep(0.78, 0.99, reach);
irisTone = mix(irisTone, vec3(0.006, 0.004, 0.004), 1.0 - smoothstep(0.37, 0.43, reach));
float towardCorner = smoothstep(0.35, 1.0, abs(abs(headSpot.x) - eyeCentre.x) / lidShape.x);
float innerCorner = smoothstep(0.62, 0.98, (eyeCentre.x - abs(headSpot.x)) / lidShape.x);
vec3 white = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.93, 0.78, 0.7), towardCorner * 0.6);
white = mix(white, vec3(0.62, 0.24, 0.2), innerCorner * 0.85);
white *= mix(1.0, 0.66, smoothstep(1.35, 2.3, length(place)));
float ring = smoothstep(1.16, 0.98, length(place)) * 0.3;
diffuseColor.rgb = mix(white * (1.0 - ring), irisTone, inIris);
float lidShade = mix(0.24, 1.0, smoothstep(-0.004, 0.03, gaps.x)) * mix(0.55, 1.0, smoothstep(-0.002, 0.014, gaps.y));
lidShade *= mix(1.0, 0.6, towardCorner * towardCorner);
vec3 lidTint = pow(vec3(lidShade), vec3(0.85, 1.05, 1.1));`

const EYE_DIRECT = `#include <lights_physical_pars_fragment>
void RE_Direct_Eye(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
  IncidentLight softened = directLight;
  softened.color *= mix(0.22, 1.0, headShade(directLight.direction));
  RE_Direct_Physical(softened, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
}
#undef RE_Direct
#define RE_Direct RE_Direct_Eye`

const EYE_LIGHT = `#include <lights_fragment_end>
reflectedLight.directDiffuse *= lidTint;
reflectedLight.indirectDiffuse *= lidTint;
reflectedLight.indirectSpecular *= lidShade * 0.7;
reflectedLight.directSpecular = min(reflectedLight.directSpecular * lidShade, vec3(3.0));
vec3 bounce = reflect(-normalize(vViewPosition), normal);
float received = dot((reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) / max(material.diffuseColor, vec3(0.02)), vec3(0.3333));
float sparkle = glint(bounce, normalize(vec3(-0.42, 0.62, 0.72)), vec2(0.1, 0.13), 0.05) + 0.28 * glint(bounce, normalize(vec3(0.42, -0.4, 0.8)), vec2(0.05, 0.03), 0.07);
totalEmissiveRadiance += vec3(1.0, 0.95, 0.87) * sparkle * (0.22 + received * 1.5) * (1.0 + wetShare * 0.7) * smoothstep(0.0, 0.007, min(gaps.x, gaps.y)) * smoothstep(1.5, 1.0, length(place));
float tearLine = smoothstep(0.0, 0.0015, gaps.y) * smoothstep(0.0085, 0.004, gaps.y + 0.0025 * softNoise(headSpot * 60.0)) * wetShare;
float tearGleam = 0.14 + 0.86 * smoothstep(0.42, 0.75, softNoise(vec3(headSpot.x * 34.0, 2.0, 4.0)));
totalEmissiveRadiance += vec3(1.0, 0.96, 0.9) * tearLine * tearGleam * (0.05 + received * 1.15) * smoothstep(0.0, 0.006, gaps.x);
totalEmissiveRadiance += diffuseColor.rgb * inIris * wetShare * received * 0.35;`

export function createEyeballs(plan: FacePlan, uniforms: HeadUniforms) {
  const { eye, tones } = plan
  const material = new MeshStandardMaterial({ color: tones.eyeWhite, roughness: 0.16, envMapIntensity: 0.8 })
  const turns = { value: [new Matrix3(), new Matrix3()] }
  const own = {
    eyeTurns: turns,
    eyeCentre: { value: [eye.x, eye.y, eye.z] },
    irisInner: { value: new Color(tones.irisInner) },
    irisOuter: { value: new Color(tones.irisOuter) },
    irisReach: { value: eye.irisRadius / eye.radius },
    lidShape: { value: [eye.halfWidth, eye.upperHeight, eye.lowerHeight, 0] },
    lidLean: { value: [eye.tilt, eye.peakShift] },
    lidsClosed: uniforms.lidsClosed,
    wetShare: uniforms.wetShare,
  }
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, own)
    shadeOnHead(shader, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float eyeSide;\nuniform mat3 eyeTurns[2];\nuniform vec3 eyeCentre;\nuniform mat3 headFromView;\nvarying vec3 onEye;\nvarying vec3 viewFromEye;\nvarying float whichEye;'
      )
      .replace('#include <beginnormal_vertex>', 'mat3 eyeTurn = eyeSide > 0.0 ? eyeTurns[0] : eyeTurns[1];\nvec3 objectNormal = eyeTurn * normal;')
      .replace('#include <begin_vertex>', 'vec3 transformed = eyeTurn * position + vec3(eyeCentre.x * eyeSide, eyeCentre.yz);')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nonEye = position;\nwhichEye = eyeSide;\nviewFromEye = transpose(eyeTurn) * (headFromView * vViewPosition);')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${FRAGMENT_PARS}`)
      .replace('#include <color_fragment>', EYE_TONE)
      .replace('#include <lights_physical_pars_fragment>', EYE_DIRECT)
      .replace('#include <lights_fragment_end>', EYE_LIGHT)
  }
  catchLanternLight(material)
  const mesh = new Mesh(buildEyeballs(plan), material)
  mesh.receiveShadow = true
  mesh.frustumCulled = false
  followHead(mesh, uniforms)
  const turn = new Matrix4()
  const angles = new Euler(0, 0, 0, 'YXZ')
  const aim = (wantedYaw: number, pitch: number) => {
    const yaw = wantedYaw * (1 - 0.16 * smooth(0.25, 0.62, Math.abs(wantedYaw)))
    turns.value.forEach((matrix, index) => matrix.setFromMatrix4(turn.makeRotationFromEuler(angles.set(pitch, yaw + (index === 0 ? -TOE_IN : TOE_IN), 0))))
  }
  aim(0, 0)
  return {
    mesh,
    aim,
    dispose() {
      mesh.geometry.dispose()
      material.dispose()
    },
  }
}
