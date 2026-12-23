import { SphereGeometry, Vector3 } from 'three'
import { block, latheProfile, placeAt } from '../geometryKit'
import { loftSections } from '../loft'
import { addFlag } from './fishingBoats'
import { createHull } from './hulls'
import type { Hull } from './hulls'
import { createPaintCollector, softened } from './paintKit'
import type { PaintCollector } from './paintKit'
import { addStanding, ball, pipe, strut } from './shapeKit'

export const BARGE = { length: 10.8, beam: 2.9, height: 4.4, lantern: new Vector3(-4.7, 2.05, 0) }

const MAST_FOOT = new Vector3(1.15, 0.6, 0)
const MAST_HEAD = new Vector3(0.62, 9.1, 0)
const TANBARK = '#9c3f24'
const TANBARK_SEAM = '#83321c'

const mastPoint = (height: number) => MAST_FOOT.clone().lerp(MAST_HEAD, (height - MAST_FOOT.y) / (MAST_HEAD.y - MAST_FOOT.y))

interface SailCut {
  tack: Vector3
  throat: Vector3
  peak: Vector3
  clew: Vector3
  belly: number
}

const mainsail: SailCut = {
  tack: mastPoint(1.95).add(new Vector3(-0.14, 0, 0)),
  throat: mastPoint(6.5).add(new Vector3(-0.14, 0, 0)),
  peak: new Vector3(-3.1, 8.75, 0),
  clew: new Vector3(-4.35, 2.05, 0),
  belly: 0.85,
}
const foresail: SailCut = {
  tack: new Vector3(6.1, 2.05, 0),
  throat: mastPoint(8).add(new Vector3(0.16, 0, 0)),
  peak: mastPoint(8).add(new Vector3(0.12, -0.05, 0)),
  clew: new Vector3(1.7, 1.95, 0),
  belly: 0.6,
}

function addSail(paint: PaintCollector, { tack, throat, peak, clew, belly }: SailCut) {
  const columns = 11
  const rows = 14
  const pointOf = (across: number, up: number) => {
    const spot = tack.clone().lerp(clew, across).lerp(throat.clone().lerp(peak, across), up)
    spot.z += Math.sin(Math.PI * Math.min(1, across * 0.92 + 0.02)) * Math.sin(Math.PI * (0.08 + up * 0.84)) * belly
    spot.y += Math.sin(Math.PI * across) * (1 - up) * 0.22
    return spot
  }
  const sections = Array.from({ length: columns + 1 }, (_, columnIndex) =>
    Array.from({ length: rows + 1 }, (_, row) => pointOf(columnIndex / columns, row / rows))
  )
  const colorOfTriangle = (triangle: number) => (Math.floor(triangle / 2 / rows) % 2 === 0 ? TANBARK : TANBARK_SEAM)
  const swayAt = (x: number, y: number) => 0.05 + Math.max(0, (tack.x - x) / 5.5) * 0.09 * (y > 2 ? 1 : 0.4)
  for (const side of [sections, sections.toReversed()]) {
    paint.add(softened(loftSections(side), 1.2), { colorOfTriangle, roughness: 0.92, swayAt })
  }
  for (let reef = 1; reef <= 2; reef++) {
    for (let point = 1; point < columns; point++) {
      const spot = pointOf(point / columns, reef * 0.14)
      paint.add(block(0.018, 0.26, 0.018, spot.x, spot.y - 0.1, spot.z + 0.02), { color: '#e2d3b0', roughness: 0.9, swayAt })
    }
  }
}

export function createBargeSails() {
  const paint = createPaintCollector()
  addSail(paint, mainsail)
  addSail(paint, foresail)
  return paint.build()
}

