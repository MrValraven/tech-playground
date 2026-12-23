import { DirectionalLight, HalfFloatType, HemisphereLight, LinearMipmapLinearFilter, Mesh, OrthographicCamera, PerspectiveCamera, PlaneGeometry, PointLight, RepeatWrapping, SRGBColorSpace, Scene, ShaderMaterial, Vector2, WebGLRenderTarget } from 'three'
import type { WebGLRenderer } from 'three'
import { gatherCrowd } from './festaCrowd'
import { dressFestaNight } from './festaNight'
import { PRINT_FRAGMENT, PRINT_VERTEX } from './printShader'
import { castYoungDancers } from './youngDancers'

export const PRINT = { width: 0.12, height: 0.09, border: 0.0062 }

const PRINT_SIZE = { width: 2048, height: 1536 }
const VIEW_SIZE = { width: 1664, height: 1208 }

export const PORTRAIT = { danced: 9.6, aside: 0.035, away: 2.6, rise: 1.42, lookAt: 1.4, lens: 20.5 }

function lightScene(scene: Scene) {
  const key = new DirectionalLight('#fff4e2', 2.7)
  key.position.set(-2.2, 3.4, 3.4)
  key.target.position.set(0, 1.2, 0)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  key.shadow.bias = -0.0006
  key.shadow.normalBias = 0.012
  Object.assign(key.shadow.camera, { left: -1.5, right: 1.5, top: 1.5, bottom: -1.5, near: 0.5, far: 9 })
  const rim = new DirectionalLight('#ffe9c8', 3.2)
  rim.position.set(2.2, 4.2, -3.2)
  rim.target.position.set(0, 1.2, 0)
  const lantern = new PointLight('#ffe2b0', 7, 9, 1.8)
  lantern.position.set(0, 2.7, -0.5)
  const flash = new PointLight('#fff6e8', 4.6, 9, 1.6)
  flash.position.set(-0.5, 1.7, 2.3)
  scene.add(key, key.target, rim, rim.target, lantern, flash, new HemisphereLight('#b9bccb', '#6c5e52', 1.05))
  return key
}

export function printPhotograph(renderer: WebGLRenderer, print: WebGLRenderTarget, view = PORTRAIT) {
  const dancers = castYoungDancers()
  const crowd = gatherCrowd(view.danced)
  const night = dressFestaNight()
  const scene = new Scene()
  const camera = new PerspectiveCamera(view.lens, VIEW_SIZE.width / VIEW_SIZE.height, 0.1, 60)
  camera.position.set(view.aside, view.rise, view.away)
  camera.lookAt(view.aside, view.lookAt, 0)
  scene.add(dancers.group, crowd.group, night.far, night.near)
  const key = lightScene(scene)
  const options = { type: HalfFloatType, samples: 4 }
  const people = new WebGLRenderTarget(VIEW_SIZE.width, VIEW_SIZE.height, options)
  const festa = new WebGLRenderTarget(VIEW_SIZE.width, VIEW_SIZE.height, options)
  const developer = new ShaderMaterial({
    vertexShader: PRINT_VERTEX,
    fragmentShader: PRINT_FRAGMENT,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      dancers: { value: people.texture },
      festa: { value: festa.texture },
      pictureShare: { value: new Vector2(1 - (PRINT.border * 2) / PRINT.width, 1 - (PRINT.border * 2) / PRINT.height) },
      paperAspect: { value: PRINT.width / PRINT.height },
    },
  })
  const sheetOfPaper = new Mesh(new PlaneGeometry(2, 2), developer)
  sheetOfPaper.frustumCulled = false

  const wasTarget = renderer.getRenderTarget()
  const wasAutoClear = renderer.autoClear
  const wasAlpha = renderer.getClearAlpha()
  const wasShadowUpdating = renderer.shadowMap.autoUpdate
  renderer.autoClear = true
  renderer.setClearAlpha(0)
  renderer.shadowMap.autoUpdate = true
  renderer.setRenderTarget(festa)
  night.near.visible = false
  dancers.group.visible = false
  renderer.render(scene, camera)
  dancers.group.visible = true
  night.near.visible = true
  night.far.visible = false
  crowd.group.visible = false
  renderer.setRenderTarget(people)
  renderer.render(scene, camera)
  renderer.setRenderTarget(print)
  renderer.render(sheetOfPaper, new OrthographicCamera(-1, 1, 1, -1, 0, 1))
  renderer.setRenderTarget(wasTarget)
  renderer.setClearAlpha(wasAlpha)
  renderer.autoClear = wasAutoClear
  renderer.shadowMap.autoUpdate = wasShadowUpdating

  key.shadow.dispose()
  people.dispose()
  festa.dispose()
  developer.dispose()
  sheetOfPaper.geometry.dispose()
  dancers.dispose()
  crowd.dispose()
  night.dispose()
}

export function createPrintTarget() {
  return new WebGLRenderTarget(PRINT_SIZE.width, PRINT_SIZE.height, { depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, anisotropy: 16, colorSpace: SRGBColorSpace, wrapT: RepeatWrapping })
}

