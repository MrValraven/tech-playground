import { SphereGeometry, TorusGeometry, Vector3 } from 'three'
import { block, column, latheProfile, placeAt } from '../geometryKit'
import { createHull } from './hulls'
import type { Hull } from './hulls'
import { createPaintCollector } from './paintKit'
import type { PaintCollector } from './paintKit'
import { addStanding, ball, pipe, plank, shell, stationsBetween, strut } from './shapeKit'

export const ROWING_BOAT = { length: 4.7, beam: 1.65, height: 0.85 }
export const CABIN_BOAT = { length: 6.4, beam: 2.1, height: 2.1, lantern: new Vector3(-0.35, 2.62, 0) }

function addBowEyes(paint: PaintCollector, hull: Hull, along: number, share: number, size: number) {
  for (const side of [-1, 1]) {
    const spot = hull.pointAt(along, share, side)
    const ahead = hull.pointAt(along + 0.05, share, side)
    const turn = Math.atan2(-(ahead.z - spot.z), ahead.x - spot.x)
    const frame = placeAt(spot.x, spot.y, spot.z, turn)
    const disc = (radius: number, lift: number) => new SphereGeometry(radius, 12, 8).scale(1.35, 0.8, 0.16).translate(0, 0, side * lift)
    paint.add(disc(size, 0.005), { frame, color: '#f7f2e4' })
    paint.add(disc(size * 0.52, size * 0.12), { frame, color: '#1d4f8f' })
    paint.add(disc(size * 0.24, size * 0.2), { frame, color: '#0d1014' })
  }
}

function addNetHeap(paint: PaintCollector, x: number, y: number, z: number, size: number, color: string) {
  const heap = new SphereGeometry(size, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5)
  const { position } = heap.attributes
  for (let vertex = 0; vertex < position.count; vertex++) {
    const angle = Math.atan2(position.getZ(vertex), position.getX(vertex))
    const lump = 1 + Math.sin(angle * 3.1) * 0.13 + Math.sin(angle * 5.7 + 1.2) * 0.09
    position.setXYZ(vertex, position.getX(vertex) * lump, position.getY(vertex) * 0.55 * lump, position.getZ(vertex) * lump * 0.9)
  }
  heap.computeVertexNormals()
  const frame = placeAt(x, y, z)
  paint.add(heap, { frame, color, roughness: 0.98 })
  for (let loop = 0; loop < 3; loop++) {
    const ring = new TorusGeometry(size * (0.82 - loop * 0.2), 0.022, 5, 18).rotateX(Math.PI / 2).translate(0.03 * loop, size * (0.2 + loop * 0.13), 0.02)
    paint.add(ring, { frame, color: '#cfc3a0', roughness: 0.95 })
  }
  for (let float = 0; float < 6; float++) {
    const angle = float * 1.05
    paint.add(ball(0.055, Math.cos(angle) * size * 0.95, size * 0.2, Math.sin(angle) * size * 0.85, 7, 5), { frame, color: '#ff7a1f', roughness: 0.5 })
  }
}

