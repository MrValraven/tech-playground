import {
  AddEquation,
  CustomBlending,
  DoubleSide,
  Matrix4,
  MultiplyBlending,
  NoBlending,
  OneFactor,
  ShaderMaterial,
  Vector3,
} from 'three'
import type { IUniform, Texture } from 'three'
import { BREEZE_GLSL } from './breezeGlsl'
import { LIGHT_GLSL } from './lightGlsl'
import { PANEL_EDGE_GLSL } from './panelEdgeGlsl'
import { BLOOM_GLSL, PETAL_GLSL } from './petalGlsl'

export const OCCLUSION_TABLE_WIDTH = 1024
export const SHADOW_SPAN = 9

export interface SharedUniforms {
  [uniform: string]: IUniform
  petalTable: IUniform<Texture | null>
  bloomTable: IUniform<Texture | null>
  occlusionTable: IUniform<Texture | null>
  budOcclusionTable: IUniform<Texture | null>
  noiseTable: IUniform<Texture | null>
  cardFace: IUniform<Texture | null>
  shadowDepth: IUniform<Texture | null>
  turn: IUniform<Matrix4>
  shadowMatrix: IUniform<Matrix4>
  keyDirection: IUniform<Vector3>
  keyColour: IUniform<Vector3>
  shadowSoftness: IUniform<number>
  occlusionShare: IUniform<number>
  breezePhase: IUniform<number>
  breezeStrength: IUniform<number>
}

export function createSharedUniforms(): SharedUniforms {
  return {
    petalTable: { value: null },
    bloomTable: { value: null },
    occlusionTable: { value: null },
    budOcclusionTable: { value: null },
    noiseTable: { value: null },
    cardFace: { value: null },
    shadowDepth: { value: null },
    turn: { value: new Matrix4() },
    shadowMatrix: { value: new Matrix4() },
    keyDirection: { value: new Vector3(-0.62, 0.74, 0.34).normalize() },
    keyColour: { value: new Vector3(2.0, 1.74, 1.42) },
    shadowSoftness: { value: 0.0042 },
    occlusionShare: { value: 0 },
    breezePhase: { value: 0 },
    breezeStrength: { value: 1 },
  }
}

const PETAL_PLACEMENT_GLSL = `
${BLOOM_GLSL}
${PETAL_GLSL}
${BREEZE_GLSL}
uniform mat4 turn;
attribute float petalIndex;
attribute float petalOrder;
uniform int bakeStart;
uniform int bakeStride;

struct Placed {
  vec3 point;
  vec3 casting;
  vec3 normal;
  vec2 uv;
  Petal petal;
  float attached;
};

Placed placeVertex() {
  Placed placed;
  int index = int(petalIndex + 0.5);
  int bloom = int(petalTexel(index, 0).w + 0.5);
  vec4 mood = texelFetch(bloomTable, ivec2(3, bloom), 0);
  placed.petal = readPetal(index, mood);
  placed.uv = position.xy;
  vec3 surface;
  vec3 normal;
  petalSurface(placed.petal, position.xy, surface, normal);
  mat4 stand = bloomMatrix(bloom);
  vec3 rest = (stand * vec4(surface, 1.0)).xyz;
  rest += breezeOffset(rest) * mood.w;
  placed.point = (turn * vec4(rest, 1.0)).xyz;
  placed.casting = placed.point;
  placed.normal = normalize(mat3(turn) * mat3(stand) * normal);
  placed.attached = mood.w;
  return placed;
}

int bakedIndex() {
  return bakeStart + int(petalOrder + 0.5) * bakeStride + gl_VertexID;
}
`

const SOLID_PLACEMENT_GLSL = `
${BLOOM_GLSL}
${BREEZE_GLSL}
uniform mat4 turn;
attribute vec3 budPosition;
attribute vec3 paint;
attribute vec4 surface;
attribute float bloomIndex;
uniform int bakeStart;
uniform int bakeStride;

struct Placed {
  vec3 point;
  vec3 casting;
  vec3 normal;
  float attached;
  float unfurl;
};

Placed placeVertex() {
  Placed placed;
  int bloom = int(bloomIndex + 0.5);
  vec4 mood = texelFetch(bloomTable, ivec2(3, bloom), 0);
  mat4 stand = bloomMatrix(bloom);
  placed.unfurl = smoothstep(0.2, 0.95, mood.x);
  vec3 local = mix(budPosition, position, placed.unfurl);
  vec3 rest = (stand * vec4(local, 1.0)).xyz;
  rest += breezeOffset(rest) * mood.w;
  placed.point = (turn * vec4(rest, 1.0)).xyz;
  placed.casting = (turn * vec4(mix(stand[3].xyz, rest, smoothstep(0.4, 1.0, mood.w)), 1.0)).xyz;
  placed.normal = normalize(mat3(turn) * mat3(stand) * normal);
  placed.attached = mood.w;
  return placed;
}

int bakedIndex() {
  return bakeStart + gl_VertexID;
}
`

