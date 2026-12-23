import { SphereGeometry, TorusGeometry, Vector3 } from 'three'
import { block, column, latheProfile, placeAt } from '../geometryKit'
import { archStations, archedBottom } from './cars'
import { createPaintCollector } from './paintKit'
import type { PaintCollector } from './paintKit'
import { addBust, ball, curveThrough, pipe, plank, roundel, shell, stationsBetween, strut } from './shapeKit'
import type { Look } from './shapeKit'

export const TUK_TUK = { length: 2.9, wheelRadius: 0.24, frontAxle: 1.02, rearAxle: -0.86, track: 0.56, headlight: new Vector3(1.4, 0.72, 0) }
export const SCOOTER = { length: 1.8, wheelRadius: 0.22, frontAxle: 0.66, rearAxle: -0.58, headlight: new Vector3(0.68, 0.93, 0) }
export const BICYCLE = {
  length: 1.75,
  wheelRadius: 0.34,
  frontAxle: 0.55,
  rearAxle: -0.5,
  headlight: new Vector3(0.62, 0.88, 0),
  crank: new Vector3(-0.06, 0.3, 0),
  hip: new Vector3(-0.2, 0.96, 0),
  crankLength: 0.16,
  legSpread: 0.11,
  thigh: 0.44,
  shin: 0.45,
}

const TRIM = { color: '#1d1f20', roughness: 0.7 }
const CHROME = { color: '#d5d8d6', roughness: 0.2, metalness: 0.85 }
const TAIL = { color: '#d3251c', roughness: 0.25, glow: 1.4 }

function addArms(paint: PaintCollector, shoulder: Vector3, hand: Vector3, reachZ: number, color: string, skin: string) {
  for (const side of [-1, 1]) {
    const from = new Vector3(shoulder.x, shoulder.y, side * 0.17)
    const to = new Vector3(hand.x, hand.y, side * reachZ)
    const elbow = from.clone().lerp(to, 0.5).add(new Vector3(-0.02, -0.07, side * 0.05))
    paint.add(strut(from, elbow, 0.05, 6, 0.042), { color, roughness: 0.85 })
    paint.add(strut(elbow, to, 0.042, 6, 0.032), { color, roughness: 0.85 })
    paint.add(ball(0.042, to.x, to.y, to.z, 6, 5), { color: skin, roughness: 0.7 })
  }
}

function addSeatedLegs(paint: PaintCollector, hip: Vector3, knee: Vector3, foot: Vector3, color: string) {
  for (const side of [-1, 1]) {
    const spread = (point: Vector3) => new Vector3(point.x, point.y, point.z + side * 0.1)
    paint.add(strut(spread(hip), spread(knee), 0.075, 6, 0.06), { color, roughness: 0.9 })
    paint.add(strut(spread(knee), spread(foot), 0.058, 6, 0.045), { color, roughness: 0.9 })
    paint.add(block(0.2, 0.07, 0.085, foot.x + 0.04, foot.y, foot.z + side * 0.1), { color: '#2a211c' })
  }
}

function addPassenger(paint: PaintCollector, x: number, y: number, z: number, look: Look) {
  addBust(paint, placeAt(x, y, z), look)
  addSeatedLegs(paint, new Vector3(x, y + 0.08, z), new Vector3(x + 0.38, y + 0.08, z), new Vector3(x + 0.42, y - 0.28, z), look.trousers ?? '#3a4a60')
}