export function createRowingBoat() {
  const paint = createPaintCollector()
  const hull = createHull({
    length: ROWING_BOAT.length,
    beam: ROWING_BOAT.beam,
    freeboard: 0.46,
    draft: 0.24,
    bowRise: 0.42,
    sternRise: 0.1,
    bowRake: 0.28,
    bowFullness: 2.3,
    sternFullness: 2.6,
    sternWidth: 0.62,
  })
  hull.addOutside(paint, [
    { upTo: 0.42, color: '#7d2a20' },
    { upTo: 0.5, color: '#f4efe2' },
    { upTo: 0.8, color: '#fbf7ee', isLivery: true },
    { upTo: 0.88, color: '#e9b32c' },
    { upTo: 1, color: '#f4efe2' },
  ])
  hull.addInside(paint, 0.13, '#8fc0bd', '#a47c52')
  hull.addRail(paint, '#8c5a33')
  const waist = hull.halfBeam(0) * 0.93
  for (const [x, width] of [[-1.35, 0.8], [-0.2, 0.97], [1, 0.86]]) {
    paint.add(block(0.26, 0.04, waist * 2 * width, x, 0.36, 0), { color: '#b98a58', roughness: 0.7 })
  }
  for (let rib = 0; rib < 7; rib++) paint.add(block(0.04, 0.025, waist * 1.5, -1.6 + rib * 0.5, 0.145, 0), { color: '#7d5b39', roughness: 0.8 })
  for (const side of [-1, 1]) {
    const grip = new Vector3(-1.15, 0.6, side * 0.28)
    const blade = new Vector3(1.55, 0.72, side * 0.34)
    paint.add(strut(grip, blade, 0.024, 6), { color: '#d9b57c', roughness: 0.6 })
    paint.add(plank(blade, blade.clone().add(new Vector3(0.6, 0.02, side * 0.02)), 0.03, 0.15), { color: '#d9b57c', roughness: 0.6 })
    paint.add(new TorusGeometry(0.04, 0.012, 5, 10), { frame: placeAt(-0.55, 0.55, side * (waist - 0.02)), color: '#5a5d5e', metalness: 0.7 })
  }
  addNetHeap(paint, -1.75, 0.14, 0, 0.42, '#2f7d78')
  paint.add(latheProfile([[0.13, 0], [0.16, 0.26], [0.15, 0.27], [0.12, 0.03]], 12), { frame: placeAt(0.45, 0.14, 0.25), color: '#3a7bb0', roughness: 0.4 })
  paint.add(pipe([new Vector3(2.2, 0.8, 0), new Vector3(1.7, 0.5, 0.05), new Vector3(1.45, 0.17, 0.2), new Vector3(1.2, 0.16, -0.1)], 0.022, 14), { color: '#d8c79d', roughness: 0.9 })
  addBowEyes(paint, hull, 0.66, 0.72, 0.09)
  return paint.build()
}

