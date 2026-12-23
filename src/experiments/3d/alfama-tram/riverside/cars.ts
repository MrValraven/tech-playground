import { SphereGeometry, Vector3 } from 'three'
import { block, placeAt } from '../geometryKit'
import { createPaintCollector } from './paintKit'
import type { PaintCollector } from './paintKit'
import { SHOULDER, curveThrough, plank, roundel, shell, shellStrip, stationsBetween, strut } from './shapeKit'
import type { Knot, ShellSection } from './shapeKit'
import { addWindowRider } from './windowRiders'

export const CAR = { length: 3.7, wheelRadius: 0.31, frontAxle: 1.16, rearAxle: -1.14, track: 0.68, headlight: new Vector3(1.8, 0.66, 0.5) }
export const VAN = { length: 4.7, wheelRadius: 0.35, frontAxle: 1.5, rearAxle: -1.4, track: 0.78, headlight: new Vector3(2.3, 0.78, 0.62) }
export const BUS = { length: 9.2, wheelRadius: 0.46, frontAxle: 2.95, rearAxle: -2.55, track: 0.98, headlight: new Vector3(4.6, 0.72, 0.86) }

const GLASS = { color: '#1a2a30', roughness: 0.06 }
const TRIM = { color: '#1d1f20', roughness: 0.7 }
const CHROME = { color: '#d5d8d6', roughness: 0.2, metalness: 0.85 }

interface ArchPlan {
  axles: number[]
  radius: number
  axleHeight: number
}

export function archedBottom(base: (x: number) => number, { axles, radius, axleHeight }: ArchPlan) {
  return (x: number) => {
    const axle = axles.find(position => Math.abs(position - x) < radius)
    if (axle === undefined) return base(x)
    return Math.max(base(x), axleHeight + Math.sqrt(radius * radius - (x - axle) ** 2))
  }
}

export function archStations(from: number, to: number, count: number, { axles, radius }: ArchPlan) {
  const dense = axles.flatMap(axle => stationsBetween(-1, 1, 10).map(share => axle + Math.sin((share * Math.PI) / 2) * radius * 0.999))
  const edges = axles.flatMap(axle => [axle - radius - 0.012, axle + radius + 0.012])
  const plain = stationsBetween(from, to, count).filter(x => axles.every(axle => Math.abs(axle - x) > radius + 0.03))
  return [...plain, ...dense, ...edges].filter(x => x >= from && x <= to).sort((left, right) => left - right)
}

function addLamps(paint: PaintCollector, front: Vector3, rearX: number, rearY: number, rearZ: number, size: number) {
  for (const side of [-1, 1]) {
    const lamp = (depth: number) => new SphereGeometry(size, 12, 8).scale(depth, 1, 1)
    paint.add(roundel(size * 1.18, 0.07, 16), { frame: placeAt(front.x - 0.06, front.y, side * front.z), ...CHROME })
    paint.add(lamp(0.45), { frame: placeAt(front.x, front.y, side * front.z), color: '#fff4dc', roughness: 0.12, glow: 4.5 })
    paint.add(block(0.05, size * 2, size * 1.1, rearX, rearY, side * rearZ), { color: '#d3251c', roughness: 0.25, glow: 1.4 })
    paint.add(block(0.056, size * 0.8, size * 1.12, rearX, rearY + size * 0.45, side * rearZ), { color: '#e62a1e', roughness: 0.25, isBrakeLight: true })
    paint.add(block(0.054, size * 0.5, size * 1.1, rearX, rearY - size * 1.2, side * rearZ), { color: '#f29a2e', roughness: 0.25 })
  }
}

function addPlate(paint: PaintCollector, x: number, y: number, facing: 1 | -1) {
  paint.add(block(0.015, 0.1, 0.44, x, y, 0), { color: '#f5f5f0', roughness: 0.4 })
  paint.add(block(0.018, 0.1, 0.05, x, y, facing * 0.2), { color: '#2350a8', roughness: 0.4 })
  for (let mark = 0; mark < 6; mark++) paint.add(block(0.019, 0.055, 0.03, x, y, -0.12 + mark * 0.055 + (mark > 1 ? 0.012 : 0)), { color: '#1d1f20' })
}

