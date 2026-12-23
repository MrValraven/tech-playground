import { TorusGeometry, Vector3 } from 'three'
import { block, column, placeAt } from '../geometryKit'
import { addFlag } from './fishingBoats'
import { createPaintCollector } from './paintKit'
import type { PaintCollector } from './paintKit'
import { addBust, addStanding, ball, shell, stationsBetween, strut } from './shapeKit'
import type { Look, ShellSection } from './shapeKit'
import { addWindowRider } from './windowRiders'

export const FERRY = { length: 15.6, beam: 3.7, height: 5.6 }

const ORANGE = '#f0641e'
const WHITE = '#f7f4ea'
const DECK = '#6f8f86'
const GLASS = '#2a4047'
const SALOON = { half: 5.7, sill: 1.72, head: 2.42, floor: 1.02, roof: 2.72, halfWidth: 1.56 }
const UPPER = { half: 2.7, sill: 3.55, head: 4.12, floor: 2.8, roof: 4.36, halfWidth: 1.16 }

const passengers: { x: number; z: number; look: Look }[] = [
  { x: -4.6, z: 0.7, look: { coat: '#c23f37', hair: '#2c1d15', skin: '#d3a07a' } },
  { x: -4.6, z: -0.2, look: { coat: '#e6d2a0', hair: '#5d3a1e', skin: '#9b6844' } },
  { x: -3.7, z: -0.8, look: { coat: '#33608a', hair: '#1c1614', skin: '#e2b592' } },
  { x: 3.7, z: 0.75, look: { coat: '#5a8f5b', hair: '#c9c2b4', skin: '#d9a783' } },
  { x: 4.6, z: 0.15, look: { coat: '#8b5a9b', hair: '#241812', skin: '#784b31' } },
  { x: 4.6, z: -0.75, look: { coat: '#f0ede4', hair: '#8a4a22', skin: '#e8bf9f' } },
]

const planShare = (x: number) => 1 - Math.min(1, Math.abs(x) / (FERRY.length / 2)) ** 4.2
const hullHalfWidth = (x: number, outset = 0) => 0.34 + (FERRY.beam / 2 - 0.34) * planShare(x) + outset
const sheer = (x: number) => 0.42 * (Math.abs(x) / (FERRY.length / 2)) ** 3

function addHull(paint: PaintCollector) {
  const stations = stationsBetween(-FERRY.length / 2, FERRY.length / 2, 26)
  const layer = (bottom: number, top: number, outset: number, isSheered: boolean) => (x: number): ShellSection => ({
    bottom: bottom + (isSheered ? sheer(x) : 0),
    top: top + sheer(x),
    halfWidth: hullHalfWidth(x, outset),
    corner: 0.02,
  })
  const inward = stations.map(x => x * 0.965)
  paint.add(shell(inward, layer(-0.7, 0.2, -0.07, false)), { color: '#5c2a22', roughness: 0.6 })
  paint.add(shell(stations, layer(0.1, 0.86, 0, true)), { color: ORANGE, roughness: 0.34 })
  paint.add(shell(stations, layer(0.44, 0.5, 0.05, true)), { color: '#f7f4ea', roughness: 0.4 })
  paint.add(shell(stations, layer(0.86, 1.02, 0.03, true)), { color: WHITE, roughness: 0.4 })
  paint.add(shell(inward, x => ({ bottom: 0.9, top: 1.025 + sheer(x), halfWidth: hullHalfWidth(x, -0.09), corner: 0.01 })), { color: DECK, roughness: 0.85 })
  for (const side of [-1, 1]) {
    for (let fender = 0; fender < 9; fender++) {
      const x = -5.2 + fender * 1.3
      paint.add(new TorusGeometry(0.17, 0.065, 6, 12), { frame: placeAt(x, 0.52, side * hullHalfWidth(x, 0.09)), color: '#17181a', roughness: 0.95 })
    }
  }
}

