import { Color, HemisphereLight } from 'three'
import type { Scene, WebGLRenderer } from 'three'
import { ambience } from '../../alfama-tram/ambience'
import { readSky } from '../../alfama-tram/daylight'
import { lightWindows, soakSurfaces } from '../../alfama-tram/finishes'
import { glowMaterial } from '../../alfama-tram/glow'
import { lanternLight } from '../../alfama-tram/lanternLight'
import { lightSigns } from '../../alfama-tram/tramSigns'
import type { LightPlan } from '../screenplay/shot'
import { createCharacterRig } from './rig/characterRig'
import { FilmSun } from './rig/filmSun'
import { createSkyEnvironments } from './rig/skyEnvironments'
import { installFilmSunShadow, restoreSunShadow } from './rig/sunShadowShader'

const SUN_DISTANCE = 100
const PAVEMENT_BOUNCE = 0.16

function readSkyOf(plan: LightPlan) {
  const { sky } = ambience
  readSky(plan.hour, sky)
  if (plan.sunDirection) sky.sunDirection.fromArray(plan.sunDirection).normalize()
  if (plan.sunStrength !== undefined) sky.sunStrength = plan.sunStrength
  if (plan.fillStrength !== undefined) sky.fillStrength = plan.fillStrength
  return sky
}

export function createFilmLight() {
  const sun = new FilmSun()
  const fill = new HemisphereLight()
  const characterRig = createCharacterRig()
  const environments = createSkyEnvironments()
  const bounce = new Color()
  let appliedFrames = 0
  return {
    parts: [sun, fill, ...characterRig.parts],
    prepare(renderer: WebGLRenderer, plan: LightPlan) {
      environments.read(renderer, plan.hour, readSkyOf(plan))
    },
    apply(scene: Scene, renderer: WebGLRenderer, plan: LightPlan) {
      installFilmSunShadow()
      appliedFrames += 1
      const isSunTurn = appliedFrames % 2 === 0
      sun.prepareShadow(renderer, !isSunTurn)
      const sky = readSkyOf(plan)
      sun.color.copy(sky.sun)
      sun.intensity = sky.sunStrength
      sun.position.copy(sky.sunDirection).multiplyScalar(SUN_DISTANCE)
      fill.color.copy(sky.skyFill)
      bounce.copy(sky.sun).multiplyScalar(sky.sunStrength * Math.max(sky.sunDirection.y, 0) * PAVEMENT_BOUNCE)
      fill.groundColor.copy(sky.groundFill).add(bounce)
      fill.intensity = sky.fillStrength
      characterRig.apply(plan.rig, sky, isSunTurn)
      const lampShare = lightWindows(sky.nightShare)
      lightSigns(lampShare)
      lanternLight.share.value = lampShare
      glowMaterial.uniforms.lampShare.value = lampShare
      glowMaterial.uniforms.wetness.value = 0
      soakSurfaces(0)
      scene.environment = environments.read(renderer, plan.hour, sky)
      scene.environmentIntensity = sky.reflectionStrength
    },
    dispose() {
      restoreSunShadow()
      environments.dispose()
      characterRig.dispose()
      sun.dispose()
      fill.dispose()
    },
  }
}