const OCCLUSION_LOOKUP_GLSL = `
uniform highp sampler2D occlusionTable;
uniform highp sampler2D budOcclusionTable;
uniform float occlusionShare;

vec2 opennessFrom(vec4 gathered) {
  return vec2(gathered.x / max(gathered.z, 0.001), gathered.y / max(gathered.w, 0.001));
}

vec2 bakedOcclusion(float unfurl) {
  int index = bakedIndex();
  ivec2 cell = ivec2(index % ${OCCLUSION_TABLE_WIDTH}, index / ${OCCLUSION_TABLE_WIDTH});
  vec2 closed = opennessFrom(texelFetch(budOcclusionTable, cell, 0));
  vec2 opened = opennessFrom(texelFetch(occlusionTable, cell, 0));
  return mix(closed, opened, unfurl);
}
`

const PETAL_VERTEX_GLSL = `
${PETAL_PLACEMENT_GLSL}
${OCCLUSION_LOOKUP_GLSL}
varying vec3 vPoint;
varying vec3 vNormal;
varying vec2 vPetalUv;
varying vec2 vOcclusion;
flat varying vec4 vBase;
flat varying vec4 vBody;
flat varying vec4 vEdge;
flat varying vec4 vBack;
flat varying vec4 vVein;
flat varying float vSeed;

void main() {
  Placed placed = placeVertex();
  int index = int(petalIndex + 0.5);
  vPoint = placed.point;
  vNormal = placed.normal;
  vPetalUv = placed.uv;
  vBase = petalTexel(index, 10);
  vBody = petalTexel(index, 11);
  vEdge = petalTexel(index, 12);
  vBack = petalTexel(index, 13);
  vVein = petalTexel(index, 14);
  vSeed = placed.petal.seed;
  vOcclusion = mix(vec2(0.9), bakedOcclusion(placed.petal.unfurl), occlusionShare * placed.attached);
  gl_Position = projectionMatrix * viewMatrix * vec4(placed.point, 1.0);
}
`

