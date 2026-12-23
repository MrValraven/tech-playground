import { MathUtils, Matrix4, OrthographicCamera, PerspectiveCamera, Vector3, Vector4 } from 'three'
import type { Camera, Frustum, Light, WebGLRenderer } from 'three'
import { SunLight } from 'three/addons/lights/SunLight.js'
import { SunLightShadow } from 'three/addons/lights/SunLightShadow.js'
import { CasterFrustum } from './casterFrustum'
import { measureCityFrom } from './cityOutline'
import type { LightBox } from './cityOutline'
import { FarMapCells } from './farMapCells'

const TILE_SIZE = 4096
const NEAR_MAP = 0
const FAR_MAP = 1
const EDGE_SPARE = 1.12
const SHORTEST_REACH = 4
const WIDEST_NEAR_RADIUS = 34
const RADIUS_STEPS_PER_DOUBLING = 4
const PENUMBRA = 0.036
const CUT_DISTANCE = 0.6
const CASTER_SPARE = 0.4
const WIDE_CASTER_SPARE = 3
const FAR_CASTER_SPARE = 2.5
const DRAWN_BORDER = 10
const CLEARED_BORDER = 8
const EVERYTHING_LAYER = 0
const IDLE_LAYER = 30

const origin = new Vector3()
const downward = new Vector3()
const towardSun = new Vector3()
const upright = new Vector3(0, 1, 0)
const eye = new Vector3()
const center = new Vector3()
const viewToLight = new Matrix4()
const cropToWorld = new Matrix4()
const cropCamera = new OrthographicCamera()
const cropPixels = new Vector4()

class FilmSunShadow extends SunLightShadow {
  declare _cameras: OrthographicCamera[]
  declare _matrices: Matrix4[]
  declare _frustums: Frustum[]
  declare _cascadeData: Vector4[]
  declare _viewports: Vector4[]
  declare _updateMatrix: (camera: Camera, matrix: Matrix4, frustum: Frustum, viewport: Vector4) => void
  renderer: WebGLRenderer | null = null
  mayRest = false
  orientation = new Matrix4()
  city = { left: 0, right: 0, bottom: 0, top: 0, floor: 0, ceiling: 0 }
  box: LightBox = { left: 0, right: 0, bottom: 0, top: 0 }
  farCrop: LightBox = { left: 0, right: 0, bottom: 0, top: 0 }
  farCells = new FarMapCells()
  nearCasters = new CasterFrustum()
  farCasters = new CasterFrustum()
  isWholeCityNear = false
  isNearMapDue = true
  isFarMapDue = true
  isNearMapFresh = false
  drawnDownward = new Vector3()
  lastEye = new Vector3(Infinity, 0, 0)

  constructor() {
    super()
    this.mapSize.set(TILE_SIZE, TILE_SIZE)
    this.radius = 1
    this._viewports[NEAR_MAP].set(0, 0, 1, 1)
    this._viewports[FAR_MAP].set(1, 0, 1, 1)
    this._frustums[NEAR_MAP] = this.nearCasters
    this._frustums[FAR_MAP] = this.farCasters
  }

  frameSubject(viewCamera: PerspectiveCamera) {
    const reach = Math.max(SHORTEST_REACH, viewCamera.focus * 1.7 + 1.5)
    const halfHeight = Math.tan(MathUtils.degToRad(viewCamera.fov) / 2) * reach
    const halfDiagonal = Math.hypot(halfHeight, halfHeight * viewCamera.aspect)
    const centerDepth = Math.min(reach, (reach * reach + halfDiagonal * halfDiagonal) / (2 * reach))
    const exactRadius = Math.hypot(halfDiagonal, reach - centerDepth) * EDGE_SPARE
    this.isWholeCityNear = exactRadius > WIDEST_NEAR_RADIUS
    if (this.isWholeCityNear) {
      const { left, right, bottom, top } = this.city
      Object.assign(this.box, { left, right, bottom, top })
      return
    }
    const radius = 2 ** (Math.ceil(Math.log2(exactRadius) * RADIUS_STEPS_PER_DOUBLING) / RADIUS_STEPS_PER_DOUBLING)
    const texelLength = (radius * 2) / TILE_SIZE
    viewToLight.copy(this.orientation).transpose().multiply(viewCamera.matrixWorld)
    center.set(0, 0, -centerDepth).applyMatrix4(viewToLight)
    center.x = Math.round(center.x / texelLength) * texelLength
    center.y = Math.round(center.y / texelLength) * texelLength
    this.box.left = center.x - radius
    this.box.right = center.x + radius
    this.box.bottom = center.y - radius
    this.box.top = center.y + radius
  }

  aimMap(index: number, box: LightBox) {
    const { floor, ceiling } = this.city
    const camera = this._cameras[index]
    camera.position.set((box.left + box.right) / 2, (box.bottom + box.top) / 2, ceiling + 1).applyMatrix4(this.orientation)
    camera.quaternion.setFromRotationMatrix(this.orientation)
    camera.right = (box.right - box.left) / 2
    camera.left = -camera.right
    camera.top = (box.top - box.bottom) / 2
    camera.bottom = -camera.top
    camera.near = 0.5
    camera.far = ceiling - floor + 2
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    this._updateMatrix(camera, this._matrices[index], this._frustums[index], this._viewports[index])
    this._cascadeData[index].set(0.25 / camera.right, 0.5 / camera.top, 1 / (camera.far - camera.near), PENUMBRA)
  }

