import { createBus, createCar, createVan } from './cars'
import { createFerry } from './ferry'
import { createCabinBoat, createRowingBoat } from './fishingBoats'
import { createFleet } from './fleet'
import {
  createBollard,
  createFishCrate,
  createFloatBuoy,
  createLampPost,
  createLifebuoyPost,
  createLobsterPot,
  createNetHeap,
  createPerchedGull,
  createRope,
  createRopeCoil,
} from './quayModels'
import { createBarge, createBargeSails } from './sailingBarge'
import { createBicycle, createScooter, createTukTuk } from './smallVehicles'
import { createZebraCrossing } from './zebra'
import { createLimb, createPedalCrank, createRoadWheel, createSpokedWheel } from './wheels'

const FLEET_CAPACITY = 320

const models = {
  ferry: createFerry,
  barge: createBarge,
  bargeSails: createBargeSails,
  rowingBoat: createRowingBoat,
  cabinBoat: createCabinBoat,
  familyCar: () => createCar({ bodyColor: '#ffffff', roofColor: '#ffffff', hasLivery: true, hasTaxiSign: false, hasRoofRack: false }),
  holidayCar: () => createCar({ bodyColor: '#ffffff', roofColor: '#f7f2e4', hasLivery: true, hasTaxiSign: false, hasRoofRack: true }),
  taxi: () => createCar({ bodyColor: '#17191b', roofColor: '#3fae8a', hasLivery: false, hasTaxiSign: true, hasRoofRack: false }),
  van: createVan,
  bus: createBus,
  tukTuk: createTukTuk,
  scooter: () => createScooter('#d8b04a'),
  bicycle: createBicycle,
  roadWheel: createRoadWheel,
  spokedWheel: createSpokedWheel,
  pedalCrank: createPedalCrank,
  thigh: () => createLimb('#3d5a7a'),
  shin: () => createLimb('#3d5a7a'),
  lampPost: createLampPost,
  bollard: createBollard,
  fishCrate: createFishCrate,
  lobsterPot: createLobsterPot,
  netHeap: createNetHeap,
  ropeCoil: createRopeCoil,
  lifebuoyPost: createLifebuoyPost,
  floatBuoy: createFloatBuoy,
  rope: createRope,
  zebraCrossing: createZebraCrossing,
  perchedGull: createPerchedGull,
}

export type ModelName = keyof typeof models

export const createRiversideFleet = () => createFleet<ModelName>(models, FLEET_CAPACITY)

export type RiversideFleet = ReturnType<typeof createRiversideFleet>