export function createCabinBoat() {
  const paint = createPaintCollector()
  const hull = createHull({
    length: CABIN_BOAT.length,
    beam: CABIN_BOAT.beam,
    freeboard: 0.62,
    draft: 0.42,
    bowRise: 0.72,
    sternRise: 0.16,
    bowRake: 0.5,
    bowFullness: 2.2,
    sternFullness: 3,
    sternWidth: 0.7,
  })
  hull.addOutside(paint, [
    { upTo: 0.44, color: '#23323c' },
    { upTo: 0.49, color: '#f6f1e6' },
    { upTo: 0.78, color: '#ffffff', isLivery: true },
    { upTo: 0.86, color: '#f3b92f' },
    { upTo: 1, color: '#f6f1e6' },
  ])
  hull.addInside(paint, 0.22, '#e9e2cf', '#9a7a55')
  hull.addRail(paint, '#c23a2c', 0.09, 0.07)
  addBowEyes(paint, hull, 0.68, 0.74, 0.13)

  const foredeck = stationsBetween(0.34, 0.93, 8)
  for (let index = 0; index < foredeck.length - 1; index++) {
    const from = hull.pointAt(foredeck[index], 0.93, 1, 0.05)
    const to = hull.pointAt(foredeck[index + 1], 0.93, 1, 0.05)
    paint.add(block(to.x - from.x, 0.04, (from.z + to.z) * 0.98, (from.x + to.x) / 2, (from.y + to.y) / 2, 0), { color: '#d8cfb8', roughness: 0.8 })
  }

  const cabin = (height: number, inset: number) => (x: number) => ({ bottom: 0.2, top: height - Math.abs(x) * 0.02, halfWidth: 0.6 - inset, corner: 0.09, lean: 0.05 })
  const cabinFrame = placeAt(-0.35, 0, 0)
  paint.add(shell(stationsBetween(-0.72, 0.72, 4), cabin(1.98, 0)), { frame: cabinFrame, color: '#f6f1e6', roughness: 0.4 })
  paint.add(shell(stationsBetween(-0.92, 0.95, 5), x => ({ bottom: 1.98, top: 2.08 - x * x * 0.03, halfWidth: 0.72, corner: 0.05, crown: 0.05 })), { frame: cabinFrame, color: '#c23a2c', roughness: 0.45 })
  for (const side of [-1, 1]) {
    for (const x of [-0.34, 0.34]) paint.add(block(0.46, 0.46, 0.03, x, 1.55, side * 0.545), { frame: cabinFrame, color: '#1f3036', roughness: 0.08, glow: 0.9, isLitWindow: true })
    paint.add(block(1.2, 0.07, 0.03, 0, 1.05, side * 0.575), { frame: cabinFrame, color: '#1f6fae' })
  }
  for (const z of [-0.27, 0.27]) paint.add(block(0.03, 0.46, 0.44, 0.725, 1.55, z), { frame: cabinFrame, color: '#1f3036', roughness: 0.08, glow: 0.9, isLitWindow: true })
  paint.add(block(0.03, 1.35, 0.5, -0.725, 0.95, 0.12), { frame: cabinFrame, color: '#1f6fae' })

  paint.add(strut(new Vector3(-0.75, 2.05, 0), new Vector3(-0.75, 3.35, 0), 0.035, 7, 0.022), { color: '#e8dfc8' })
  paint.add(strut(new Vector3(-0.75, 2.75, 0), new Vector3(-2.5, 3.05, 0), 0.028, 6, 0.02), { color: '#e8dfc8' })
  for (const end of [new Vector3(2.7, 1.35, 0), new Vector3(-2.9, 0.85, 0), new Vector3(-2.5, 3.05, 0)]) {
    paint.add(strut(new Vector3(-0.75, 3.3, 0), end, 0.009, 4), { color: '#2d2c2a' })
  }
  paint.add(column(0.07, 0.07, 0.13, -0.35, 2.21, 0, 10), { color: '#2d2c2a' })
  paint.add(ball(0.085, -0.35, 2.32, 0), { color: '#ffe0a8', glow: 5, roughness: 0.2 })
  addFlag(paint, new Vector3(-0.77, 3.28, 0), 0.5, 0.32)

  paint.add(new TorusGeometry(0.19, 0.05, 7, 16), { frame: placeAt(-0.35, 0.82, 0.63), color: '#f4f0e6' })
  for (const quarter of [0, 1, 2, 3]) {
    const angle = Math.PI / 4 + (quarter * Math.PI) / 2
    paint.add(ball(0.062, -0.35 + Math.cos(angle) * 0.19, 0.82 + Math.sin(angle) * 0.19, 0.63, 6, 5), { color: '#e2452c' })
  }
  addNetHeap(paint, -2.35, 0.24, -0.18, 0.5, '#3a6f9c')
  for (const [x, z, height] of [[-1.55, 0.5, 0], [-1.55, 0.5, 0.24], [-1.5, -0.5, 0]]) {
    paint.add(block(0.5, 0.2, 0.34, x, 0.36 + height, z), { color: height ? '#e8a13a' : '#3b8f86', roughness: 0.6 })
    paint.add(block(0.44, 0.02, 0.28, x, 0.47 + height, z), { color: '#c9d4d6', roughness: 0.35, metalness: 0.3 })
  }
  for (const side of [-1, 1]) {
    for (const along of [-0.55, 0.1]) {
      const spot = hull.pointAt(along, 0.66, side, -0.09)
      paint.add(new TorusGeometry(0.14, 0.055, 7, 14), { frame: placeAt(spot.x, spot.y, spot.z), color: '#1b1b1c', roughness: 0.95 })
    }
  }
  addStanding(paint, placeAt(-1.35, 0.23, -0.05, 0.4), { coat: '#e3b13a', hair: '#35506b', skin: '#c08a62', trousers: '#31445a' })
  return paint.build()
}

export function addFlag(paint: PaintCollector, corner: Vector3, width: number, height: number) {
  const swayAt = (x: number) => Math.max(0, -x / width) * 0.16
  const frame = placeAt(corner.x, corner.y, corner.z)
  const columns = 9
  const seam = 0.4
  for (let strip = 0; strip < columns; strip++) {
    const middle = (strip + 0.5) / columns
    const color = middle < seam ? '#0a6b3a' : '#d3202a'
    paint.add(block(width / columns, height, 0.006, -width * middle, -height / 2, 0), { frame, color, roughness: 0.85, swayAt })
  }
  const badge = new SphereGeometry(height * 0.2, 10, 8).scale(1, 1, 0.12).translate(-width * seam, -height / 2, 0)
  paint.add(badge, { frame, color: '#f2c230', roughness: 0.7, swayAt })
}

export const rowingLiveries = ['#ffffff', '#2f86b8', '#e8643f', '#55a88c']
export const cabinLiveries = ['#1f6fae', '#2d8f6f']