const PETAL_FRAGMENT_GLSL = `
#define SHADOW_SPAN ${SHADOW_SPAN.toFixed(1)}
${LIGHT_GLSL}
uniform sampler2D noiseTable;
varying vec3 vPoint;
varying vec3 vNormal;
varying vec2 vPetalUv;
varying vec2 vOcclusion;
flat varying vec4 vBase;
flat varying vec4 vBody;
flat varying vec4 vEdge;
flat varying vec4 vBack;
flat varying vec4 vVein;
flat varying float vSeed;

float ridge(float value) {
  return 1.0 - abs(value * 2.0 - 1.0);
}

vec3 bumpNormal(vec3 normal, float height) {
  vec3 alongX = dFdx(vPoint);
  vec3 alongY = dFdy(vPoint);
  vec3 sideX = cross(alongY, normal);
  vec3 sideY = cross(normal, alongX);
  float area = dot(alongX, sideX);
  vec3 slope = sign(area) * (dFdx(height) * sideX + dFdy(height) * sideY);
  return normalize(abs(area) * normal - slope);
}

void main() {
  float side = gl_FrontFacing ? 1.0 : -1.0;
  float u = vPetalUv.x;
  float v = vPetalUv.y;
  float drift = texture2D(noiseTable, vec2(u * 0.13 + vSeed, v * 0.21 + vSeed * 3.1)).a - 0.5;
  float fan = u * (1.0 + 0.25 * v) + drift * 0.5;
  float coarse = texture2D(noiseTable, vec2(fan * vVein.y / 16.0 + vSeed * 1.7, v * 0.11 + vSeed)).r;
  float fineLine = texture2D(noiseTable, vec2(fan * vVein.y / 9.0 + vSeed * 2.3, v * 0.13)).g;
  float streak = pow(ridge(coarse), 3.0) * 0.65 + pow(ridge(fineLine), 3.0) * 0.4;
  float midrib = exp(-u * u * 260.0) * (1.0 - v * 0.7);
  float branch = (v - abs(u) * 0.32) * vVein.y;
  float branchLine = pow(1.0 - abs(fract(branch + drift * 0.6) * 2.0 - 1.0), 7.0) * smoothstep(1.0, 0.5, abs(u));
  float leafLine = clamp(midrib * 1.4 + branchLine * 0.5, 0.0, 1.0);
  float vein = mix(streak, leafLine, vVein.z);
  float mottle = texture2D(noiseTable, vec2(u * 0.4 + vSeed * 5.0, v * 0.5 + vSeed)).a - 0.5;

  float rim = max(pow(abs(u), 1.6), v * v);
  float towardEdge = smoothstep(1.0 - vEdge.w - 0.02, 1.02, rim + drift * 0.18 + (streak - 0.4) * 0.14);
  float fromBase = smoothstep(0.0, max(vBase.w, 0.01), v + drift * 0.16 + (streak - 0.4) * 0.12);
  vec3 colour = mix(vBase.rgb, vBody.rgb, fromBase);
  colour = mix(colour, vEdge.rgb, towardEdge);
  colour *= 1.0 + mottle * 0.22;
  vec3 faceColour = colour * (1.0 - vein * vVein.x * mix(0.22, -0.35, vVein.z));
  vec3 backColour = mix(colour, vBack.rgb, 0.6) * (1.0 - vein * vVein.x * mix(0.14, -0.3, vVein.z));
  vec3 glowColour = pow(max(mix(colour, vBack.rgb, 0.3), 0.0), vec3(1.35)) * (1.0 - vein * vVein.x * 0.75);

  Surface surface;
  surface.point = vPoint;
  surface.view = normalize(cameraPosition - vPoint);
  surface.normal = bumpNormal(normalize(vNormal) * side, (vein * mix(0.0009, 0.0035, vVein.z) * vVein.x + mottle * 0.003) * side);
  surface.colour = side > 0.0 ? faceColour : backColour;
  surface.glowColour = glowColour;
  surface.translucency = vBody.w * mix(0.72, 1.0, v);
  surface.gloss = vBack.w;
  surface.sheen = vVein.w;
  surface.facingOcclusion = side > 0.0 ? vOcclusion.x : vOcclusion.y;
  surface.hiddenOcclusion = side > 0.0 ? vOcclusion.y : vOcclusion.x;
  gl_FragColor = vec4(developPhoto(lightSurface(surface)), 1.0);
}
`

const SOLID_VERTEX_GLSL = `
${SOLID_PLACEMENT_GLSL}
${OCCLUSION_LOOKUP_GLSL}
varying vec3 vPoint;
varying vec3 vNormal;
varying vec3 vPaint;
varying vec2 vUv;
varying vec2 vOcclusion;
varying vec3 vRest;
varying vec3 vRestNormal;
flat varying vec4 vSurface;

void main() {
  Placed placed = placeVertex();
  vRestNormal = normal;
  vPoint = placed.point;
  vNormal = placed.normal;
  vPaint = paint;
  vUv = uv;
  vRest = position;
  vSurface = surface;
  vOcclusion = mix(vec2(0.8), bakedOcclusion(placed.unfurl), occlusionShare * placed.attached);
  gl_Position = projectionMatrix * viewMatrix * vec4(placed.point, 1.0);
}
`