  aimFarCrop(viewCamera: Camera) {
    const { city, farCrop } = this
    const farCamera = this._cameras[FAR_MAP]
    const texelWidth = (city.right - city.left) / TILE_SIZE
    const texelHeight = (city.top - city.bottom) / TILE_SIZE
    const middleX = (city.left + city.right) / 2
    const middleY = (city.bottom + city.top) / 2
    cropCamera.left = farCrop.left - middleX - DRAWN_BORDER * texelWidth
    cropCamera.right = farCrop.right - middleX + DRAWN_BORDER * texelWidth
    cropCamera.bottom = farCrop.bottom - middleY - DRAWN_BORDER * texelHeight
    cropCamera.top = farCrop.top - middleY + DRAWN_BORDER * texelHeight
    cropCamera.near = farCamera.near
    cropCamera.far = farCamera.far
    cropCamera.updateProjectionMatrix()
    cropToWorld.multiplyMatrices(cropCamera.projectionMatrix, farCamera.matrixWorldInverse)
    this.farCasters.setFromProjectionMatrix(cropToWorld)
    this.farCasters.keepWhatShadesTheViewFromAfar(viewCamera, towardSun, FAR_CASTER_SPARE)
    const left = Math.max(0, Math.round((farCrop.left - city.left) / texelWidth) - CLEARED_BORDER)
    const right = Math.min(TILE_SIZE, Math.round((farCrop.right - city.left) / texelWidth) + CLEARED_BORDER)
    const bottom = Math.max(0, Math.round((farCrop.bottom - city.bottom) / texelHeight) - CLEARED_BORDER)
    const top = Math.min(TILE_SIZE, Math.round((farCrop.top - city.bottom) / texelHeight) + CLEARED_BORDER)
    cropPixels.set(TILE_SIZE + left, bottom, right - left, top - bottom)
  }

  clearFarCrop() {
    if (!this.renderer) return
    this.renderer.state.scissor(cropPixels)
    this.renderer.clearDepth()
  }

  getFrustum(index = NEAR_MAP) {
    const isDue = index === FAR_MAP ? this.isFarMapDue : this.isNearMapDue
    this.camera.layers.set(IDLE_LAYER)
    if (isDue) this.camera.layers.enable(EVERYTHING_LAYER)
    if (isDue && index === FAR_MAP) this.clearFarCrop()
    return this._frustums[index]
  }

  updateMatrices(light: Light, viewCamera?: Camera) {
    if (!(viewCamera instanceof PerspectiveCamera)) return
    towardSun.setFromMatrixPosition(light.matrixWorld).normalize()
    downward.copy(towardSun).negate()
    eye.setFromMatrixPosition(viewCamera.matrixWorld)
    const isDark = light.intensity === 0
    const isSettled = eye.distanceTo(this.lastEye) <= CUT_DISTANCE && this.drawnDownward.equals(downward) && this.isNearMapFresh
    const wasWholeCityNear = this.isWholeCityNear
    this.lastEye.copy(eye)
    this.drawnDownward.copy(downward)
    this.isNearMapFresh = !isDark
    if (!isSettled) {
      this.orientation.lookAt(origin, downward, upright)
      measureCityFrom(this.orientation, this.city)
      this.farCells.forget()
    }
    this.frameSubject(viewCamera)
    const { isWholeCityNear, map } = this
    this.isNearMapDue = !isDark && !(this.mayRest && isSettled && isWholeCityNear && wasWholeCityNear)
    if (this.isNearMapDue) {
      this.aimMap(NEAR_MAP, this.box)
      this.nearCasters.keepWhatShadesTheViewFromAfar(viewCamera, towardSun, isWholeCityNear ? WIDE_CASTER_SPARE : CASTER_SPARE)
    }
    this.isFarMapDue = !isDark && !isWholeCityNear && this.farCells.chooseDue(this.city, this.box, this.orientation, viewCamera, this.farCrop)
    if (!isWholeCityNear) this.aimMap(FAR_MAP, this.city)
    this._cascadeData[FAR_MAP].w = isWholeCityNear ? 0 : PENUMBRA
    if (this.isFarMapDue) this.aimFarCrop(viewCamera)
    this.camera.layers.enable(IDLE_LAYER)
    if (!map) return
    map.scissorTest = true
    map.scissor.set(0, 0, this.isNearMapDue ? TILE_SIZE : 0, this.isNearMapDue ? TILE_SIZE : 0)
  }
}

export class FilmSun extends SunLight {
  filmShadow = new FilmSunShadow()

  constructor() {
    super()
    this.shadow = this.filmShadow
    this.castShadow = true
  }

  prepareShadow(renderer: WebGLRenderer, mayRest: boolean) {
    this.filmShadow.renderer = renderer
    this.filmShadow.mayRest = mayRest
  }
}