export interface CarTrim {
  bodyColor: string
  roofColor: string
  hasLivery: boolean
  hasTaxiSign: boolean
  hasRoofRack: boolean
}

export function createCar({ bodyColor, roofColor, hasLivery, hasTaxiSign, hasRoofRack }: CarTrim) {
  const paint = createPaintCollector()
  const arches: ArchPlan = { axles: [CAR.frontAxle, CAR.rearAxle], radius: 0.39, axleHeight: CAR.wheelRadius }
  const front = CAR.length / 2
  const topKnots: Knot[] = [[-1.85, 0.62], [-1.79, 0.78], [-1.62, 0.89], [-0.6, 0.91], [0.8, 0.89], [1.35, 0.81], [1.7, 0.7], [1.85, 0.52]]
  const widthKnots: Knot[] = [[-1.85, 0.62], [-1.72, 0.73], [-1.2, 0.785], [0, 0.79], [1.15, 0.775], [1.65, 0.7], [1.85, 0.56]]
  const top = curveThrough(topKnots)
  const width = curveThrough(widthKnots)
  const bottom = archedBottom(x => 0.21 + 0.12 * (Math.abs(x) / front) ** 6, arches)
  const body = { color: bodyColor, isLivery: hasLivery, roughness: 0.24 }
  const roof = { color: roofColor, isLivery: hasLivery && roofColor === bodyColor, roughness: 0.24 }

  const bodySection = (x: number): ShellSection => ({ bottom: bottom(x), top: top(x), halfWidth: width(x), corner: 0.15, crown: 0.045, lean: -0.02 })
  paint.add(shell(archStations(-front, front, 26, arches), bodySection), body)
  paint.add(block(3.1, 0.42, 1.06, 0, 0.42, 0), TRIM)

  const cabinTop = curveThrough([[-1.68, 0.84], [-1.5, 1.14], [-1.24, 1.38], [-0.8, 1.475], [-0.2, 1.49], [0.22, 1.43], [0.55, 1.2], [0.98, 0.86]])
  const cabin = (x: number, inset = 0): ShellSection => ({ bottom: 0.8, top: cabinTop(x) - inset, halfWidth: 0.72 - inset - 0.05 * (Math.abs(x + 0.35) / 1.3) ** 4, corner: 0.13, crown: 0.02, lean: 0.16 })
  paint.add(shell(stationsBetween(-1.66, 0.96, 18), x => cabin(x, 0.012)), GLASS)
  paint.add(
    shell(stationsBetween(-1.34, 0.26, 9), x => {
      const { top: height, crown } = cabin(x)
      return { bottom: height - 0.06, top: height + 0.012, halfWidth: 0.72 - 0.16 * (height - 0.93) + 0.008, corner: 0.13, crown }
    }),
    roof
  )
  const { sill, waist, cornerStart, cornerEnd } = SHOULDER
  const windowFrame = shellStrip(stationsBetween(-1.64, 0.95, 20), cabin, { from: cornerStart + 1, to: cornerEnd - 1, outset: 0.012 })
  const rearQuarter = shellStrip(stationsBetween(-1.64, -1.2, 5), cabin, { from: sill, to: cornerEnd - 1, outset: 0.01 })
  for (const strip of [...windowFrame, ...rearQuarter]) paint.add(strip, body)
  for (const x of [0.62, -0.4]) {
    for (const seam of shellStrip([x, x + 0.014], bodySection, { from: sill, to: waist + 1, outset: 0.004 })) paint.add(seam, { color: '#1c1614', roughness: 0.8 })
  }
  const spotOn = (x: number, height: number, side: number) => new Vector3(x, height, side * (0.722 - 0.16 * (height - 0.8) - 0.05 * (Math.abs(x + 0.35) / 1.3) ** 4))
  for (const side of [-1, 1]) {
    paint.add(plank(spotOn(-0.38, 0.88, side), spotOn(-0.4, 1.4, side), 0.075, 0.03), body)
    paint.add(block(2.45, 0.022, 0.02, -0.3, 0.9, side * 0.728), CHROME)
    paint.add(block(0.15, 0.024, 0.03, -0.2, 0.78, side * 0.8), CHROME)
    paint.add(new SphereGeometry(0.1, 9, 6).scale(0.55, 0.72, 1), { frame: placeAt(0.72, 0.97, side * 0.86), ...body })
    paint.add(block(1.5, 0.06, 0.05, 0.01, 0.27, side * 0.77), TRIM)
  }
  paint.add(shell(stationsBetween(1.62, 1.92, 3), x => ({ bottom: 0.32, top: 0.45, halfWidth: 0.72 - (x - 1.62) * 0.45, corner: 0.03 })), CHROME)
  paint.add(shell(stationsBetween(-1.92, -1.62, 3), x => ({ bottom: 0.34, top: 0.47, halfWidth: 0.72 + (x + 1.62) * 0.35, corner: 0.03 })), CHROME)
  paint.add(block(0.05, 0.1, 0.62, 1.79, 0.56, 0), TRIM)
  for (let bar = 0; bar < 3; bar++) paint.add(block(0.06, 0.012, 0.6, 1.795, 0.53 + bar * 0.03, 0), CHROME)
  addLamps(paint, CAR.headlight, -1.815, 0.66, 0.54, 0.105)
  addPlate(paint, 1.925, 0.385, 1)
  addPlate(paint, -1.845, 0.56, -1)
  for (const z of [-0.3, 0.12]) paint.add(plank(new Vector3(0.93, 0.915, z), new Vector3(0.68, 1.12, z + 0.26), 0.014, 0.014), TRIM)
  if (hasTaxiSign) {
    paint.add(block(0.14, 0.13, 0.42, -0.1, 1.58, 0), { color: '#fff3cf', roughness: 0.3, glow: 2.2 })
    paint.add(block(0.15, 0.03, 0.44, -0.1, 1.52, 0), TRIM)
  }
  if (hasRoofRack) {
    for (const x of [-0.95, -0.15]) paint.add(strut(new Vector3(x, 1.54, -0.56), new Vector3(x, 1.54, 0.56), 0.016, 5), CHROME)
    paint.add(block(0.75, 0.2, 0.62, -0.55, 1.66, 0.08), { color: '#9a5a2e', roughness: 0.6 })
    paint.add(block(0.5, 0.15, 0.4, -0.5, 1.83, 0), { color: '#3a6f78', roughness: 0.6 })
    for (const x of [-0.72, -0.36]) paint.add(block(0.03, 0.21, 0.635, x, 1.662, 0.08), { color: '#e0c48c' })
  }
  return paint.build()
}