export function createTukTuk() {
  const paint = createPaintCollector()
  const yellow = { color: '#ffffff', isLivery: true, roughness: 0.28 }
  const arches = { axles: [TUK_TUK.rearAxle], radius: 0.33, axleHeight: TUK_TUK.wheelRadius }
  const bottom = archedBottom(() => 0.24, arches)
  paint.add(shell(archStations(-1.42, 0.05, 10, arches), x => ({ bottom: bottom(x), top: 0.8 - 0.06 * Math.max(0, -x - 1.1), halfWidth: 0.66, corner: 0.09 })), yellow)
  paint.add(block(1.2, 0.36, 0.86, -0.72, 0.42, 0), TRIM)
  paint.add(block(1.55, 0.06, 1.2, 0.35, 0.27, 0), { color: '#4a4744', roughness: 0.9 })
  const noseTop = curveThrough([[0.88, 1.06], [1.08, 1.02], [1.28, 0.84], [1.42, 0.52]])
  const noseWidth = curveThrough([[0.88, 0.6], [1.1, 0.54], [1.3, 0.38], [1.44, 0.17]])
  const noseBottom = curveThrough([[0.88, 0.24], [1, 0.42], [1.25, 0.5], [1.42, 0.44]])
  paint.add(shell(stationsBetween(0.88, 1.43, 10), x => ({ bottom: noseBottom(x), top: noseTop(x), halfWidth: noseWidth(x), corner: 0.2 })), yellow)
  paint.add(new TorusGeometry(0.3, 0.05, 6, 14, Math.PI).scale(1, 1, 1.9), { frame: placeAt(TUK_TUK.frontAxle, 0.24, 0), ...yellow })
  for (const side of [-1, 1]) {
    paint.add(block(0.86, 0.09, 0.05, 0.46, 0.34, side * 0.6), yellow)
    paint.add(strut(new Vector3(0.93, 1, side * 0.56), new Vector3(0.68, 1.78, side * 0.55), 0.024, 6), CHROME)
    paint.add(strut(new Vector3(-0.12, 0.78, side * 0.61), new Vector3(-0.12, 1.78, side * 0.57), 0.024, 6), CHROME)
    paint.add(strut(new Vector3(-1.36, 0.78, side * 0.6), new Vector3(-1.32, 1.78, side * 0.57), 0.024, 6), CHROME)
    paint.add(strut(new Vector3(-0.12, 1.02, side * 0.6), new Vector3(-1.35, 1.02, side * 0.6), 0.018, 5), CHROME)
    paint.add(block(0.05, 0.13, 0.1, 0.92, 1.24, side * 0.7), TRIM)
    paint.add(ball(0.045, 1.24, 0.86, side * 0.36, 8, 6), { color: '#f29a2e', roughness: 0.25 })
    paint.add(block(0.03, 0.18, 0.1, -1.425, 0.62, side * 0.5), TAIL)
    paint.add(block(0.034, 0.08, 0.1, -1.426, 0.66, side * 0.5), { color: '#e62a1e', isBrakeLight: true })
  }
  paint.add(strut(new Vector3(0.68, 1.76, -0.55), new Vector3(0.68, 1.76, 0.55), 0.024, 6), CHROME)
  paint.add(shell(stationsBetween(-1.46, 0.82, 8), x => ({ bottom: 1.74, top: 1.85 + 0.04 * (1 - ((x + 0.32) / 1.14) ** 2), halfWidth: 0.68, corner: 0.09, crown: 0.05 })), { color: '#f7f2e4', roughness: 0.75 })
  const scallops = 13
  for (const side of [-1, 1]) {
    for (let scallop = 0; scallop < scallops; scallop++) {
      const x = -1.36 + scallop * 0.172
      paint.add(block(0.15, 0.1, 0.014, x, 1.71, side * 0.68), { color: scallop % 2 ? '#c8372d' : '#f7f2e4', roughness: 0.85 })
    }
  }
  for (const [x, height, depth] of [[-1.18, 0.78, 0.09], [0.02, 0.72, 0.08]]) {
    paint.add(block(depth, 0.46, x < -1 ? 1.12 : 0.5, x, height + 0.3, 0), { color: '#a83229', roughness: 0.7 })
  }
  paint.add(block(0.48, 0.12, 1.12, -0.93, 0.8, 0), { color: '#a83229', roughness: 0.7 })
  paint.add(block(0.4, 0.12, 0.5, 0.24, 0.68, 0), { color: '#a83229', roughness: 0.7 })
  paint.add(block(0.32, 0.36, 0.42, 0.22, 0.44, 0), TRIM)
  paint.add(roundel(0.135, 0.06, 16), { frame: placeAt(1.33, 0.72, 0), ...CHROME })
  paint.add(new SphereGeometry(0.115, 12, 8).scale(0.45, 1, 1), { frame: placeAt(1.395, 0.72, 0), color: '#fff4dc', roughness: 0.12, glow: 4.5 })
  paint.add(pipe([new Vector3(0.72, 1.06, -0.34), new Vector3(0.82, 1.08, 0), new Vector3(0.72, 1.06, 0.34)], 0.02, 8), TRIM)
  addBust(paint, placeAt(0.2, 0.74, 0), { coat: '#2f6f9f', hair: '#e9dcc0', skin: '#b87c55' })
  addSeatedLegs(paint, new Vector3(0.24, 0.8, 0), new Vector3(0.62, 0.78, 0), new Vector3(0.74, 0.36, 0), '#3b3f4a')
  addArms(paint, new Vector3(0.24, 1.12, 0), new Vector3(0.72, 1.07, 0), 0.3, '#2f6f9f', '#b87c55')
  addPassenger(paint, -0.98, 0.86, -0.28, { coat: '#e98a7a', hair: '#6b3a1c', skin: '#e4b896' })
  addPassenger(paint, -0.98, 0.86, 0.28, { coat: '#f3eee0', hair: '#1e1512', skin: '#8a5636', trousers: '#7b8a5c' })
  return paint.build()
}

