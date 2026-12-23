import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import type { Group } from 'three'
import LanternGlows from '../../../alfama-tram/LanternGlows'
import { lanternLight } from '../../../alfama-tram/lanternLight'
import StreetLamps from '../../../alfama-tram/StreetLamps'
import { createCityScene } from './cityScene'
import { LANTERN_STRENGTH } from './streets'

const LAMP_REACH = 11
const GLOW_SIZE = 2.2
const AFTER_THE_PICTURE = 2

export default function FilmCity() {
  const city = useMemo(() => createCityScene(), [])
  const lanternGlowsRef = useRef<Group>(null)

  useEffect(() => {
    lanternLight.volume.value = city.lanternVolume
    return () => city.dispose()
  }, [city])

  useFrame(() => {
    const areLampsSeen = city.areLampsSeen()
    city.followLamps(areLampsSeen)
    if (lanternGlowsRef.current) lanternGlowsRef.current.visible = areLampsSeen
  })

  useFrame(() => city.startCulling(), AFTER_THE_PICTURE)

  return (
    <>
      <primitive object={city.group} />
      <StreetLamps positions={city.lamps} strength={LANTERN_STRENGTH} reach={LAMP_REACH} />
      <group ref={lanternGlowsRef}>
        <LanternGlows positions={city.glowSpots} size={GLOW_SIZE} />
      </group>
    </>
  )
}