const SOLID_FRAGMENT_GLSL = `
#define SHADOW_SPAN ${SHADOW_SPAN.toFixed(1)}
${LIGHT_GLSL}
uniform sampler2D noiseTable;
uniform sampler2D cardFace;
varying vec3 vPoint;
varying vec3 vNormal;
varying vec3 vPaint;
varying vec2 vUv;
varying vec2 vOcclusion;
varying vec3 vRest;
varying vec3 vRestNormal;
flat varying vec4 vSurface;

vec3 bumpNormal(vec3 normal, float height) {
  vec3 alongX = dFdx(vPoint);
  vec3 alongY = dFdy(vPoint);
  vec3 sideX = cross(alongY, normal);
  vec3 sideY = cross(normal, alongX);
  float area = dot(alongX, sideX);
  vec3 slope = sign(area) * (dFdx(height) * sideX + dFdy(height) * sideY);
  return normalize(abs(area) * normal - slope);
}

void main() {
  float side = gl_FrontFacing ? 1.0 : -1.0;
  int finish = int(vSurface.w + 0.5);
  Surface surface;
  surface.point = vPoint;
  surface.view = normalize(cameraPosition - vPoint);
  surface.normal = normalize(vNormal) * side;
  surface.colour = vPaint;
  surface.translucency = vSurface.x;
  surface.gloss = vSurface.y;
  surface.sheen = vSurface.z;
  if (finish == 1) {
    float grain = texture2D(noiseTable, vec2(vUv.x * 2.0, vUv.y * 0.35)).g;
    surface.colour *= 0.8 + 0.4 * grain;
  } else if (finish == 2) {
    vec3 facing = pow(abs(normalize(vRestNormal)), vec3(4.0));
    facing /= facing.x + facing.y + facing.z;
    vec4 grain = texture2D(noiseTable, vRest.zy * 1.1) * facing.x
      + texture2D(noiseTable, vRest.xz * 1.1) * facing.y
      + texture2D(noiseTable, vRest.xy * 1.1) * facing.z;
    float fibre = grain.b;
    float cloud = grain.a;
    surface.colour *= 0.94 + 0.08 * fibre + 0.06 * cloud;
    surface.normal = bumpNormal(surface.normal, (fibre * 0.0022 + cloud * 0.006) * side);
  } else if (finish == 3) {
    float thread = texture2D(noiseTable, vec2(vUv.x * 0.6, vUv.y * 9.0)).b;
    surface.colour *= 0.95 + 0.1 * thread;
  } else if (finish == 4) {
    vec4 print = texture2D(cardFace, vUv);
    float tooth = texture2D(noiseTable, vRest.xy * 3.0).b;
    surface.colour = (side > 0.0 ? print.rgb * 1.12 : vPaint) * (0.97 + 0.05 * tooth);
    surface.normal = bumpNormal(surface.normal, tooth * 0.0012 * side);
  }
  surface.glowColour = surface.colour;
  surface.facingOcclusion = side > 0.0 ? vOcclusion.x : vOcclusion.y;
  surface.hiddenOcclusion = side > 0.0 ? vOcclusion.y : vOcclusion.x;
  vec3 lit = lightSurface(surface);
  if (finish == 3) {
    vec3 weft = normalize(cross(surface.normal, normalize(dFdx(vPoint) * dFdy(vUv.y) - dFdy(vPoint) * dFdx(vUv.y)) + 1e-5));
    vec3 halfway = normalize(surface.view + normalize(vec3(0.62, 0.42, 0.66)));
    float along = dot(weft, halfway);
    float band = pow(max(1.0 - along * along, 0.0), 26.0);
    lit += (surface.colour * 0.7 + 0.3) * band * 0.42 * surface.facingOcclusion;
  }
  gl_FragColor = vec4(developPhoto(lit), 1.0);
}
`

const DEW_VERTEX_GLSL = `
${BLOOM_GLSL}
${PETAL_GLSL}
${BREEZE_GLSL}
uniform mat4 turn;
attribute vec4 drop;
varying vec3 vPoint;
varying vec3 vNormal;
varying vec3 vUpward;
varying vec3 vTint;

void main() {
  int index = int(drop.x + 0.5);
  int bloom = int(petalTexel(index, 0).w + 0.5);
  vec4 mood = texelFetch(bloomTable, ivec2(3, bloom), 0);
  Petal petal = readPetal(index, mood);
  vec3 surface;
  vec3 normal;
  petalSurface(petal, drop.yz, surface, normal);
  mat4 stand = bloomMatrix(bloom);
  vec3 up = normalize(mat3(stand) * normal);
  vec3 side = normalize(cross(up, vec3(0.31, 0.2, 0.93)));
  vec3 ahead = cross(up, side);
  float size = drop.w * smoothstep(0.75, 1.0, petal.unfurl);
  vec3 rest = (stand * vec4(surface, 1.0)).xyz;
  rest += breezeOffset(rest) * mood.w;
  vec3 dome = side * position.x + ahead * position.y + up * position.z * 0.72;
  vec3 domeNormal = side * position.x + ahead * position.y + up * position.z * 1.2;
  vPoint = (turn * vec4(rest + dome * size, 1.0)).xyz;
  vNormal = mat3(turn) * domeNormal;
  vUpward = mat3(turn) * up;
  vTint = mix(petalTexel(index, 11).rgb, petalTexel(index, 12).rgb, 0.4);
  gl_Position = projectionMatrix * viewMatrix * vec4(vPoint, 1.0);
}
`