function addSaloon(paint: PaintCollector, room: typeof SALOON, panes: number) {
  const { half, sill, head, floor, roof, halfWidth } = room
  const layer = (bottom: number, top: number, inset: number) => (x: number): ShellSection => ({
    bottom,
    top,
    halfWidth: halfWidth - inset - 0.5 * Math.max(0, Math.abs(x) / half) ** 10,
    corner: 0.03,
  })
  const stations = [-1, -0.97, -0.9, -0.8, -0.4, 0, 0.4, 0.8, 0.9, 0.97, 1].map(share => share * half)
  const inner = stations.map(x => x * 0.994)
  paint.add(shell(stations, layer(floor, sill, 0)), { color: WHITE, roughness: 0.42 })
  paint.add(shell(inner, layer(sill - 0.02, head + 0.02, 0.05)), { color: GLASS, roughness: 0.08, glow: 1.1, isLitWindow: true })
  paint.add(shell(stations, layer(head, roof, 0)), { color: WHITE, roughness: 0.42 })
  const spacing = (half * 1.84) / panes
  for (const side of [-1, 1]) {
    for (let pillar = 0; pillar <= panes; pillar++) {
      const x = -half * 0.92 + pillar * spacing
      paint.add(block(0.1, head - sill + 0.04, 0.07, x, (head + sill) / 2, side * (halfWidth - 0.03 - 0.5 * (Math.abs(x) / half) ** 10)), { color: WHITE, roughness: 0.42 })
    }
    for (let pane = 0; pane < panes; pane += 1) {
      const x = -half * 0.92 + (pane + 0.5) * spacing
      if (pane % 3 === 1) continue
      const seat = x + (pane % 2 ? 0.12 : -0.1)
      const glassFace = side * (halfWidth - 0.03 - 0.5 * (Math.abs(seat) / half) ** 10)
      addWindowRider(paint, { x: seat, y: sill + 0.02, z: glassFace, seat: pane + (side === 1 ? 0 : 2), scale: 0.84 })
    }
    paint.add(block(half * 1.8, 0.09, 0.02, 0, floor + 0.34, side * (halfWidth + 0.005)), { color: ORANGE, roughness: 0.4 })
  }
  for (const end of [-1, 1]) {
    paint.add(block(0.05, head - sill, 0.08, end * half * 0.985, (head + sill) / 2, 0), { color: WHITE })
    paint.add(block(0.04, 1.15, 0.62, end * (half + 0.005), floor + 0.6, 0), { color: ORANGE, roughness: 0.4 })
  }
}

function addRailing(paint: PaintCollector, corners: [number, number][], base: number, height: number) {
  corners.slice(1).forEach(([x, z], index) => {
    const [fromX, fromZ] = corners[index]
    for (const lift of [0.5, 1]) {
      paint.add(strut(new Vector3(fromX, base + height * lift, fromZ), new Vector3(x, base + height * lift, z), lift === 1 ? 0.026 : 0.014, 5), { color: WHITE, roughness: 0.4 })
    }
    const posts = Math.max(1, Math.round(Math.hypot(x - fromX, z - fromZ) / 0.62))
    for (let post = 0; post <= posts; post++) {
      const share = post / posts
      paint.add(column(0.016, 0.016, height, fromX + (x - fromX) * share, base + height / 2, fromZ + (z - fromZ) * share, 5), { color: WHITE, roughness: 0.4 })
    }
  })
}

function addLifebuoy(paint: PaintCollector, x: number, y: number, z: number) {
  const frame = placeAt(x, y, z)
  paint.add(new TorusGeometry(0.2, 0.05, 6, 16), { frame, color: ORANGE, roughness: 0.5 })
  for (let band = 0; band < 4; band++) {
    const angle = Math.PI / 4 + (band * Math.PI) / 2
    paint.add(ball(0.064, Math.cos(angle) * 0.2, Math.sin(angle) * 0.2, 0, 6, 4), { frame, color: WHITE })
  }
}