function addPaintedBow(paint: PaintCollector, hull: Hull) {
  const petals = ['#f4c430', '#d8332c', '#f7f1e2', '#2f7fbf']
  for (const side of [-1, 1]) {
    const flowerAt = (along: number, share: number, size: number, petal: string, heart: string) => {
      const spot = hull.pointAt(along, share, side)
      const ahead = hull.pointAt(along + 0.04, share, side)
      const frame = placeAt(spot.x, spot.y, spot.z, Math.atan2(-(ahead.z - spot.z), ahead.x - spot.x))
      for (let leaf = 0; leaf < 6; leaf++) {
        const angle = (leaf / 6) * Math.PI * 2
        const shape = new SphereGeometry(size * 0.5, 7, 5).scale(1, 1, 0.14).translate(Math.cos(angle) * size * 0.62, Math.sin(angle) * size * 0.62, side * 0.012)
        paint.add(shape, { frame, color: petal, roughness: 0.4 })
      }
      paint.add(new SphereGeometry(size * 0.42, 8, 6).scale(1, 1, 0.3).translate(0, 0, side * 0.02), { frame, color: heart, roughness: 0.4 })
    }
    flowerAt(0.62, 0.72, 0.2, petals[0], petals[1])
    flowerAt(0.77, 0.75, 0.15, petals[2], petals[3])
    flowerAt(0.49, 0.72, 0.13, petals[1], petals[0])
    flowerAt(-0.72, 0.72, 0.14, petals[0], petals[1])
    flowerAt(-0.86, 0.74, 0.12, petals[2], petals[1])
    for (let diamond = 0; diamond < 13; diamond++) {
      const along = -0.6 + diamond * 0.083
      const spot = hull.pointAt(along, 0.74, side)
      const ahead = hull.pointAt(along + 0.03, 0.74, side)
      const frame = placeAt(spot.x, spot.y, spot.z, Math.atan2(-(ahead.z - spot.z), ahead.x - spot.x))
      const lozenge = new SphereGeometry(0.12, 4, 2).scale(1.3, 0.85, 0.12)
      paint.add(lozenge, { frame, color: petals[diamond % petals.length], roughness: 0.4 })
    }
  }
}

