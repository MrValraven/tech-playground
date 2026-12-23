import { Color, MathUtils, Vector2, Vector3 } from 'three'
import type { PerspectiveCamera, WebGLRenderer } from 'three'
import { ambience } from '../../../alfama-tram/ambience'
import type { CameraPose, LightPlan } from '../../screenplay/shot'
import { createFilmCurve } from './filmCurve'
import { firstGlowShader, finishShader, narrowGlowShader, projectionShader, widenGlowShader } from './finishShaders'
import { blurShader, calmBlurShader, focusLayersShader, gatherTilesShader, spreadTilesShader } from './focusShaders'
import type { LensTargets } from './lensTargets'
import { createScreenPass } from './screenPass'
import { halfDepthShader, shadeShader, smoothShadeShader } from './shadeShaders'

const SENSOR_HEIGHT = 18
const WIDEST_STOP = 1.3
const WIDEST_BLUR = 0.042
const EVERYDAY_HAZE = 0.18
const GLOW_SPREADING = 0.62

export function createLensPasses(targets: LensTargets) {
  const view = {
    clipRange: { value: new Vector2(0.1, 1000) },
    viewSpread: { value: new Vector2(1, 1) },
    hazeColor: { value: new Color() },
    hazeSunColor: { value: new Color() },
    hazeSunward: { value: new Vector3() },
    hazeStrength: { value: 0 },
    focusDistance: { value: 10 },
    blurScale: { value: 0 },
    blurLimit: { value: 1 },
    hasBlur: { value: true },
  }
  const pictures = {
    sceneColor: { value: targets.scene.texture },
    sceneDepth: { value: targets.scene.depthTexture },
    halfDepth: { value: targets.halfDepth.texture },
    shadeMap: { value: targets.shade.texture },
    farBlur: { value: targets.blurLayers.textures[0] },
    nearBlur: { value: targets.blurLayers.textures[1] },
  }
  const grade = {
    exposure: { value: 1 },
    saturation: { value: 1 },
    warmth: { value: 0 },
    aspect: { value: 2 },
  }
  const projector = {
    developedPicture: { value: targets.developed.texture },
    brightnessShare: { value: 1 },
    filmTime: { value: 0 },
    aspect: grade.aspect,
  }
  const [farSource, nearSource, blurSizes, clearSource] = targets.focusLayers.textures
  const filmCurve = createFilmCurve()
  const lastGlow = targets.glowDown.length - 1

  const halfDepth = createScreenPass('film half depth', halfDepthShader, { ...view, sceneDepth: pictures.sceneDepth })
  const rawShade = createScreenPass('film contact shade', shadeShader, { ...view, halfDepth: pictures.halfDepth })
  const shade = createScreenPass('film smooth shade', smoothShadeShader, { rawShade: { value: targets.rawShade.texture }, halfDepth: pictures.halfDepth })
  const focusLayers = createScreenPass('film focus layers', focusLayersShader, { ...view, ...pictures })
  const smallTiles = createScreenPass('film near tiles', gatherTilesShader, { source: { value: blurSizes }, channel: { value: 1 } })
  const largeTiles = createScreenPass('film wide near tiles', gatherTilesShader, { source: { value: targets.smallTiles.texture }, channel: { value: 0 } })
  const spreadTiles = createScreenPass('film near spread', spreadTilesShader, { source: { value: targets.largeTiles.texture } })
  const blur = createScreenPass('film blur', blurShader, {
    farSource: { value: farSource },
    nearSource: { value: nearSource },
    clearSource: { value: clearSource },
    blurSizes: { value: blurSizes },
    nearTiles: { value: targets.spreadTiles.texture },
  })
  const calmBlur = createScreenPass('film calm blur', calmBlurShader, {
    farRaw: { value: targets.rawBlurLayers.textures[0] },
    nearRaw: { value: targets.rawBlurLayers.textures[1] },
  })
  const firstGlow = createScreenPass('film first glow', firstGlowShader, { ...view, ...pictures })
  const narrowGlow = targets.glowDown.slice(1).map((_target, level) =>
    createScreenPass(`film glow ${level}`, narrowGlowShader, { source: { value: targets.glowDown[level].texture } })
  )
  const widenGlow = targets.glowUp.map((_target, level) =>
    createScreenPass(`film wide glow ${level}`, widenGlowShader, {
      source: { value: level === lastGlow - 1 ? targets.glowDown[lastGlow].texture : targets.glowUp[level + 1].texture },
      finer: { value: targets.glowDown[level].texture },
      spreading: { value: GLOW_SPREADING },
    })
  )
  const finish = createScreenPass('film finish', finishShader, { ...view, ...pictures, ...grade, glowMap: { value: targets.glowUp[0].texture }, filmCurve: { value: filmCurve } })
  const projection = createScreenPass('film projection', projectionShader, projector)
  const every = [halfDepth, rawShade, shade, focusLayers, smallTiles, largeTiles, spreadTiles, blur, calmBlur, firstGlow, ...narrowGlow, ...widenGlow, finish, projection]
  let isWarm = false

  return {
    set(camera: PerspectiveCamera, pose: CameraPose, light: LightPlan, time: number, aspect: number, height: number) {
      const { sky } = ambience
      const halfAngle = Math.tan(MathUtils.degToRad(camera.fov) / 2)
      view.clipRange.value.set(camera.near, camera.far)
      view.viewSpread.value.set(halfAngle * camera.aspect, halfAngle)
      view.hazeStrength.value = light.haze ?? EVERYDAY_HAZE
      view.hazeColor.value.copy(sky.horizon)
      view.hazeSunColor.value.copy(sky.sun).multiplyScalar(Math.min(sky.sunStrength / 4, 1.4) * 0.35 * (1 - sky.nightShare))
      view.hazeSunward.value.copy(sky.sunDirection).transformDirection(camera.matrixWorldInverse)
      const { focalLength, focusDistance } = pose
      const focusInMillimetres = Math.max(focusDistance * 1000, focalLength * 1.5)
      const openingWidth = (MathUtils.clamp(pose.aperture, 0, 1) * focalLength) / WIDEST_STOP
      const discWidth = (openingWidth * focalLength) / (focusInMillimetres - focalLength)
      view.focusDistance.value = focusDistance
      view.blurScale.value = ((discWidth / SENSOR_HEIGHT) * height) / 4
      view.blurLimit.value = (WIDEST_BLUR * height) / 2
      grade.exposure.value = light.exposure ?? 1
      grade.saturation.value = light.saturation ?? 1
      grade.warmth.value = light.warmth ?? 0
      projector.brightnessShare.value = 1 - MathUtils.clamp(pose.fade, 0, 1)
      projector.filmTime.value = time
      grade.aspect.value = aspect
    },
    draw(renderer: WebGLRenderer, hasBlur: boolean) {
      view.hasBlur.value = hasBlur
      halfDepth.draw(renderer, targets.halfDepth)
      rawShade.draw(renderer, targets.rawShade)
      shade.draw(renderer, targets.shade)
      if (hasBlur || !isWarm) {
        focusLayers.draw(renderer, targets.focusLayers)
        smallTiles.draw(renderer, targets.smallTiles)
        largeTiles.draw(renderer, targets.largeTiles)
        spreadTiles.draw(renderer, targets.spreadTiles)
        blur.draw(renderer, targets.rawBlurLayers)
        calmBlur.draw(renderer, targets.blurLayers)
        isWarm = true
      }
      firstGlow.draw(renderer, targets.glowDown[0])
      narrowGlow.forEach((pass, level) => pass.draw(renderer, targets.glowDown[level + 1]))
      for (let level = widenGlow.length - 1; level >= 0; level--) widenGlow[level].draw(renderer, targets.glowUp[level])
      finish.draw(renderer, targets.developed)
      projection.draw(renderer, null)
    },
    dispose() {
      filmCurve.dispose()
      every.forEach(pass => pass.dispose())
    },
  }
}
