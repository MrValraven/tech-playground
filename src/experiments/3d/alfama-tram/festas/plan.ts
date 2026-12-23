import { Matrix4, Vector3 } from 'three'
import { layOutFacade } from '../facade'
import { placeAt } from '../geometryKit'
import { housePlan } from '../housePlan'
import type { PlacedHouse } from '../housePlan'
import { SQUARE, garlandLines, spots } from '../neighbourhood'
import type { Spot, SpotKind } from '../neighbourhood'
import { crossAlleys } from './alleyGarlands'
import { layCafe, stackChairs } from './cafe'
import { createDressing } from './dressing'
import type { Dressing } from './dressing'
import { hangGarland } from './garlands'
import type { GarlandStyle } from './garlands'
import { fireUpGrill } from './grill'
import { buildKiosk } from './kiosk'
import { openShops } from './shopFronts'
import { squarePlan } from './squarePlan'
import { paintDanceFloor, raiseBuskerStage, scatterConfetti } from './stages'
import { BOUQUETS, fillFlowerBucket, potBasil, raiseStall } from './stalls'
import { plantPostbox, restFootball } from './streetDetails'
import { parkBicycle, parkScooter } from './vehicles'
import { rod } from './workshop'

type SpotDresser = (dressing: Dressing, frame: Matrix4, index: number) => void

const dressers: Partial<Record<SpotKind, SpotDresser>> = {
  cafe: layCafe,
  marketStall: raiseStall,
  grill: fireUpGrill,
  kiosk: buildKiosk,
  busker: raiseBuskerStage,
  dance: paintDanceFloor,
}

const frameOf = ({ position, turn }: Spot) => placeAt(position.x, position.y, position.z, turn)

function dressSpots(dressing: Dressing) {
  const seen = new Map<SpotKind, number>()
  for (const spot of spots) {
    const dress = dressers[spot.kind]
    if (!dress) continue
    const index = seen.get(spot.kind) ?? 0
    seen.set(spot.kind, index + 1)
    dress(dressing, frameOf(spot), index)
  }
}

const STREET_STYLES: GarlandStyle[] = ['fringes', 'pennants', 'lanterns']

function dressStreets(dressing: Dressing) {
  const lift = new Vector3(0, 0.22, 0)
  garlandLines.forEach(({ start, end }, index) => {
    hangGarland(dressing, start, end, STREET_STYLES[index % STREET_STYLES.length])
    hangGarland(dressing, start.clone().add(lift), end.clone().add(lift), 'bulbs')
  })
}

const alongEdge = (from: number, to: number, count: number) =>
  Array.from({ length: count }, (_, index) => from + ((to - from) * index) / (count - 1))

const POLE_HEIGHT = 5.1

function raisePole({ addSturdy, addFine }: Dressing, spot: Vector3, color: string) {
  const frame = placeAt(spot.x, spot.y, spot.z)
  addSturdy(frame, 'paint', color, [rod([0, 0, 0], [0, POLE_HEIGHT + 0.12, 0], 0.045, 8, 0.03)])
  addSturdy(frame, 'stone', '#cfc5b2', rod([0, 0, 0], [0, 0.22, 0], 0.17, 12, 0.13))
  addFine(frame, 'chalk', '#fbf5e6', alongEdge(0.6, POLE_HEIGHT - 0.4, 8).map(height => rod([0, height, 0], [0, height + 0.24, 0], 0.046, 8)))
  addFine(frame, 'brass', '#e2b04c', rod([0, POLE_HEIGHT + 0.1, 0], [0, POLE_HEIGHT + 0.3, 0], 0.035, 8, 0.002))
}

const POLE_COLORS = ['#c8372c', '#256b4c', '#2c6aa8', '#e0a02c']

function crownSquare(dressing: Dressing) {
  const raiseRow = (poles: typeof squarePlan.backPoles) =>
    poles.map(({ spot, order }) => {
      raisePole(dressing, spot, POLE_COLORS[order % POLE_COLORS.length])
      return spot.clone().setY(spot.y + POLE_HEIGHT)
    })
  const backRow = raiseRow(squarePlan.backPoles)
  const frontRow = raiseRow(squarePlan.frontPoles)
  const join = (start: Vector3, end: Vector3, style: GarlandStyle, drop = 0) =>
    hangGarland(dressing, start.clone().setY(start.y - drop), end.clone().setY(end.y - drop), style)

  frontRow.forEach((front, index) => {
    const nearest = [...backRow].sort((first, second) => first.distanceTo(front) - second.distanceTo(front)).slice(0, 2)
    nearest.forEach((back, side) => {
      join(back, front, side === index % 2 ? 'lanterns' : 'fringes')
      join(back, front, 'bulbs', 0.32)
    })
  })
  backRow.slice(1).forEach((pole, index) => join(backRow[index], pole, 'pennants', 0.1))
}

function furnishSquare(dressing: Dressing) {
  const { random } = dressing
  const { scooter, football, chairs, bicycle, flowers } = squarePlan
  const settle = (spot: Vector3 | undefined, dress: (frame: Matrix4) => void, turn = 0) => {
    if (spot) dress(placeAt(spot.x, spot.y, spot.z, turn))
  }

  settle(scooter, frame => parkScooter(dressing, frame, '#3f8f8a'), -Math.PI / 2)
  settle(football, frame => restFootball(dressing, frame))
  settle(chairs, frame => {
    stackChairs(dressing, standChair(frame, -0.3), 5, '#256b4c')
    stackChairs(dressing, standChair(frame, 0.32), 3, '#c8372c')
  })
  settle(bicycle, frame => parkBicycle(dressing, frame, '#c8372c', false))
  for (const spot of flowers) {
    settle(spot, frame => {
      fillFlowerBucket(dressing, standChair(frame, -0.28), BOUQUETS[Math.floor(random() * 6)], 1.1)
      fillFlowerBucket(dressing, standChair(frame, 0.02), BOUQUETS[Math.floor(random() * 6)], 1.25)
      potBasil(dressing, standChair(frame, 0.33), 1, 1.3)
    })
  }
  scatterConfetti(dressing, SQUARE, new Matrix4())
}

const DOOR_STEP = 0.14

function furnishRiverfront(dressing: Dressing, shops: Set<PlacedHouse>) {
  const freeWalls = housePlan
    .filter(house => house.row === 'riverside' && !shops.has(house))
    .sort((first, second) => Math.abs(first.frame.elements[12]) - Math.abs(second.frame.elements[12]))
    .flatMap(({ frame, design }) => {
      const lowWindow = layOutFacade(design).windows.find(({ y }) => y < 2)
      return lowWindow ? [frame.clone().multiply(placeAt(lowWindow.x, -DOOR_STEP, 0.33))] : []
    })
  const furnishings = [
    (frame: Matrix4) => parkBicycle(dressing, frame, '#2c6aa8', true),
    (frame: Matrix4) => plantPostbox(dressing, frame),
    (frame: Matrix4) => parkBicycle(dressing, frame, '#e0a02c', true),
  ]
  freeWalls.slice(0, furnishings.length).forEach((frame, index) => furnishings[index](frame))
}

const standChair = (frame: Matrix4, x: number) => frame.clone().multiply(placeAt(x, 0, 0))

export function dressNeighbourhood() {
  const dressing = createDressing(1306)
  dressSpots(dressing)
  dressStreets(dressing)
  crossAlleys(dressing)
  const shops = openShops(dressing)
  crownSquare(dressing)
  furnishSquare(dressing)
  furnishRiverfront(dressing, shops)
  return dressing.build()
}