const DEW_FRAGMENT_GLSL = `
#define SHADOW_SPAN ${SHADOW_SPAN.toFixed(1)}
${LIGHT_GLSL}
varying vec3 vPoint;
varying vec3 vNormal;
varying vec3 vUpward;
varying vec3 vTint;

void main() {
  vec3 normal = normalize(vNormal);
  vec3 view = normalize(cameraPosition - vPoint);
  float key = keyVisibility(vPoint, vUpward).x;
  vec3 bent = refract(-view, normal, 0.75);
  float focus = pow(max(dot(normalize(bent - 0.6 * vUpward), -keyDirection), 0.0), 3.0);
  float rim = 1.0 - max(dot(normal, view), 0.0);
  vec3 lit = vTint * (0.62 + 0.6 * max(dot(vUpward, keyDirection), 0.0) * key);
  lit *= mix(1.0, 0.8, smoothstep(0.35, 0.8, rim));
  lit += vTint * keyColour * focus * (0.25 + key) * 0.9;
  vec3 mirrored = reflect(-view, normal);
  lit += skyLight(mirrored) * (0.05 + 0.8 * pow(rim, 4.0));
  float windowSpot = smoothstep(0.93, 0.965, dot(mirrored, normalize(vec3(0.62, 0.42, 0.66))));
  lit += vec3(1.5, 1.55, 1.7) * windowSpot;
  lit += keyColour * 5.0 * smoothstep(0.985, 0.995, dot(mirrored, keyDirection)) * key;
  gl_FragColor = vec4(developPhoto(lit), 1.0);
}
`

const DEPTH_MAIN_GLSL = `
uniform mat4 lightMatrix;
void main() {
  gl_Position = lightMatrix * vec4(placeVertex().casting, 1.0);
}
`

const DEPTH_FRAGMENT_GLSL = `
void main() {
  gl_FragColor = vec4(1.0);
}
`

const GATHER_MAIN_GLSL = `
uniform mat4 lightMatrix;
uniform vec3 lightDirection;
uniform highp sampler2D gatherDepth;
uniform vec2 occlusionSize;
varying vec4 vGathered;

float openness(vec3 point) {
  vec3 seen = (lightMatrix * vec4(point, 1.0)).xyz * 0.5 + 0.5;
  float gap = (seen.z - texture2D(gatherDepth, seen.xy).r) * ${SHADOW_SPAN.toFixed(1)};
  return gap < 0.012 ? 1.0 : 0.2 * exp(-gap * 2.0);
}

void main() {
  Placed placed = placeVertex();
  float facing = dot(placed.normal, lightDirection);
  float front = max(facing, 0.0);
  float back = max(-facing, 0.0);
  float open = openness(placed.point + placed.normal * sign(facing) * 0.012);
  float skyWeight = lightDirection.y > -0.2 ? 1.0 : 0.45;
  vGathered = vec4(front * open * skyWeight, back * open * skyWeight, front, back);
  int index = bakedIndex();
  vec2 cell = vec2(float(index % ${OCCLUSION_TABLE_WIDTH}), float(index / ${OCCLUSION_TABLE_WIDTH})) + 0.5;
  gl_Position = vec4(cell / occlusionSize * 2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = 1.0;
}
`

const GATHER_FRAGMENT_GLSL = `
varying vec4 vGathered;
void main() {
  gl_FragColor = vGathered;
}
`

export type VertexKind = 'petal' | 'solid'

function placementFor(kind: VertexKind) {
  return kind === 'petal' ? PETAL_PLACEMENT_GLSL : SOLID_PLACEMENT_GLSL
}

function bakeUniforms(bakeStart: number, bakeStride: number) {
  return { bakeStart: { value: bakeStart }, bakeStride: { value: bakeStride } }
}

