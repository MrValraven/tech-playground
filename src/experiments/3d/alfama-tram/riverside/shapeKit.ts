import { CatmullRomCurve3, MathUtils, Matrix4, Quaternion, SphereGeometry, TubeGeometry, Vector3 } from 'three'
import type { BufferGeometry } from 'three'
import { block, column, latheProfile, placeAt } from '../geometryKit'
import { loftSections } from '../loft'
import { softened } from './paintKit'
import type { PaintCollector } from './paintKit'

export type Knot = [number, number]

export function curveThrough(knots: Knot[]) {
  const slopeAt = (index: number) => {
    if (index === 0 || index === knots.length - 1) return 0
    const [beforeX, before] = knots[index - 1]
    const [afterX, after] = knots[index + 1]
    const here = knots[index][1]
    if ((after - here) * (here - before) <= 0) return 0
    return (after - before) / (afterX - beforeX)
  }
  const slopes = knots.map((_, index) => slopeAt(index))
  return (x: number) => {
    if (x <= knots[0][0]) return knots[0][1]
    const later = knots.findIndex(([knotX]) => knotX >= x)
    if (later === -1) return knots[knots.length - 1][1]
    const earlier = later - 1
    const span = knots[later][0] - knots[earlier][0]
    const share = (x - knots[earlier][0]) / span
    const square = share * share
    const cube = square * share
    return (
      knots[earlier][1] * (2 * cube - 3 * square + 1) +
      slopes[earlier] * span * (cube - 2 * square + share) +
      knots[later][1] * (3 * square - 2 * cube) +
      slopes[later] * span * (cube - square)
    )
  }
}

export function stationsBetween(from: number, to: number, count: number) {
  return Array.from({ length: count + 1 }, (_, index) => MathUtils.lerp(from, to, index / count))
}

export interface ShellSection {
  bottom: number
  top: number
  halfWidth: number
  corner: number
  crown?: number
  lean?: number
}

const CORNER_STEPS = 4

function sectionOutline(x: number, { bottom, top, halfWidth, corner, crown = 0, lean = 0 }: ShellSection) {
  const radius = Math.min(corner, Math.max(0.005, top - bottom) * 0.9, halfWidth * 0.9)
  const widthAt = (y: number) => halfWidth - lean * Math.max(0, y - bottom)
  const side: Vector3[] = [new Vector3(x, bottom, -widthAt(bottom)), new Vector3(x, (bottom + top - radius) / 2, -widthAt((bottom + top - radius) / 2))]
  for (let step = 0; step <= CORNER_STEPS; step++) {
    const angle = (step / CORNER_STEPS) * Math.PI * 0.5
    const y = top - radius + Math.sin(angle) * radius
    side.push(new Vector3(x, y, -widthAt(y) + (1 - Math.cos(angle)) * radius))
  }
  const middle = new Vector3(x, top + crown, 0)
  const opposite = side.toReversed().map(({ y, z }) => new Vector3(x, y, -z))
  return [...side, middle, ...opposite]
}

export function shell(stations: number[], sectionAt: (x: number) => ShellSection, creaseAngle = 0.62): BufferGeometry {
  const sections = stations.map(x => sectionOutline(x, sectionAt(x)))
  const closed = (section: Vector3[]) => section.map(() => section[0].clone().setZ(0))
  return softened(loftSections([closed(sections[0]), ...sections, closed(sections[sections.length - 1])]), creaseAngle)
}

interface StripRange {
  from: number
  to: number
  outset: number
}

export const SHOULDER = { sill: 0, waist: 1, cornerStart: 2, cornerEnd: 2 + CORNER_STEPS }

export function shellStrip(stations: number[], sectionAt: (x: number) => ShellSection, { from, to, outset }: StripRange): BufferGeometry[] {
  const outlines = stations.map(x => {
    const outline = sectionOutline(x, sectionAt(x))
    const heart = outline[SHOULDER.cornerStart].clone().setZ(0)
    return outline.map(point => point.clone().add(point.clone().sub(heart).setLength(outset)))
  })
  const near = outlines.map(outline => outline.slice(from, to + 1))
  const opposite = outlines.map(outline => outline.slice(outline.length - 1 - to, outline.length - from))
  return [near, opposite].map(sections => softened(loftSections(sections), 1))
}