export function createBarge() {
  const paint = createPaintCollector()
  const hull = createHull({
    length: BARGE.length,
    beam: BARGE.beam,
    freeboard: 0.78,
    draft: 0.55,
    bowRise: 1.2,
    sternRise: 0.62,
    bowRake: 0.25,
    bowFullness: 3.2,
    sternFullness: 3.4,
    sternWidth: 0.42,
  })
  hull.addOutside(paint, [
    { upTo: 0.44, color: '#8c2f22' },
    { upTo: 0.48, color: '#f3ead4' },
    { upTo: 0.6, color: '#17191c' },
    { upTo: 0.63, color: '#f2c230' },
    { upTo: 0.86, color: '#1c5f8f' },
    { upTo: 0.89, color: '#f2c230' },
    { upTo: 1, color: '#c6322a' },
  ])
  addPaintedBow(paint, hull)
  hull.addInside(paint, 0.42, '#d9c9a2', '#a9855a', 0.09)
  hull.addRail(paint, '#2b2320', 0.13, 0.09)

  const stem = hull.pointAt(1, 1, 1)
  paint.add(strut(new Vector3(stem.x - 0.1, -0.1, 0), new Vector3(stem.x + 0.06, stem.y + 0.36, 0), 0.09, 8, 0.07), { color: '#c6322a', roughness: 0.4 })
  paint.add(ball(0.12, stem.x + 0.07, stem.y + 0.42, 0), { color: '#f2c230', roughness: 0.35 })
  paint.add(strut(new Vector3(stem.x - 1, stem.y - 0.02, 0.2), new Vector3(6.35, 2.12, 0), 0.075, 8, 0.045), { color: '#b98048', roughness: 0.5 })

  paint.add(strut(MAST_FOOT, MAST_HEAD, 0.13, 10, 0.07), { color: '#c08a50', roughness: 0.45 })
  paint.add(ball(0.11, MAST_HEAD.x, MAST_HEAD.y + 0.05, 0), { color: '#c6322a', roughness: 0.4 })
  const gaffJaw = mastPoint(6.55)
  paint.add(strut(gaffJaw, new Vector3(-3.25, 8.83, 0), 0.075, 8, 0.045), { color: '#c08a50', roughness: 0.45 })
  paint.add(strut(mastPoint(1.8), new Vector3(-4.6, 1.92, 0), 0.075, 8, 0.05), { color: '#c08a50', roughness: 0.45 })
  addFlag(paint, new Vector3(MAST_HEAD.x - 0.05, MAST_HEAD.y - 0.02, 0), 0.72, 0.42)

  const ropes: [Vector3, Vector3][] = [
    [mastPoint(8.7), new Vector3(6.3, 2.1, 0)],
    [mastPoint(8.4), new Vector3(-1.4, 7.72, 0)],
    [mastPoint(8.4), new Vector3(-2.6, 8.5, 0)],
    [new Vector3(-4.4, 1.9, 0), new Vector3(-4.3, 1.2, 0.3)],
  ]
  for (const side of [-1, 1]) {
    for (const reach of [-0.1, 0.9]) ropes.push([mastPoint(7.4), new Vector3(1.05 - reach, 0.86, side * 1.36)])
  }
  for (const [from, to] of ropes) paint.add(strut(from, to, 0.014, 4), { color: '#3b3229', roughness: 0.9 })

  for (const [x, z] of [[0.15, 0.55], [0.15, -0.55], [-0.65, 0.55], [-0.65, -0.55], [-0.25, 0]]) {
    const cask = latheProfile([[0, 0], [0.24, 0], [0.3, 0.2], [0.32, 0.34], [0.3, 0.5], [0.24, 0.68], [0, 0.67]], 12)
    paint.add(cask, { frame: placeAt(x, x === -0.25 ? 1.06 : 0.42, z), color: '#9c6a3a', roughness: 0.6 })
    for (const height of [0.14, 0.52]) {
      paint.add(latheProfile([[0.29, height], [0.325, height], [0.325, height + 0.05], [0.29, height + 0.05]], 12), { frame: placeAt(x, x === -0.25 ? 1.06 : 0.42, z), color: '#3b3f42', metalness: 0.6 })
    }
  }
  for (const [x, z] of [[2.2, 0.3], [2.65, -0.3], [2.35, -0.55]]) {
    paint.add(new SphereGeometry(0.33, 10, 7).scale(1.15, 0.62, 0.8), { frame: placeAt(x, 0.6, z), color: '#d8c59a', roughness: 0.95 })
  }
  paint.add(pipe([new Vector3(3.4, 0.45, 0.5), new Vector3(3.7, 0.47, 0.1), new Vector3(3.4, 0.49, -0.3), new Vector3(3.1, 0.51, 0.1), new Vector3(3.4, 0.55, 0.45)], 0.04, 18), { color: '#d9c79b', roughness: 0.95 })

  const cuddy = placeAt(-3.35, 0, 0)
  paint.add(block(1.15, 0.7, 1.35, 0, 0.78, 0), { frame: cuddy, color: '#1c5f8f', roughness: 0.5 })
  paint.add(block(1.35, 0.08, 1.55, 0, 1.17, 0), { frame: cuddy, color: '#c6322a', roughness: 0.5 })
  for (const side of [-1, 1]) paint.add(block(0.4, 0.26, 0.03, 0, 0.88, side * 0.69), { frame: cuddy, color: '#23343a', glow: 1.1, roughness: 0.1, isLitWindow: true })
  paint.add(strut(new Vector3(-4.95, 0.4, 0), new Vector3(-4.95, 1.75, 0), 0.05, 6), { color: '#8c5a33' })
  paint.add(strut(new Vector3(-4.95, 1.7, 0), new Vector3(-4, 1.78, 0.12), 0.04, 6), { color: '#c08a50' })
  paint.add(ball(0.1, BARGE.lantern.x, BARGE.lantern.y, 0), { color: '#ffdca0', glow: 5 })
  addStanding(paint, placeAt(-4.2, 0.42, -0.28), { coat: '#f1ead9', hair: '#22303f', skin: '#a9714b', trousers: '#3f4f66' })
  addStanding(paint, placeAt(3, 0.42, 0.55, 0.6), { coat: '#b53a30', hair: '#2a1c14', skin: '#d4a078', trousers: '#5a4b3a' })
  return paint.build()
}