export function createSurfaceMaterial(kind: VertexKind, shared: SharedUniforms, bakeStart: number, bakeStride: number) {
  return new ShaderMaterial({
    uniforms: { ...shared, ...bakeUniforms(bakeStart, bakeStride) },
    vertexShader: kind === 'petal' ? PETAL_VERTEX_GLSL : SOLID_VERTEX_GLSL,
    fragmentShader: kind === 'petal' ? PETAL_FRAGMENT_GLSL : SOLID_FRAGMENT_GLSL,
    side: DoubleSide,
  })
}

export function createDewMaterial(shared: SharedUniforms) {
  return new ShaderMaterial({ uniforms: shared, vertexShader: DEW_VERTEX_GLSL, fragmentShader: DEW_FRAGMENT_GLSL })
}

export function createDepthMaterial(
  kind: VertexKind,
  shared: SharedUniforms,
  bakeStart: number,
  bakeStride: number,
  lightMatrix: IUniform<Matrix4>,
) {
  return new ShaderMaterial({
    uniforms: { ...shared, ...bakeUniforms(bakeStart, bakeStride), lightMatrix },
    vertexShader: placementFor(kind) + DEPTH_MAIN_GLSL,
    fragmentShader: DEPTH_FRAGMENT_GLSL,
    side: DoubleSide,
    blending: NoBlending,
  })
}

export function createGatherMaterial(
  kind: VertexKind,
  shared: SharedUniforms,
  bakeStart: number,
  bakeStride: number,
  gather: Record<'lightMatrix' | 'lightDirection' | 'gatherDepth' | 'occlusionSize', IUniform>,
) {
  return new ShaderMaterial({
    uniforms: { ...shared, ...bakeUniforms(bakeStart, bakeStride), ...gather },
    vertexShader: placementFor(kind) + GATHER_MAIN_GLSL,
    fragmentShader: GATHER_FRAGMENT_GLSL,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: OneFactor,
    blendDst: OneFactor,
  })
}

export function createGroundShadowMaterial(shared: SharedUniforms) {
  return new ShaderMaterial({
    uniforms: shared,
    vertexShader: `
      varying vec3 vPoint;
      varying vec4 vClip;
      void main() {
        vPoint = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vPoint, 1.0);
        vClip = gl_Position;
      }
    `,
    fragmentShader: `
      #define SHADOW_SPAN ${SHADOW_SPAN.toFixed(1)}
      ${LIGHT_GLSL}
      ${PANEL_EDGE_GLSL}
      varying vec3 vPoint;
      varying vec4 vClip;
      void main() {
        float away = length(vPoint.xz);
        float key = 1.0;
        vec3 seen = (shadowMatrix * vec4(vPoint, 1.0)).xyz;
        float turnAngle = pixelNoise(gl_FragCoord.xy) * 6.2832;
        if (all(greaterThan(seen.xy, vec2(0.03))) && all(lessThan(seen.xy, vec2(0.97)))) {
          float gapTotal = 0.0;
          float gapCount = 0.001;
          for (int i = 0; i < 8; i++) {
            float ring = sqrt((float(i) + 0.5) / 8.0);
            float angle = float(i) * 2.39996 + turnAngle;
            float gap = seen.z - texture2D(shadowDepth, seen.xy + vec2(cos(angle), sin(angle)) * ring * 0.02).r;
            float isBlocking = step(0.0008, gap);
            gapTotal += gap * isBlocking;
            gapCount += isBlocking;
          }
          float spread = clamp(0.0022 + gapTotal / gapCount * 0.085, 0.0022, 0.032);
          float blocked = 0.0;
          for (int i = 0; i < 16; i++) {
            float ring = sqrt((float(i) + 0.5) / 16.0);
            float angle = float(i) * 2.39996 + turnAngle;
            vec2 tap = seen.xy + vec2(cos(angle), sin(angle)) * ring * spread;
            blocked += step(0.0008, seen.z - texture2D(shadowDepth, tap).r);
          }
          key = 1.0 - blocked / 16.0;
        }
        float contact = exp(-away * away * 6.0) * 0.32 + exp(-away * away * 0.6) * 0.2;
        float fade = smoothstep(4.2, 0.4, away);
        vec3 shade = mix(vec3(1.0), vec3(0.79, 0.72, 0.72), (1.0 - key) * fade) * (1.0 - contact);
        float edge = nearPanelEdge(vClip.xy / vClip.w * 0.5 + 0.5);
        gl_FragColor = vec4(mix(shade, vec3(1.0), edge), 1.0);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: MultiplyBlending,
    premultipliedAlpha: true,
  })
}
