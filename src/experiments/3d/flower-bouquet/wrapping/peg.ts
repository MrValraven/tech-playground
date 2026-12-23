import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Matrix4, Quaternion, ShapeUtils, Vector2, Vector3 } from 'three'
import { mixRgb, rgb } from '../engine/colour'
import type { SolidPart } from '../engine/flowerModel'
import { CARD_SIZE, CARD_THICKNESS } from './card'
import { gridGeometry } from './surfaceGrid'

const HANGING_SCALE = 0.92
const LEAN_BACK = 0.06
const CARD_OFF_PAPER = 0.006
const CARD_ABOVE_RIM = 0.003
const JAW_DEPTH = 0.043
const HANDLE_HEIGHT = 0.087
const HALF_WIDTH = 0.0175
const MIDDLE = 0.0095
const JAW_OPENING = 0.0125
const SPRING_HEIGHT = 0.024
const WIRE_RADIUS = 0.0022
const BEECH = rgb('#dcb98a')
const BEECH_END = rgb('#c79c68')
const STEEL = rgb('#a9a7a3')

const HALF_PROFILE: readonly (readonly [depth: number, height: number])[] = [
  [JAW_OPENING, -JAW_DEPTH],
  [JAW_OPENING, 0.002],
  [0.002, 0.014],
  [0.002, 0.034],
  [0.011, HANDLE_HEIGHT],
  [0.019, HANDLE_HEIGHT],
  [0.0225, 0.03],
  [0.0245, -0.018],
  [0.019, -JAW_DEPTH],
]

function pegHalf(perch: Vector3, direction: 1 | -1): BufferGeometry {
  const outline = HALF_PROFILE.map(([depth, height]) => new Vector2(depth, height))
  const centre = outline.reduce((sum, corner) => sum.add(corner), new Vector2()).divideScalar(outline.length)
  const sections = [
    { across: -HALF_WIDTH, share: 0.84 },
    { across: 0.0028 - HALF_WIDTH, share: 1 },
    { across: HALF_WIDTH - 0.0028, share: 1 },
    { across: HALF_WIDTH, share: 0.84 },
  ].map(({ across, share }) =>
    outline.map((corner) => {
      const inset = corner.clone().lerp(centre, 1 - share)
      return new Vector3(across, inset.y, MIDDLE + direction * inset.x)
    }),
  )
  const corners: Vector3[] = []
  const addFace = (first: Vector3, second: Vector3, third: Vector3) =>
    corners.push(...(direction > 0 ? [first, second, third] : [first, third, second]))
  for (let section = 0; section < sections.length - 1; section++) {
    outline.forEach((_, index) => {
      const following = (index + 1) % outline.length
      const near = sections[section]
      const far = sections[section + 1]
      addFace(near[index], far[index], near[following])
      addFace(near[following], far[index], far[following])
    })
  }
  for (const [first, second, third] of ShapeUtils.triangulateShape(outline, [])) {
    const start = sections[0]
    const end = sections[sections.length - 1]
    addFace(start[first], start[second], start[third])
    addFace(end[first], end[third], end[second])
  }
  const geometry = new BufferGeometry()
  const positions = corners.flatMap((corner) => [corner.x + perch.x, corner.y + perch.y, corner.z + perch.z])
  const uvs = corners.flatMap((corner) => [corner.x * 6 + corner.z * 5 + direction * 0.3, corner.y * 2])
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
  geometry.computeVertexNormals()
  return geometry
}

function pegSpring(perch: Vector3): BufferGeometry {
  const reach = HALF_WIDTH + WIRE_RADIUS
  const armHeight = SPRING_HEIGHT - 0.008
  const waypoints = [new Vector3(-reach, armHeight, -0.0245), new Vector3(reach, armHeight, -0.0245)]
  const turns = 2.5
  const steps = 15
  for (let step = 0; step <= steps; step++) {
    const share = step / steps
    const angle = share * turns * Math.PI * 2 + Math.PI
    waypoints.push(
      new Vector3(reach * (1 - share * 2), SPRING_HEIGHT + Math.sin(angle) * 0.0095, Math.cos(angle) * 0.0095),
    )
  }
  waypoints.push(new Vector3(-reach, armHeight, 0.0245), new Vector3(reach, armHeight, 0.0245))
  const curve = new CatmullRomCurve3(waypoints, false, 'centripetal')
  const sides = 4
  const rings = 32
  const upward = new Vector3(0.3, 0.2, 0.93).normalize()
  return gridGeometry(sides, rings, (column, row) => {
    const share = row / rings
    const ahead = curve.getTangent(share)
    const across = new Vector3().crossVectors(ahead, upward).normalize()
    const over = new Vector3().crossVectors(ahead, across)
    const angle = (column / sides) * Math.PI * 2
    const point = curve
      .getPoint(share)
      .addScaledVector(across, Math.cos(angle) * WIRE_RADIUS)
      .addScaledVector(over, Math.sin(angle) * WIRE_RADIUS)
    point.z += MIDDLE
    return { point: point.add(perch), u: column / sides, v: share }
  })
}

export function buildPeg(perch: Vector3): SolidPart[] {
  const wood = { finish: 'stem', translucency: 0.03, gloss: 0.16, sheen: 0.12 } as const
  const colour: SolidPart['colour'] = (_position, normal) => mixRgb(BEECH, BEECH_END, Math.abs(normal.y) > 0.8 ? 1 : 0)
  return [
    { ...wood, colour, geometry: pegHalf(perch, 1) },
    { ...wood, colour, geometry: pegHalf(perch, -1) },
    { colour: STEEL, geometry: pegSpring(perch), finish: 'plain', translucency: 0, gloss: 0.95, sheen: 0 },
  ]
}

export function hangCard(perch: Vector3): Matrix4 {
  const leaning = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -LEAN_BACK)
  const fromTopBack = new Vector3(0, -CARD_SIZE.height / 2, CARD_THICKNESS / 2)
    .multiplyScalar(HANGING_SCALE)
    .applyQuaternion(leaning)
  const position = perch.clone().add(new Vector3(0, CARD_ABOVE_RIM, CARD_OFF_PAPER)).add(fromTopBack)
  return new Matrix4().compose(position, leaning, new Vector3().setScalar(HANGING_SCALE))
}