export function createVan() {
  const paint = createPaintCollector()
  const arches: ArchPlan = { axles: [VAN.frontAxle, VAN.rearAxle], radius: 0.44, axleHeight: VAN.wheelRadius }
  const front = VAN.length / 2
  const body = { color: '#f4f1e8', roughness: 0.28 }
  const accent = { color: '#1f7a6d', roughness: 0.28 }
  const top = curveThrough([[-2.35, 1.12], [1.35, 1.12], [1.75, 1.05], [2.15, 0.9], [2.35, 0.66]])
  const width = curveThrough([[-2.35, 0.86], [-2.2, 0.9], [1.5, 0.9], [2.1, 0.84], [2.35, 0.7]])
  const bottom = archedBottom(() => 0.26, arches)
  paint.add(shell(archStations(-front, front, 24, arches), x => ({ bottom: bottom(x), top: top(x), halfWidth: width(x), corner: 0.1, crown: 0.03 })), body)
  paint.add(block(4, 0.5, 1.26, 0, 0.5, 0), TRIM)
  const loadTop = curveThrough([[-2.33, 2.02], [-2.2, 2.12], [0.3, 2.14], [0.72, 2.08]])
  paint.add(shell(stationsBetween(-2.33, 0.5, 8), x => ({ bottom: 1, top: loadTop(x), halfWidth: 0.9, corner: 0.16, crown: 0.02, lean: 0.045 })), body)
  const cabTop = curveThrough([[0.4, 2.1], [0.75, 2.07], [1.05, 1.88], [1.78, 1.02]])
  paint.add(shell(stationsBetween(0.42, 1.76, 10), x => ({ bottom: 0.95, top: cabTop(x) - 0.012, halfWidth: 0.885, corner: 0.13, crown: 0.02, lean: 0.06 })), GLASS)
  paint.add(shell(stationsBetween(0.42, 0.88, 4), x => ({ bottom: cabTop(x) - 0.16, top: cabTop(x) + 0.01, halfWidth: 0.845, corner: 0.15, crown: 0.02 })), body)
  for (const side of [-1, 1]) {
    paint.add(plank(new Vector3(1.74, 1.05, side * 0.87), new Vector3(0.86, 1.98, side * 0.82), 0.08, 0.05), body)
    paint.add(plank(new Vector3(0.52, 1.02, side * 0.893), new Vector3(0.5, 2, side * 0.85), 0.12, 0.03), body)
    paint.add(block(4, 0.12, 0.012, -0.2, 0.92, side * 0.902), accent)
    paint.add(block(1.75, 0.6, 0.012, -1.1, 1.52, side * 0.88), accent)
    for (let loaf = 0; loaf < 3; loaf++) {
      paint.add(new SphereGeometry(0.15, 10, 7).scale(1.5, 0.85, 0.12), { frame: placeAt(-1.62 + loaf * 0.52, 1.5, side * 0.888), color: '#f0c069', roughness: 0.5 })
    }
    for (const x of [1.32, 0.5, -0.25]) paint.add(block(0.012, 0.62, 0.006, x, 0.74, side * 0.903), TRIM)
    paint.add(block(1.2, 0.022, 0.014, -1.1, 1.13, side * 0.9), TRIM)
    paint.add(block(0.16, 0.03, 0.03, 0.68, 0.95, side * 0.91), TRIM)
    paint.add(block(0.1, 0.24, 0.14, 1.35, 1.24, side * 1), TRIM)
    paint.add(block(1.7, 0.09, 0.05, 0.05, 0.33, side * 0.89), TRIM)
  }
  paint.add(block(0.014, 1.5, 0.014, -2.355, 1.25, 0), TRIM)
  for (const z of [-0.4, 0.4]) paint.add(block(0.016, 0.42, 0.52, -2.35, 1.6, z), GLASS)
  paint.add(shell(stationsBetween(2.1, 2.45, 3), x => ({ bottom: 0.3, top: 0.52, halfWidth: 0.86 - (x - 2.1) * 0.4, corner: 0.04 })), TRIM)
  paint.add(block(0.14, 0.2, 1.72, -2.36, 0.42, 0), TRIM)
  paint.add(block(0.04, 0.13, 0.8, 2.3, 0.76, 0), TRIM)
  addLamps(paint, VAN.headlight, -2.35, 0.86, 0.78, 0.115)
  addPlate(paint, 2.455, 0.42, 1)
  addPlate(paint, -2.435, 0.44, -1)
  return paint.build()
}

