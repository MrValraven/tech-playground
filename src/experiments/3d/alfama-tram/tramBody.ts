import { ExtrudeGeometry, MathUtils, Path, Shape, SphereGeometry, TorusGeometry, Vector2, Vector3 } from 'three'
import type { BufferGeometry, Matrix4 } from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import type { FinishName } from './finishes'
import { block, column, createPartCollector, framedPanel, latheProfile, placeAt, roundedOutline, within } from './geometryKit'
import type { PartCollector } from './geometryKit'
import { loftSections } from './loft'

export const TRAM_ROOF = 3.16
export const TROLLEY_BASE_HEIGHT = 3.42
export const HEADLIGHT = { x: 4.2, y: 1.04 }
export const DRIVER_STAND = { x: 3.42, y: 0.86, z: 0.1 }
export const DESTINATION = { x: 4.21, y: 2.83, width: 1.56, height: 0.52 }

const HALF_LENGTH = 4.1
const HALF_WIDTH = 1.16
const SIDE_END = 2.9
const FACET_CORNER = new Vector2(3.72, 0.92)
const NOSE_CORNER = new Vector2(HALF_LENGTH, 0.5)
const WINDOW_SILL = 1.5
const WINDOW_HEAD = 2.34
const SIDE_WINDOWS = 6

type TramParts = PartCollector<FinishName>

const halfPlan = [NOSE_CORNER, FACET_CORNER, new Vector2(SIDE_END, HALF_WIDTH)]

function planCorners(inset: number) {
  const pull = ({ x, y }: Vector2) => new Vector2(x - inset * (x > 4 ? 1 : 0.8), y - inset)
  const quarter = halfPlan.map(pull)
  return [
    ...quarter,
    ...quarter.toReversed().map(({ x, y }) => new Vector2(-x, y)),
    ...quarter.map(({ x, y }) => new Vector2(-x, -y)),
    ...quarter.toReversed().map(({ x, y }) => new Vector2(x, -y)),
  ]
}

function hoop(from: number, to: number, outset = 0, thickness = 0.07) {
  const shape = roundedOutline(planCorners(-outset), 0.13)
  shape.holes.push(new Path(roundedOutline(planCorners(thickness), 0.11).getPoints(6)))
  return standUp(shape, from, to)
}

function deck(from: number, to: number, outset = 0) {
  return standUp(roundedOutline(planCorners(-outset), 0.13), from, to)
}

function standUp(shape: Shape, from: number, to: number): BufferGeometry {
  return new ExtrudeGeometry(shape, { depth: to - from, bevelEnabled: false, curveSegments: 6 })
    .rotateX(-Math.PI / 2)
    .translate(0, from, 0)
}

function domedRoof() {
  const outline = roundedOutline(planCorners(-0.07), 0.2).getSpacedPoints(140)
  const base = 2.76
  const rise = TRAM_ROOF - base
  const rings = 9
  const sections = Array.from({ length: rings + 1 }, (_, ring) => {
    const reach = Math.cos((ring / rings) * Math.PI * 0.5)
    const height = base + rise * Math.sin((ring / rings) * Math.PI * 0.5)
    return outline.map(({ x, y }) => {
      const spineX = MathUtils.clamp(x, -3.3, 3.3)
      return new Vector3(MathUtils.lerp(spineX, x, reach), height, -y * reach)
    })
  })
  const facetedRoof = loftSections(sections)
  facetedRoof.deleteAttribute('normal')
  const smoothRoof = mergeVertices(facetedRoof, 0.002)
  smoothRoof.computeVertexNormals()
  return smoothRoof
}

function addWindow(parts: TramParts, from: Vector2, to: Vector2, hasHopper: boolean) {
  const middle = from.clone().add(to).multiplyScalar(0.5)
  const width = from.distanceTo(to)
  const turn = Math.atan2(-(to.y - from.y), to.x - from.x)
  const frame = placeAt(middle.x, WINDOW_SILL, middle.y, turn)
  const height = WINDOW_HEAD - WINDOW_SILL
  parts.add('tramWood', framedPanel(width, height, 0.065, 0.075), { frame })
  if (hasHopper) parts.add('tramWood', block(width - 0.1, 0.04, 0.05, 0, height * 0.7, 0), { frame })
}

