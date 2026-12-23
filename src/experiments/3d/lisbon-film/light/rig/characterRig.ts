import { Color, MathUtils, Object3D, SpotLight, Vector3 } from 'three'
import type { SkyState } from '../../../alfama-tram/daylight'
import type { CharacterRig, RigLamp } from '../../screenplay/shot'
import { castOnlyIntoView } from './keyShadow'

const DEFAULT_REACH = 1.1
const KEY_SHADOW_SIZE = 1024
const WIDE_REACH = 5
const CUT_DISTANCE = 0.6
const LANTERN_GLOW = new Color('#ffcf9a')
const PALE_SKY = new Color('#dfe3ff')
const upright = new Vector3(0, 1, 0)

interface Stand {
  light: SpotLight
  target: Object3D
}

function createStand(name: string): Stand {
  const light = new SpotLight('#ffffff', 0, 4, 0.5, 0.75, 2)
  const target = new Object3D()
  light.name = name
  light.target = target
  return { light, target }
}

const standingAway = new Vector3()

function placeLamp({ light, target }: Stand, subject: Vector3, reach: number, lamp: RigLamp, sky: SkyState) {
  if (lamp.from === 'sun') standingAway.copy(sky.sunDirection).multiplyScalar(2.6)
  else standingAway.fromArray(lamp.from)
  const distance = Math.max(standingAway.length(), 0.2)
  const cutoff = distance + reach * 1.6
  const fading = (1 - (distance / cutoff) ** 4) ** 2
  target.position.copy(subject)
  light.position.copy(subject).add(standingAway)
  light.up.copy(upright)
  light.distance = cutoff
  light.angle = MathUtils.clamp(Math.atan2(reach, distance) * 1.15, 0.05, 1.3)
  light.intensity = (lamp.strength * distance * distance) / fading
}

export function createCharacterRig() {
  const key = createStand('character key')
  const fill = createStand('character fill')
  const rim = createStand('character rim')
  castOnlyIntoView(key.light)
  key.light.castShadow = true
  key.light.shadow.mapSize.set(KEY_SHADOW_SIZE, KEY_SHADOW_SIZE)
  key.light.shadow.camera.near = 0.15
  key.light.shadow.bias = -0.0012
  key.light.shadow.normalBias = 0.006
  key.light.shadow.radius = 3
  key.light.shadow.autoUpdate = false
  key.light.shadow.needsUpdate = true
  const stands = [key, fill, rim]
  const usualKey = new Color()
  const usualFill = new Color()
  const usualRim = new Color()
  const lastWideSubject = new Vector3(Infinity, 0, 0)

  const switchOff = () => stands.forEach(({ light }) => (light.intensity = 0))
  const isKeyMapFreshEnough = (subject: Vector3, reach: number) => reach > WIDE_REACH && subject.distanceTo(lastWideSubject) < CUT_DISTANCE

  const scheduleKeyMap = (subject: Vector3, reach: number, mayRest: boolean) => {
    const { light } = key
    const isLit = light.intensity > 0
    light.shadow.needsUpdate = isLit && !(mayRest && isKeyMapFreshEnough(subject, reach))
    if (isLit && reach > WIDE_REACH) lastWideSubject.copy(subject)
    else lastWideSubject.x = Infinity
  }

  return {
    parts: stands.flatMap(({ light, target }) => [light, target]),
    apply(rig: CharacterRig | undefined, sky: SkyState, mayRest: boolean) {
      switchOff()
      if (!rig?.key) lastWideSubject.x = Infinity
      if (!rig) return
      const reach = rig.reach ?? DEFAULT_REACH
      usualKey.copy(sky.sun).lerp(LANTERN_GLOW, sky.nightShare)
      usualFill.copy(sky.skyFill).lerp(PALE_SKY, 0.45)
      usualRim.copy(sky.sun).lerp(PALE_SKY, sky.nightShare * 0.35)
      if (rig.key) {
        placeLamp(key, rig.subject, reach, rig.key, sky)
        key.light.color.set(rig.key.color ?? usualKey)
        scheduleKeyMap(rig.subject, reach, mayRest)
      }
      if (rig.fill) {
        placeLamp(fill, rig.subject, reach, rig.fill, sky)
        fill.light.color.set(rig.fill.color ?? usualFill)
      }
      if (rig.rim) {
        placeLamp(rim, rig.subject, reach, rig.rim, sky)
        rim.light.color.set(rig.rim.color ?? usualRim)
      }
    },
    dispose: () => stands.forEach(({ light }) => light.dispose()),
  }
}
