import { Group, MathUtils, Vector4 } from 'three'
import { ambience } from '../ambience'
import { createGulls } from './gulls'
import { createLightField } from './lightField'
import { createRiversideFleet } from './models'
import { lampGlow } from './paintKit'
import { createWaterStair, furnishQuay, quayLampPositions } from './quayside'
import { createRiverTraffic, MOVING_LANTERNS, boatPaints } from './riverTraffic'
import { createRiverWater } from './riverWater'
import { VEHICLE_COUNT, createRoadTraffic } from './roadTraffic'
import { createSpray } from './spray'

const LIGHT_CAPACITY = 100

export function createRiversideWorld() {
  const fleet = createRiversideFleet()
  const lights = createLightField(LIGHT_CAPACITY)
  const spray = createSpray(VEHICLE_COUNT)
  const gulls = createGulls()
  const stair = createWaterStair()
  const lamps = [...quayLampPositions, ...Array.from({ length: MOVING_LANTERNS }, () => new Vector4(0, 0, 0, 0))]
  const water = createRiverWater(boatPaints, lamps)
  furnishQuay(fleet, lights)
  const roadTraffic = createRoadTraffic(fleet, lights, spray)
  const riverTraffic = createRiverTraffic(fleet, lights, water, lamps, quayLampPositions.length)
  const group = new Group()
  group.add(water.group, fleet.mesh, stair, gulls.mesh, lights.mesh, spray.mesh)

  return {
    group,
    advance(frameTime: number, traffic: number) {
      lampGlow.value = MathUtils.smoothstep(ambience.sky.nightShare, 0.2, 0.5)
      roadTraffic.advance(frameTime, traffic)
      riverTraffic.advance(frameTime, traffic)
      gulls.advance(frameTime)
      water.update()
      lights.update()
      spray.update()
    },
    dispose() {
      stair.geometry.dispose()
      for (const part of [fleet, lights, spray, gulls, water]) part.dispose()
    },
  }
}