const SEGMENTS_OF: Record<string, string> = { '2': 'abged', '7': 'abc', '8': 'abcdefg' }

function addRouteNumber(paint: PaintCollector, x: number, y: number, z: number, size: number, facing: 1 | -1, digits: string) {
  const half = size / 2
  const bars: Record<string, [number, number, boolean]> = {
    a: [0, size, true],
    b: [half * 0.62, half * 1.5, false],
    c: [half * 0.62, half * 0.5, false],
    d: [0, 0, true],
    e: [-half * 0.62, half * 0.5, false],
    f: [-half * 0.62, half * 1.5, false],
    g: [0, half, true],
  }
  ;[...digits].forEach((digit, index) => {
    const center = (index - (digits.length - 1) / 2) * size * 0.92
    for (const name of SEGMENTS_OF[digit]) {
      const [across, up, isFlat] = bars[name]
      paint.add(block(0.02, isFlat ? size * 0.13 : half * 0.8, isFlat ? half * 1.05 : size * 0.13, x, y + up - half, z - facing * (center + across)), { color: '#ffb52e', roughness: 0.3, glow: 3 })
    }
  })
}

export function createBus() {
  const paint = createPaintCollector()
  const arches: ArchPlan = { axles: [BUS.frontAxle, BUS.rearAxle], radius: 0.57, axleHeight: BUS.wheelRadius }
  const front = BUS.length / 2
  const yellow = { color: '#ffbf14', roughness: 0.28 }
  const white = { color: '#f6f3ea', roughness: 0.32 }
  const nose = (x: number) => 1.16 - 0.13 * (Math.abs(x) / front) ** 14
  const bottom = archedBottom(() => 0.28, arches)
  paint.add(shell(archStations(-front, front, 22, arches), x => ({ bottom: bottom(x), top: 1.2, halfWidth: nose(x), corner: 0.02 })), yellow)
  paint.add(block(8, 0.7, 1.6, 0, 0.62, 0), TRIM)
  const ends = [-1, -0.985, -0.95, -0.85, 0, 0.85, 0.95, 0.985, 1]
  paint.add(shell(ends.map(share => share * (front - 0.035)), x => ({ bottom: 1.15, top: 2.42, halfWidth: nose(x) - 0.035, corner: 0.02 })), { color: '#1c282d', roughness: 0.07 })
  paint.add(shell(ends.map(share => share * front), x => ({ bottom: 2.36, top: 2.86, halfWidth: nose(x), corner: 0.17, crown: 0.03 })), yellow)
  paint.add(shell(ends.map(share => share * 3.4), () => ({ bottom: 2.84, top: 3.06, halfWidth: 0.72, corner: 0.09 })), white)
  const panes = 7
  for (const side of [-1, 1]) {
    for (let pane = 0; pane < panes; pane++) {
      const x = -3.66 + pane * 1.12
      paint.add(block(0.98, 0.96, 0.02, x, 1.76, side * 1.128), { color: '#26363c', roughness: 0.07, glow: 0.95, isLitWindow: true })
      if (pane % 3 !== 2) {
        addWindowRider(paint, { x: x + (pane % 2 ? 0.16 : -0.14), y: 1.3, z: side * 1.141, seat: pane + (side === 1 ? 0 : 2) })
      }
      paint.add(block(0.13, 1.18, 0.05, x + 0.56, 1.78, side * 1.13), TRIM)
    }
    paint.add(block(8.7, 0.1, 0.012, 0, 0.98, side * 1.158), white)
    for (const door of side === 1 ? [3.95, 0.25] : []) {
      paint.add(block(0.92, 1.92, 0.03, door, 1.32, side * 1.158), { color: '#26343a', roughness: 0.1 })
      for (const edge of [-0.47, 0, 0.47]) paint.add(block(0.05, 1.98, 0.045, door + edge, 1.34, side * 1.16), TRIM)
    }
    paint.add(plank(new Vector3(4.5, 2.5, side * 1.02), new Vector3(4.82, 2.3, side * 1.3), 0.04, 0.04), TRIM)
    paint.add(block(0.09, 0.42, 0.2, 4.84, 2.08, side * 1.32), TRIM)
    paint.add(block(0.02, 0.36, 0.16, 4.79, 2.08, side * 1.32), CHROME)
  }
  paint.add(block(0.03, 1.18, 1.84, front + 0.005, 1.76, 0), { color: '#22343c', roughness: 0.05, glow: 0.22, isLitWindow: true })
  paint.add(block(0.04, 0.36, 1.7, front + 0.01, 2.56, 0), { color: '#121314', roughness: 0.25 })
  addRouteNumber(paint, front + 0.035, 2.56, 0, 0.23, 1, '728')
  paint.add(block(0.04, 0.32, 0.7, -front - 0.01, 2.56, 0), { color: '#121314', roughness: 0.25 })
  addRouteNumber(paint, -front - 0.035, 2.56, 0, 0.2, -1, '728')
  paint.add(block(0.03, 0.85, 1.5, -front - 0.005, 1.86, 0), { color: '#1c2b31', roughness: 0.08 })
  paint.add(block(0.02, 0.34, 1.3, -front - 0.01, 0.75, 0), TRIM)
  for (const end of [-1, 1]) paint.add(shell(stationsBetween(-0.12, 0.12, 2), x => ({ bottom: 0.24, top: 0.5, halfWidth: 1.08 - Math.abs(x) * 0.6, corner: 0.05 })), { frame: placeAt(end * (front - 0.02), 0, 0), ...TRIM })
  addLamps(paint, BUS.headlight, -front - 0.02, 1.15, 0.92, 0.125)
  addPlate(paint, front + 0.11, 0.36, 1)
  addPlate(paint, -front - 0.13, 0.36, -1)
  for (const z of [-0.5, 0.5]) paint.add(plank(new Vector3(front + 0.03, 1.22, z), new Vector3(front + 0.03, 1.8, z + 0.3), 0.02, 0.02), TRIM)
  return paint.build()
}
