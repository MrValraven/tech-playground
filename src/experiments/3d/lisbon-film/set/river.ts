import { Group, MathUtils, Vector4 } from 'three'
import { ambience } from '../../alfama-tram/ambience'
import { createGulls } from '../../alfama-tram/riverside/gulls'
import { createLightField } from '../../alfama-tram/riverside/lightField'
import { createRiversideFleet } from '../../alfama-tram/riverside/models'
import { lampGlow } from '../../alfama-tram/riverside/paintKit'
import { createWaterStair, furnishQuay, quayLampPositions } from '../../alfama-tram/riverside/quayside'
import { MOVING_LANTERNS, boatPaints, createRiverTraffic } from '../../alfama-tram/riverside/riverTraffic'
import { createRiverWater } from '../../alfama-tram/riverside/riverWater'
import type { FilmPart } from '../stage/filmPart'

const LIGHT_CAPACITY = 100
const TRAFFIC = 0.15
const LONGEST_SAIL = 0.5

const DUSK_SENDS_GULLS_HOME = 0.5

export interface FilmRiver extends FilmPart {
  sailTo: (filmTime: number) => void
}

export function createFilmRiver(): FilmRiver {
  const fleet = createRiversideFleet()
  const lights = createLightField(LIGHT_CAPACITY)
  const gulls = createGulls()
  const stair = createWaterStair()
  const lamps = [...quayLampPositions, ...Array.from({ length: MOVING_LANTERNS }, () => new Vector4(0, 0, 0, 0))]
  const water = createRiverWater(boatPaints, lamps)
  furnishQuay(fleet, lights)
  const boats = createRiverTraffic(fleet, lights, water, lamps, quayLampPositions.length)
  const group = new Group()
  group.add(water.group, fleet.mesh, stair, gulls.mesh, lights.mesh)
  let unsailedSeconds = 0

  return {
    group,
    reset() {
      boats.rewind(TRAFFIC)
      unsailedSeconds = 0
    },
    sailTo(filmTime) {
      for (let remaining = filmTime; remaining > 0; remaining -= LONGEST_SAIL) boats.advance(Math.min(LONGEST_SAIL, remaining), TRAFFIC)
    },
    advance(frameTime) {
      unsailedSeconds += frameTime
    },
    show() {
      lampGlow.value = MathUtils.smoothstep(ambience.sky.nightShare, 0.2, 0.5)
      boats.advance(unsailedSeconds, TRAFFIC)
      unsailedSeconds = 0
      gulls.advance(0)
      gulls.mesh.visible = ambience.sky.nightShare < DUSK_SENDS_GULLS_HOME
      water.update()
      lights.update()
    },
    dispose() {
      stair.geometry.dispose()
      for (const part of [fleet, lights, gulls, water]) part.dispose()
    },
  }
}