export function createScooter(coat: string) {
  const paint = createPaintCollector()
  const livery = { color: '#ffffff', isLivery: true, roughness: 0.24 }
  const tailTop = curveThrough([[-0.86, 0.6], [-0.7, 0.72], [-0.3, 0.74], [0, 0.7]])
  const tailWidth = curveThrough([[-0.86, 0.06], [-0.62, 0.2], [-0.3, 0.2], [0, 0.13]])
  const tailBottom = curveThrough([[-0.86, 0.5], [-0.6, 0.34], [-0.3, 0.26], [0, 0.24]])
  paint.add(shell(stationsBetween(-0.86, 0, 10), x => ({ bottom: tailBottom(x), top: tailTop(x), halfWidth: tailWidth(x), corner: 0.12 })), livery)
  paint.add(block(0.52, 0.06, 0.32, 0.2, 0.25, 0), livery)
  paint.add(plank(new Vector3(0.44, 0.26, 0), new Vector3(0.62, 0.9, 0), 0.05, 0.4), livery)
  paint.add(shell(stationsBetween(0.45, 0.88, 6), x => ({ bottom: 0.34 + (x - 0.45) * 0.1, top: 0.48 - 1.9 * (x - 0.64) ** 2, halfWidth: 0.1, corner: 0.07 })), livery)
  paint.add(strut(new Vector3(0.66, 0.24, 0), new Vector3(0.56, 0.98, 0), 0.03, 7), CHROME)
  paint.add(new SphereGeometry(0.12, 12, 8).scale(1, 0.85, 1.15), { frame: placeAt(0.6, 0.95, 0), ...livery })
  paint.add(new SphereGeometry(0.075, 10, 7).scale(0.5, 1, 1), { frame: placeAt(0.705, 0.95, 0), color: '#fff4dc', roughness: 0.12, glow: 4.5 })
  paint.add(strut(new Vector3(0.53, 1, -0.32), new Vector3(0.53, 1, 0.32), 0.018, 6), TRIM)
  for (const side of [-1, 1]) {
    paint.add(strut(new Vector3(0.55, 1, side * 0.22), new Vector3(0.52, 1.2, side * 0.29), 0.008, 4), CHROME)
    paint.add(ball(0.05, 0.52, 1.22, side * 0.29, 8, 6), TRIM)
  }
  paint.add(shell(stationsBetween(-0.72, -0.04, 6), x => ({ bottom: 0.71, top: 0.81 + (x < -0.5 ? 0.03 : 0), halfWidth: 0.15, corner: 0.05 })), { color: '#5b3524', roughness: 0.6 })
  paint.add(block(0.03, 0.07, 0.12, -0.86, 0.62, 0), TAIL)
  paint.add(block(0.034, 0.035, 0.12, -0.861, 0.63, 0), { color: '#e62a1e', isBrakeLight: true })
  paint.add(block(0.32, 0.3, 0.34, -0.74, 1.02, 0), { color: '#d8432f', roughness: 0.5 })
  paint.add(block(0.33, 0.05, 0.35, -0.74, 1.13, 0), { color: '#f7f2e4', roughness: 0.5 })
  addBust(paint, placeAt(-0.24, 0.8, 0), { coat, hair: '#f2efe6', skin: '#c48c64' })
  paint.add(new SphereGeometry(0.135, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), { frame: placeAt(-0.235, 1.46, 0), color: '#f2efe6', roughness: 0.25 })
  paint.add(new SphereGeometry(0.128, 10, 5, -0.9, 1.8, Math.PI * 0.4, Math.PI * 0.22).rotateY(Math.PI), { frame: placeAt(-0.215, 1.47, 0), color: '#1a2a30', roughness: 0.08 })
  addArms(paint, new Vector3(-0.2, 1.2, 0), new Vector3(0.5, 1.02, 0), 0.27, coat, '#c48c64')
  addSeatedLegs(paint, new Vector3(-0.22, 0.84, 0), new Vector3(0.2, 0.8, 0), new Vector3(0.24, 0.32, 0), '#36455c')
  return paint.build()
}