const upward = new Vector3(0, 1, 0)

export function strut(from: Vector3, to: Vector3, radius: number, sides = 6, endRadius = radius): BufferGeometry {
  const direction = to.clone().sub(from)
  const frame = new Matrix4().compose(
    from.clone().add(to).multiplyScalar(0.5),
    new Quaternion().setFromUnitVectors(upward, direction.clone().normalize()),
    new Vector3(1, 1, 1)
  )
  return column(endRadius, radius, direction.length(), 0, 0, 0, sides).applyMatrix4(frame)
}

export function plank(from: Vector3, to: Vector3, width: number, thickness: number): BufferGeometry {
  const along = to.clone().sub(from)
  const length = along.length()
  along.normalize()
  const across = new Vector3().crossVectors(along, Math.abs(along.z) > 0.9 ? upward : new Vector3(0, 0, 1)).normalize()
  const depth = new Vector3().crossVectors(along, across)
  const frame = new Matrix4().makeBasis(across, along, depth).setPosition(from.clone().add(to).multiplyScalar(0.5))
  return block(width, length, thickness).applyMatrix4(frame)
}

export function pipe(points: Vector3[], radius: number, segments = points.length * 3, sides = 5): BufferGeometry {
  return new TubeGeometry(new CatmullRomCurve3(points), segments, radius, sides, false)
}

export function ball(radius: number, x: number, y: number, z: number, across = 10, down = 7): BufferGeometry {
  return new SphereGeometry(radius, across, down).translate(x, y, z)
}

export function roundel(radius: number, depth: number, sides = 14): BufferGeometry {
  return column(radius * 0.92, radius, depth, 0, depth / 2, 0, sides).rotateZ(-Math.PI / 2)
}

export interface Look {
  coat: string
  hair: string
  skin: string
  trousers?: string
}

export function addBust(paint: PaintCollector, frame: Matrix4, { coat, hair, skin }: Look) {
  paint.add(latheProfile([[0.15, 0], [0.18, 0.2], [0.19, 0.4], [0.09, 0.5], [0, 0.52]], 9).scale(0.78, 1, 1.05), { frame, color: coat, roughness: 0.85 })
  paint.add(column(0.05, 0.055, 0.1, 0, 0.53, 0, 6), { frame, color: skin, roughness: 0.7 })
  paint.add(new SphereGeometry(0.1, 9, 7).scale(1, 1.18, 0.92).translate(0.015, 0.66, 0), { frame, color: skin, roughness: 0.7 })
  paint.add(ball(0.02, 0.112, 0.655, 0, 5, 4), { frame, color: skin, roughness: 0.7 })
  for (const side of [-1, 1]) paint.add(ball(0.014, 0.102, 0.685, side * 0.037, 5, 4), { frame, color: '#1d1512', roughness: 0.3 })
  paint.add(new SphereGeometry(0.112, 9, 5, 0, Math.PI * 2, 0, Math.PI * 0.55).scale(1, 1.15, 0.95).translate(-0.012, 0.675, 0), { frame, color: hair, roughness: 0.9 })
}

export function addStanding(paint: PaintCollector, frame: Matrix4, look: Look) {
  for (const side of [-1, 1]) {
    paint.add(column(0.075, 0.055, 0.82, 0, 0.44, side * 0.085, 6), { frame, color: look.trousers ?? '#2f3646', roughness: 0.9 })
    paint.add(block(0.2, 0.07, 0.09, 0.035, 0.035, side * 0.085), { frame, color: '#2a211c' })
    paint.add(strut(new Vector3(0, 1.24, side * 0.18), new Vector3(0.1, 0.86, side * 0.24), 0.045, 5, 0.035), { frame, color: look.coat, roughness: 0.85 })
  }
  addBust(paint, frame.clone().multiply(placeAt(0, 0.82, 0)), look)
}
