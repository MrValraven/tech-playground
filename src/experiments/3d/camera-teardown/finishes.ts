import {
  Color,
  DoubleSide,
  FrontSide,
  MathUtils,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Vector2,
} from 'three'
import type { Texture } from 'three'
import { createGrainNormalTexture, createPebbleNormalTexture } from './canvasTexture'

export type BodyFinish = 'silver' | 'black' | 'olive'

const pebble = createPebbleNormalTexture()
const grain = createGrainNormalTexture()
const softGrain = new Vector2(0.16, 0.16)

export const finishes = {
  body: new MeshStandardMaterial({ color: '#cfd0ce', metalness: 1, roughness: 0.34, normalMap: grain, normalScale: softGrain }),
  leather: new MeshStandardMaterial({ color: '#1d1c1c', metalness: 0, roughness: 0.62, normalMap: pebble }),
  shellInside: new MeshStandardMaterial({ color: '#2b2c2f', metalness: 0.6, roughness: 0.6 }),
  blackMetal: new MeshStandardMaterial({ color: '#1c1c1e', metalness: 0.75, roughness: 0.36, normalMap: grain, normalScale: softGrain }),
  knurledBlack: new MeshStandardMaterial({ color: '#242427', metalness: 0.8, roughness: 0.34 }),
  knurledSteel: new MeshStandardMaterial({ color: '#b4b8bc', metalness: 1, roughness: 0.3 }),
  matteBlack: new MeshStandardMaterial({ color: '#0d0d0e', metalness: 0.2, roughness: 0.8 }),
  chrome: new MeshStandardMaterial({ color: '#e3e5e6', metalness: 1, roughness: 0.14 }),
  satinSteel: new MeshStandardMaterial({ color: '#b9bdc1', metalness: 1, roughness: 0.32, normalMap: grain, normalScale: softGrain }),
  darkSteel: new MeshStandardMaterial({ color: '#5c6068', metalness: 1, roughness: 0.36, normalMap: grain, normalScale: softGrain }),
  brass: new MeshStandardMaterial({ color: '#d6a546', metalness: 1, roughness: 0.26 }),
  gold: new MeshStandardMaterial({ color: '#f3c063', metalness: 1, roughness: 0.2 }),
  copper: new MeshStandardMaterial({ color: '#d97b48', metalness: 1, roughness: 0.3 }),
  redPaint: new MeshStandardMaterial({ color: '#e4311b', metalness: 0, roughness: 0.4 }),
  ivoryPlastic: new MeshStandardMaterial({ color: '#e9e2d0', metalness: 0, roughness: 0.5 }),
  chipBlack: new MeshStandardMaterial({ color: '#1a1b1e', metalness: 0.1, roughness: 0.5 }),
  ribbon: new MeshStandardMaterial({ color: '#f09a2c', metalness: 0.25, roughness: 0.34, side: DoubleSide }),
  irisBlade: new MeshStandardMaterial({
    color: '#c3c8d1',
    metalness: 0.45,
    roughness: 0.34,
    side: DoubleSide,
    vertexColors: true,
  }),
  curtain: new MeshStandardMaterial({ color: '#4a4d54', metalness: 0.85, roughness: 0.38 }),
  curtainEdge: new MeshStandardMaterial({ color: '#b9bdc4', metalness: 1, roughness: 0.25 }),
}

const BODY_FINISHES: Record<BodyFinish, { body: Color; leather: Color; metalness: number; roughness: number }> = {
  silver: { body: new Color('#cfd0ce'), leather: new Color('#1d1c1c'), metalness: 1, roughness: 0.34 },
  black: { body: new Color('#1d1d20'), leather: new Color('#161617'), metalness: 0.7, roughness: 0.36 },
  olive: { body: new Color('#5d6440'), leather: new Color('#2a211b'), metalness: 0.6, roughness: 0.42 },
}

export function easeBodyFinish(finish: BodyFinish, share: number) {
  const target = BODY_FINISHES[finish]
  finishes.body.color.lerp(target.body, share)
  finishes.body.metalness = MathUtils.lerp(finishes.body.metalness, target.metalness, share)
  finishes.body.roughness = MathUtils.lerp(finishes.body.roughness, target.roughness, share)
  finishes.leather.color.lerp(target.leather, share)
}

export function createEngravingMaterial(texture: Texture) {
  return new MeshStandardMaterial({
    map: texture,
    transparent: true,
    roughness: 0.55,
    metalness: 0,
    side: FrontSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  })
}

export function createPrintedMaterial(texture: Texture, roughness = 0.45, metalness = 0) {
  return new MeshStandardMaterial({ map: texture, roughness, metalness })
}

export function createScreenMaterial(texture: Texture) {
  return new MeshBasicMaterial({ map: texture, toneMapped: false })
}

export function createCoatedGlass(coatingColor: string, bodyColor = '#0b1a1c', cover = 0.08, reflectance = 2.2) {
  const glassColor = new Color(bodyColor)
  const material = new MeshPhysicalMaterial({
    color: '#000000',
    metalness: 0,
    roughness: 0.02,
    ior: 2.1,
    specularColor: new Color(coatingColor),
    specularIntensity: 1,
    envMapIntensity: reflectance,
    transparent: true,
    depthWrite: false,
    premultipliedAlpha: true,
    side: DoubleSide,
    forceSinglePass: true,
  })
  material.onBeforeCompile = shader => {
    shader.uniforms.glassColor = { value: glassColor }
    shader.uniforms.glassCover = { value: cover }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 glassColor;\nuniform float glassCover;')
      .replace(
        '#include <premultiplied_alpha_fragment>',
        `float facing = abs(dot(normalize(normal), normalize(vViewPosition)));
        float coverage = mix(glassCover, 0.62, pow(1.0 - facing, 2.6));
        gl_FragColor = vec4(gl_FragColor.rgb + glassColor * coverage, coverage);`
      )
  }
  return material
}

export function createSensorMaterial() {
  const material = new MeshPhysicalMaterial({
    color: '#20263a',
    metalness: 0.85,
    roughness: 0.2,
    iridescence: 1,
    iridescenceIOR: 2,
    iridescenceThicknessMaximum: 420,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
  })
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `vec3 towardEye = normalize(vViewPosition);
      float phase = towardEye.x * 2.4 + towardEye.y * 1.6 + vViewPosition.x * 0.3 + vViewPosition.y * 0.2;
      vec3 diffraction = 0.5 + 0.5 * cos(6.28318 * (phase + vec3(0.0, 0.33, 0.67)));
      outgoingLight += diffraction * diffraction * 0.34;
      #include <opaque_fragment>`
    )
  }
  return material
}