export function createBicycle() {
  const paint = createPaintCollector()
  const frame = { color: '#1f8f86', roughness: 0.25 }
  const { crank, wheelRadius, frontAxle, rearAxle, hip } = BICYCLE
  const head = new Vector3(0.42, 0.8, 0)
  const headLow = new Vector3(0.45, 0.66, 0)
  const seat = new Vector3(-0.19, 0.84, 0)
  const rear = new Vector3(rearAxle, wheelRadius, 0)
  const tubes: [Vector3, Vector3, number][] = [
    [crank, seat, 0.02],
    [crank, headLow, 0.022],
    [seat.clone().lerp(crank, 0.14), head, 0.02],
    [new Vector3(0.4, 0.92, 0), new Vector3(0.46, 0.62, 0), 0.02],
  ]
  for (const [from, to, radius] of tubes) paint.add(strut(from, to, radius, 7), frame)
  for (const side of [-1, 1]) {
    const beside = (point: Vector3) => new Vector3(point.x, point.y, side * 0.045)
    paint.add(strut(beside(rear), beside(crank), 0.011, 5), frame)
    paint.add(strut(beside(rear), beside(seat), 0.01, 5), frame)
    paint.add(strut(beside(headLow), new Vector3(frontAxle, wheelRadius, side * 0.045), 0.013, 5), frame)
    paint.add(strut(new Vector3(0.44, 0.96, 0), new Vector3(0.36, 0.99, side * 0.28), 0.013, 5), CHROME)
    paint.add(strut(new Vector3(0.36, 0.99, side * 0.2), new Vector3(0.34, 0.99, side * 0.3), 0.02, 6), { color: '#6b4226' })
  }
  paint.add(latheProfile([[0.02, 0], [0.09, 0.01], [0.1, 0.05], [0, 0.06]], 10).scale(1.4, 1, 0.8), { frame: placeAt(-0.2, 0.88, 0), color: '#6b4226' })
  paint.add(strut(seat, new Vector3(-0.2, 0.9, 0), 0.013, 5), CHROME)
  for (const axle of [frontAxle, rearAxle]) paint.add(new TorusGeometry(wheelRadius + 0.03, 0.02, 4, 14, Math.PI * 0.9).scale(1, 1, 1.4), { frame: placeAt(axle, wheelRadius, 0), ...frame })
  paint.add(ball(0.045, 0.62, 0.88, 0, 8, 6), { color: '#fff4dc', glow: 4, roughness: 0.15 })
  paint.add(block(0.03, 0.05, 0.05, -0.86, 0.6, 0), TAIL)
  paint.add(column(0.17, 0.13, 0.22, 0.64, 1.02, 0, 10).scale(1, 1, 1), { color: '#b98a55', roughness: 0.95 })
  for (const [x, z, color] of [[0.6, 0.05, '#f2efe6'], [0.68, -0.05, '#e46a7c'], [0.66, 0.08, '#f3c33f']] as [number, number, string][]) {
    paint.add(ball(0.06, x, 1.17, z, 7, 5), { color, roughness: 0.9 })
    paint.add(strut(new Vector3(x, 1.05, z), new Vector3(x, 1.15, z), 0.01, 4), { color: '#4f7a3c' })
  }
  const look = { coat: '#f0e6d0', hair: '#4a2716', skin: '#d9a27c' }
  addBust(paint, placeAt(hip.x, hip.y - 0.04, 0), look)
  addArms(paint, new Vector3(hip.x + 0.04, hip.y + 0.36, 0), new Vector3(0.36, 1, 0), 0.25, look.coat, look.skin)
  paint.add(column(0.115, 0.125, 0.09, hip.x - 0.01, hip.y + 0.72, 0, 12), { color: '#e6cf98', roughness: 0.95 })
  paint.add(column(0.21, 0.21, 0.018, hip.x, hip.y + 0.68, 0, 16), { color: '#e6cf98', roughness: 0.95 })
  return paint.build()
}