function addWindows(parts: TramParts) {
  const paneWidth = (SIDE_END * 2) / SIDE_WINDOWS
  const pillar = 0.05
  const glazing = 0.02
  for (const side of [-1, 1]) {
    const lateral = side * (HALF_WIDTH - glazing)
    for (let pane = 0; pane < SIDE_WINDOWS; pane++) {
      const from = -SIDE_END + pane * paneWidth
      addWindow(parts, new Vector2(from + pillar, lateral), new Vector2(from + paneWidth - pillar, lateral), true)
    }
    for (let pillarIndex = 0; pillarIndex <= SIDE_WINDOWS; pillarIndex++) {
      const x = -SIDE_END + pillarIndex * paneWidth
      parts.add('tramWhite', block(0.12, WINDOW_HEAD - WINDOW_SILL, 0.1, x, (WINDOW_HEAD + WINDOW_SILL) / 2, side * (HALF_WIDTH - 0.045)))
    }
    for (const end of [-1, 1]) {
      const sideCorner = new Vector2(end * (SIDE_END + 0.08), side * (HALF_WIDTH - 0.045))
      const facetCorner = new Vector2(end * (FACET_CORNER.x - 0.04), side * (FACET_CORNER.y - 0.01))
      addWindow(parts, sideCorner, facetCorner, false)
      const noseSide = new Vector2(end * (NOSE_CORNER.x - 0.05), side * (NOSE_CORNER.y + 0.04))
      addWindow(parts, new Vector2(end * (FACET_CORNER.x + 0.02), side * (FACET_CORNER.y - 0.05)), noseSide, false)
      for (const corner of [FACET_CORNER, NOSE_CORNER]) {
        parts.add('tramWhite', column(0.06, 0.06, WINDOW_HEAD - WINDOW_SILL, end * (corner.x - 0.03), (WINDOW_HEAD + WINDOW_SILL) / 2, side * (corner.y - 0.02), 12))
      }
    }
  }
  for (const end of [-1, 1]) {
    const x = end * (HALF_LENGTH - 0.03)
    addWindow(parts, new Vector2(x, -NOSE_CORNER.y + 0.05), new Vector2(x, NOSE_CORNER.y - 0.05), false)
    parts.add('tramIron', block(0.02, 0.5, 0.02, x + end * 0.05, WINDOW_SILL + 0.3, 0.12))
  }
}

function addShell(parts: TramParts) {
  parts.add('tramIron', deck(0.5, 0.58, -0.06))
  parts.add('tramYellow', hoop(0.52, WINDOW_SILL - 0.04))
  parts.add('tramYellow', hoop(0.52, 0.62, 0.02))
  parts.add('tramIron', hoop(1.36, 1.385, 0.006))
  parts.add('tramWood', hoop(WINDOW_SILL - 0.05, WINDOW_SILL + 0.01, 0.025))
  parts.add('tramWhite', hoop(WINDOW_HEAD, 2.7))
  parts.add('tramWhite', hoop(WINDOW_HEAD - 0.01, WINDOW_HEAD + 0.05, 0.02))
  parts.add('tramWhite', deck(2.66, 2.77, 0.09))
  parts.add('tramRoof', domedRoof())
  parts.add('tramWood', deck(0.8, 0.86, -0.08), { color: '#c9a888' })
  parts.add('tramWhite', deck(2.62, 2.65, -0.08))
}

function addRunningGear(parts: TramParts) {
  for (const side of [-1, 1]) {
    parts.add('tramIron', block(4.5, 0.12, 0.1, 0, 0.42, side * 0.72))
    parts.add('tramIron', block(1.9, 0.09, 0.12, 0, 0.24, side * 0.78))
    for (const axle of [-1.45, 1.45]) {
      parts.add('tramIron', block(0.34, 0.26, 0.16, axle, 0.36, side * 0.74), { color: '#c9b9a0' })
      for (let leaf = 0; leaf < 3; leaf++) {
        parts.add('tramIron', block(1.05 - leaf * 0.25, 0.03, 0.09, axle, 0.56 - leaf * 0.035, side * 0.74))
      }
    }
  }
  for (const end of [-1, 1]) {
    const frame = placeAt(end * (HALF_LENGTH - 0.12), 0, 0, end === 1 ? Math.PI / 2 : -Math.PI / 2)
    for (let slat = 0; slat < 5; slat++) {
      parts.add('tramWood', block(1.7 - slat * 0.02, 0.05, 0.05, 0, 0.13 + slat * 0.08, 0.05), { frame, color: '#9a6b48' })
    }
    for (const support of [-0.7, 0, 0.7]) parts.add('tramIron', block(0.05, 0.42, 0.05, support, 0.3, 0.02), { frame })
    parts.add('tramIron', block(1.15, 0.15, 0.13, 0, 0.62, 0.17), { frame })
    parts.add('steel', block(0.3, 0.13, 0.22, 0, 0.62, 0.26), { frame })
  }
}