export function createFerry() {
  const paint = createPaintCollector()
  addHull(paint)
  addSaloon(paint, SALOON, 11)
  const deckStations = [-1, -0.95, -0.8, 0, 0.8, 0.95, 1].map(share => share * 6.15)
  paint.add(shell(deckStations, x => ({ bottom: 2.7, top: 2.8, halfWidth: 1.72 - 0.42 * (Math.abs(x) / 6.15) ** 8, corner: 0.03 })), { color: WHITE, roughness: 0.45 })
  paint.add(shell(deckStations.map(x => x * 0.98), x => ({ bottom: 2.78, top: 2.812, halfWidth: 1.66 - 0.42 * (Math.abs(x) / 6.15) ** 8, corner: 0.01 })), { color: DECK, roughness: 0.85 })
  addSaloon(paint, UPPER, 5)
  paint.add(shell([-3, -2.9, 0, 2.9, 3], () => ({ bottom: 4.34, top: 4.44, halfWidth: 1.38, corner: 0.03, crown: 0.03 })), { color: ORANGE, roughness: 0.4 })

  paint.add(shell(stationsBetween(-0.95, 0.95, 4), () => ({ bottom: 4.42, top: 4.86, halfWidth: 0.88, corner: 0.02 })), { color: WHITE, roughness: 0.42 })
  paint.add(shell(stationsBetween(-0.9, 0.9, 4), () => ({ bottom: 4.84, top: 5.36, halfWidth: 0.83, corner: 0.02, lean: -0.08 })), { color: '#26414a', roughness: 0.07, glow: 0.15, isLitWindow: true })
  for (const x of [-0.92, 0, 0.92]) for (const side of [-1, 1]) paint.add(block(0.07, 0.52, 0.07, x, 5.1, side * 0.85), { color: WHITE })
  paint.add(shell(stationsBetween(-1.15, 1.15, 4), () => ({ bottom: 5.34, top: 5.46, halfWidth: 1.05, corner: 0.04, crown: 0.04 })), { color: WHITE, roughness: 0.42 })
  paint.add(strut(new Vector3(0, 5.45, 0), new Vector3(0, 7, 0), 0.05, 7, 0.028), { color: WHITE })
  paint.add(block(0.08, 0.07, 1.1, 0, 6.3, 0), { color: WHITE })
  paint.add(block(0.1, 0.09, 0.9, 0.32, 5.7, 0), { color: '#e9ecec' })
  paint.add(ball(0.075, 0, 7.02, 0), { color: '#fff1d0', glow: 5 })
  addFlag(paint, new Vector3(-0.03, 6.92, 0), 0.75, 0.46)
  for (const end of [-1, 1]) {
    paint.add(column(0.24, 0.3, 1, end * 1.95, 4.92, 0, 16).scale(1, 1, 1), { color: ORANGE, roughness: 0.4 })
    paint.add(column(0.25, 0.245, 0.24, end * 1.95, 5.5, 0, 16), { color: '#1d1f21', roughness: 0.6 })
    paint.add(column(0.275, 0.28, 0.1, end * 1.95, 5.08, 0, 16), { color: WHITE })
    addRailing(paint, [[end * 2.9, -1.6], [end * 5.2, -1.6], [end * 5.95, -1.2], [end * 5.95, 1.2], [end * 5.2, 1.6], [end * 2.9, 1.6]], 2.81, 0.86)
    addRailing(paint, [[end * 5.9, -1.35], [end * 6.9, -0.95], [end * 7.4, -0.5], [end * 7.4, 0.5], [end * 6.9, 0.95], [end * 5.9, 1.35]], 1.3, 0.78)
    addLifebuoy(paint, end * 4.1, 3.2, 1.66)
    addLifebuoy(paint, end * 4.1, 3.2, -1.66)
    for (const x of [3.7, 4.6]) {
      paint.add(block(0.4, 0.06, 2.1, end * x, 3.2, 0), { color: '#b98048', roughness: 0.6 })
      paint.add(block(0.05, 0.4, 2.1, end * (x + 0.22), 3.42, 0), { color: '#b98048', roughness: 0.6 })
      for (const z of [-0.85, 0.85]) paint.add(block(0.3, 0.38, 0.06, end * x, 3, z), { color: '#3a4448' })
    }
    paint.add(column(0.09, 0.11, 0.26, end * 7.1, 1.5, 0.28, 8), { color: '#23282a', metalness: 0.4 })
    paint.add(column(0.09, 0.11, 0.26, end * 7.1, 1.5, -0.28, 8), { color: '#23282a', metalness: 0.4 })
  }
  for (const side of [-1, 1]) {
    for (const x of [-1.3, 1.3]) paint.add(column(0.17, 0.17, 0.62, 0, 0, 0, 12).rotateZ(Math.PI / 2), { frame: placeAt(x, 3.02, side * 1.45), color: '#f3f1ea', roughness: 0.4 })
  }
  for (const { x, z, look } of passengers) {
    addBust(paint, placeAt(x, 3.22, z, x > 0 ? 0 : Math.PI), look)
    paint.add(block(0.4, 0.13, 0.28, x + Math.sign(x) * 0.2, 3.28, z), { color: '#333b4b', roughness: 0.9 })
  }
  addStanding(paint, placeAt(5.55, 2.81, 0.7), { coat: '#d9843b', hair: '#1d1512', skin: '#a8714b' })
  addStanding(paint, placeAt(-5.55, 2.81, -0.5, Math.PI), { coat: '#d8dfe4', hair: '#6a3d1d', skin: '#e0b08c', trousers: '#6b5140' })
  addStanding(paint, placeAt(6.6, 1.24, 0.2), { coat: '#1f3350', hair: '#1f3350', skin: '#b97f58', trousers: '#1f2a3b' })
  return paint.build()
}
