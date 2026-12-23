import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Color, MathUtils, PerspectiveCamera, Vector3 } from 'three'
import type { DirectionalLight, HemisphereLight } from 'three'
import { ambience } from './ambience'
import { readSky } from './daylight'
import { lightWindows, soakSurfaces } from './finishes'
import { glowMaterial } from './glow'
import { lanternLight } from './lanternLight'
import { createSkyDome } from './skyDome'
import { fitSunShadow } from './sunShadow'
import { lightSigns } from './tramSigns'

const NEAR_PLANE = 1.2
const SUN_DISTANCE = 100
const STAGE_CENTER = new Vector3(0, 3, 0)
const RAIN_CLOUD = new Color('#8d98a3')
const REBAKE_THRESHOLD = 0.05

interface AtmosphereProps {
  hour: number
  breeze: number
  isRaining: boolean
}

export default function Atmosphere({ hour, breeze, isRaining }: AtmosphereProps) {
  const skyDome = useMemo(() => createSkyDome(), [])
  const sunRef = useRef<DirectionalLight>(null)
  const fillRef = useRef<HemisphereLight>(null)
  const fittedSunRef = useRef(new Vector3())
  const isShadowFrameRef = useRef(false)
  const shownHourRef = useRef(hour)
  const bakedRef = useRef({ hour: -1, wetness: -1 })

  useEffect(() => {
    const baked = bakedRef.current
    baked.hour = -1
    return () => skyDome.dispose()
  }, [skyDome])

  useFrame(({ scene, gl, camera }, elapsed) => {
    const frameTime = Math.min(elapsed, 0.1)
    const { sky, wetness, elapsed: clock, breeze: wind, gustPhase } = ambience
    if (scene.background) scene.background = null
    gl.shadowMap.autoUpdate = false
    isShadowFrameRef.current = !isShadowFrameRef.current
    if (isShadowFrameRef.current) gl.shadowMap.needsUpdate = true
    if (camera instanceof PerspectiveCamera && camera.near !== NEAR_PLANE) {
      camera.near = NEAR_PLANE
      camera.updateProjectionMatrix()
    }

    shownHourRef.current = MathUtils.damp(shownHourRef.current, hour, 5, frameTime)
    if (Math.abs(shownHourRef.current - hour) < 0.004) shownHourRef.current = hour
    wetness.value = MathUtils.damp(wetness.value, isRaining ? 1 : 0, 1.8, frameTime)
    if (Math.abs(wetness.value - (isRaining ? 1 : 0)) < 0.003) wetness.value = isRaining ? 1 : 0
    wind.value = MathUtils.damp(wind.value, breeze, 3, frameTime)
    clock.value += frameTime
    gustPhase.value += frameTime * (0.5 + wind.value * 1.1)

    readSky(shownHourRef.current, sky)
    const cloudShare = wetness.value * (1 - sky.nightShare * 0.6)
    sky.sunStrength *= 1 - wetness.value * 0.72
    sky.zenith.lerp(RAIN_CLOUD, cloudShare * 0.6)
    sky.horizon.lerp(RAIN_CLOUD, cloudShare * 0.6)
    sky.skyFill.lerp(RAIN_CLOUD, cloudShare * 0.5)

    if (sunRef.current) {
      sunRef.current.color.copy(sky.sun)
      sunRef.current.intensity = sky.sunStrength
      sunRef.current.position.copy(sky.sunDirection).multiplyScalar(SUN_DISTANCE).add(STAGE_CENTER)
      if (!fittedSunRef.current.equals(sky.sunDirection)) {
        fittedSunRef.current.copy(sky.sunDirection)
        fitSunShadow(sunRef.current, sky.sunDirection)
      }
    }
    if (fillRef.current) {
      fillRef.current.color.copy(sky.skyFill)
      fillRef.current.groundColor.copy(sky.groundFill)
      fillRef.current.intensity = sky.fillStrength * (1 + cloudShare * 0.5)
    }
    scene.environmentIntensity = sky.reflectionStrength * (1 + wetness.value * 0.5)
    const lampShare = lightWindows(sky.nightShare)
    lightSigns(lampShare)
    lanternLight.share.value = lampShare
    glowMaterial.uniforms.lampShare.value = lampShare
    glowMaterial.uniforms.wetness.value = wetness.value
    soakSurfaces(wetness.value)

    const baked = bakedRef.current
    const isSettled = shownHourRef.current === hour && baked.hour !== hour
    const isDrifted =
      Math.abs(baked.hour - shownHourRef.current) > REBAKE_THRESHOLD || Math.abs(baked.wetness - wetness.value) > 0.08
    if (isSettled || isDrifted) {
      scene.environment = skyDome.bake(gl, sky)
      baked.hour = shownHourRef.current
      baked.wetness = wetness.value
    }
  })

  return (
    <>
      <directionalLight
        ref={sunRef}
        castShadow
        shadow-mapSize={[8192, 4096]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.035}
        shadow-radius={2.2}
      >
        <object3D attach="target" position={STAGE_CENTER} />
      </directionalLight>
      <hemisphereLight ref={fillRef} />
    </>
  )
}