function addDoors(parts: TramParts) {
  for (const [end, side] of [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ]) {
    const from = new Vector2(end * (SIDE_END + 0.06), side * HALF_WIDTH)
    const to = new Vector2(end * (FACET_CORNER.x - 0.03), side * (FACET_CORNER.y + 0.02))
    const middle = from.clone().add(to).multiplyScalar(0.5)
    const heading = to.clone().sub(from)
    const turn = Math.atan2(-heading.y, heading.x)
    const frame = placeAt(middle.x, 0, middle.y, turn)
    const width = from.distanceTo(to)
    for (const leaf of [-1, 1]) {
      parts.add('tramIron', block(0.018, 0.84, 0.03, (leaf * width) / 2, 1.04, 0), { frame })
      parts.add('tramWood', framedPanel(width / 2 - 0.08, 0.68, 0.035, 0.04, (leaf * width) / 4, 0.68, 0), { frame })
    }
    parts.add('tramIron', block(0.018, 0.84, 0.03, 0, 1.04, 0), { frame })
    parts.add('tramIron', block(width, 0.05, 0.34, 0, 0.42, 0), { frame })
    parts.add('brass', column(0.018, 0.018, 0.8, from.x, 1.35, from.y + side * 0.06, 8))
  }
}

function addLights(parts: TramParts) {
  for (const end of [-1, 1]) {
    const frame = placeAt(end * (HALF_LENGTH + 0.02), 0, 0, end === 1 ? Math.PI / 2 : -Math.PI / 2)
    parts.add('steel', latheProfile([[0.02, 0], [0.13, 0.01], [0.2, 0.08], [0.225, 0.14], [0.225, 0.17], [0.195, 0.17]], 28).rotateX(Math.PI / 2), {
      frame: within(frame, placeAt(0, HEADLIGHT.y, -0.03)),
    })
    for (const side of [-0.56, 0.56]) {
      parts.add('steel', new TorusGeometry(0.06, 0.016, 8, 18), { frame: within(frame, placeAt(side * 1.02, 0.86, -0.06)) })
    }
    const box = { ...DESTINATION }
    parts.add('tramWhite', block(box.width + 0.14, box.height + 0.14, 0.42, 0, box.y, -0.08), { frame })
    parts.add('tramRoof', block(box.width + 0.24, 0.05, 0.52, 0, box.y + box.height / 2 + 0.09, -0.07), { frame })
  }
}

function addRoofEquipment(parts: TramParts) {
  parts.add('tramWood', block(2.6, 0.05, 0.62, 0, TRAM_ROOF + 0.08, 0), { color: '#c7a27c' })
  for (const support of [-1.1, 0, 1.1]) parts.add('tramIron', block(0.06, 0.1, 0.7, support, TRAM_ROOF + 0.02, 0))
  parts.add('tramIron', column(0.2, 0.26, 0.14, 0, TRAM_ROOF + 0.17, 0, 20))
  parts.add('tramIron', column(0.07, 0.09, 0.18, 0, TRAM_ROOF + 0.26, 0, 14))
  for (const spring of [-0.09, 0.09]) parts.add('tramIron', block(0.62, 0.05, 0.05, -0.1, TROLLEY_BASE_HEIGHT, spring))
  for (const ventilator of [-2.7, -1.9, 1.9, 2.7]) {
    parts.add('tramRoof', latheProfile([[0.12, 0], [0.12, 0.09], [0.2, 0.11], [0.17, 0.19], [0, 0.23]], 18), {
      frame: placeAt(ventilator, TRAM_ROOF - 0.03, 0),
    })
  }
}

