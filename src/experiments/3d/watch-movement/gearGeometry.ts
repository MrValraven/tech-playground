import { ExtrudeGeometry, Path, Shape, Vector2 } from 'three'

interface GearOptions {
  teeth: number
  toothModule: number
  thickness: number
  spokes?: number
  boreRadius?: number
  hubRadius?: number
}

const TOOTH_PROFILE = [
  [-0.3, -1.2],
  [-0.24, 0],
  [-0.17, 0.55],
  [-0.05, 0.92],
  [0.05, 0.92],
  [0.17, 0.55],
  [0.24, 0],
  [0.3, -1.2],
] as const

const ESCAPE_TOOTH_PROFILE = [
  [-0.42, 0.73],
  [-0.24, 0.78],
  [-0.06, 0.95],
  [0.1, 1],
  [0.03, 0.8],
  [0.1, 0.73],
] as const

function polarPoint(radius: number, angle: number) {
  return new Vector2(radius * Math.cos(angle), radius * Math.sin(angle))
}

function spokeWindow(index: number, spokes: number, innerRadius: number, outerRadius: number, spokeWidth: number) {
  const sector = (Math.PI * 2) / spokes
  const middle = sector * (index + 0.5)
  const halfAngleAt = (radius: number) => sector / 2 - Math.asin(Math.min(0.95, spokeWidth / 2 / radius))
  const arc = (radius: number, direction: 1 | -1) =>
    Array.from({ length: 17 }, (_, step) =>
      polarPoint(radius, middle + direction * halfAngleAt(radius) * ((step / 16) * 2 - 1))
    )
  return new Path([...arc(outerRadius, -1), ...arc(innerRadius, 1)])
}

function extrudeCentered(shape: Shape, thickness: number, bevel: number) {
  return new ExtrudeGeometry(shape, {
    depth: thickness - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 2,
    curveSegments: 48,
  }).translate(0, 0, bevel - thickness / 2)
}

function addWindows(shape: Shape, options: { spokes: number; hubRadius: number; rimRadius: number; boreRadius: number }) {
  if (options.spokes > 0) {
    const spokeWidth = options.rimRadius * 0.13
    for (let index = 0; index < options.spokes; index++) {
      shape.holes.push(spokeWindow(index, options.spokes, options.hubRadius, options.rimRadius, spokeWidth))
    }
  }
  if (options.boreRadius > 0) {
    shape.holes.push(new Path().absarc(0, 0, options.boreRadius, 0, Math.PI * 2, true))
  }
}

export function pitchRadius(teeth: number, toothModule: number) {
  return (teeth * toothModule) / 2
}

export function createGearGeometry({
  teeth,
  toothModule,
  thickness,
  spokes = 0,
  boreRadius = 0,
  hubRadius = 0.75,
}: GearOptions) {
  const radius = pitchRadius(teeth, toothModule)
  const toothAngle = (Math.PI * 2) / teeth
  const outline = Array.from({ length: teeth }, (_, tooth) =>
    TOOTH_PROFILE.map(([offset, height]) => polarPoint(radius + height * toothModule, (tooth + offset) * toothAngle))
  ).flat()
  const shape = new Shape(outline)
  addWindows(shape, { spokes, hubRadius, rimRadius: radius - toothModule * 1.2 - radius * 0.1, boreRadius })
  return extrudeCentered(shape, thickness, Math.min(0.035, thickness * 0.2))
}

export function createEscapeWheelGeometry(teeth: number, radius: number, thickness: number) {
  const toothAngle = (Math.PI * 2) / teeth
  const outline = Array.from({ length: teeth }, (_, tooth) =>
    ESCAPE_TOOTH_PROFILE.map(([offset, reach]) => polarPoint(radius * reach, (tooth + offset) * toothAngle))
  ).flat()
  const shape = new Shape(outline)
  addWindows(shape, { spokes: 5, hubRadius: radius * 0.24, rimRadius: radius * 0.62, boreRadius: 0 })
  return extrudeCentered(shape, thickness, 0.02)
}

export function extrudeShapes(shapes: Shape[], thickness: number, bevel: number) {
  return new ExtrudeGeometry(shapes, {
    depth: thickness - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 3,
    curveSegments: 96,
  }).translate(0, 0, bevel)
}