const PASSENGERS = [
  { x: -2.3, side: 1, coat: '#30527a', hair: '#2b2019', skin: '#c48a63' },
  { x: -1.35, side: -1, coat: '#a33b33', hair: '#8c8a86', skin: '#e2b494' },
  { x: -0.4, side: 1, coat: '#d8c49a', hair: '#3a2519', skin: '#8f5b3d' },
  { x: 0.55, side: 1, coat: '#4d6b4a', hair: '#1f1a18', skin: '#d9a27d' },
  { x: 1.5, side: -1, coat: '#6b4a7a', hair: '#5b3a20', skin: '#e6bd9f' },
  { x: 2.45, side: 1, coat: '#26323f', hair: '#c9c4ba', skin: '#dba683' },
]

function addPerson(parts: TramParts, frame: Matrix4, coat: string, hair: string, skin: string) {
  parts.add('wood', latheProfile([[0.2, 0], [0.21, 0.24], [0.2, 0.42], [0.09, 0.52], [0, 0.53]], 14), { frame, color: coat })
  parts.add('wood', new SphereGeometry(0.105, 14, 10).scale(1, 1.2, 1).translate(0.01, 0.67, 0), { frame, color: skin })
  parts.add('wood', new SphereGeometry(0.115, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55).scale(1, 1.15, 1).translate(-0.015, 0.69, 0), { frame, color: hair })
}

function addPassengers(parts: TramParts) {
  for (const { x, side, coat, hair, skin } of PASSENGERS) addPerson(parts, placeAt(x, 1.25, side * 0.66), coat, hair, skin)
}

function addInterior(parts: TramParts, hasDriver: boolean, hasPassengers: boolean) {
  for (let row = 0; row < SIDE_WINDOWS; row++) {
    const x = -2.45 + row * 0.95
    for (const side of [-1, 1]) {
      parts.add('tramWood', block(0.44, 0.06, 0.72, x, 1.24, side * 0.68), { color: '#d5a878' })
      parts.add('tramWood', block(0.06, 0.62, 0.72, x - 0.24, 1.5, side * 0.68), { color: '#d5a878' })
    }
    parts.add('brass', column(0.018, 0.018, 1.75, x - 0.24, 1.72, row % 2 === 0 ? 0.3 : -0.3, 8))
  }
  if (hasPassengers) addPassengers(parts)
  if (hasDriver) addPerson(parts, placeAt(DRIVER_STAND.x, 1.32, DRIVER_STAND.z), '#1d2a44', '#1d2a44', '#c98f69')
  for (const lateral of [-0.45, 0.45]) parts.add('tramCeilingLamp', block(5.6, 0.04, 0.12, 0, 2.6, lateral))
  parts.add('tramIron', block(0.3, 0.9, 0.4, 3.8, 1.2, -0.2))
  parts.add('tramIron', block(0.3, 0.9, 0.4, -3.8, 1.2, 0.2))
}

export function createTramParts({ hasDriver = true, hasPassengers = true } = {}) {
  const parts = createPartCollector<FinishName>()
  addShell(parts)
  addWindows(parts)
  addDoors(parts)
  addRunningGear(parts)
  addLights(parts)
  addRoofEquipment(parts)
  addInterior(parts, hasDriver, hasPassengers)
  return parts.build()
}

export function createPassengerParts() {
  const parts = createPartCollector<FinishName>()
  addPassengers(parts)
  return parts.build()
}

export function createTramGlass() {
  return hoop(WINDOW_SILL, WINDOW_HEAD, -0.035, 0.05)
}

export function createWheelGeometry() {
  const wheel = createPartCollector<FinishName>()
  const profile: [number, number][] = [
    [0.1, 0],
    [0.27, 0.02],
    [0.36, 0],
    [0.36, 0.09],
    [0.41, 0.1],
    [0.41, 0.13],
    [0.1, 0.13],
  ]
  for (const side of [-1, 1]) {
    const rim = latheProfile(profile, 32).rotateX(side === 1 ? -Math.PI / 2 : Math.PI / 2).translate(0, 0, side * 0.56)
    wheel.add('steel', rim, { color: '#8d8a84' })
  }
  wheel.add('tramIron', column(0.05, 0.05, 1.15, 0, 0, 0, 10).rotateX(Math.PI / 2))
  return wheel.build()
}
