import { BoxGeometry, BufferAttribute, LatheGeometry, Vector2 } from 'three'
import {
  COLUMN_BASE_PROFILE,
  COLUMN_CAP_PROFILE,
  COLUMN_SHAFT,
  PLINTH_BLOCKS,
  SOCLE_PROFILE,
  VASE_PROFILE,
} from './formFields'
import type { PlinthBlock, ProfilePoint } from './formFields'

const TURNS = 160
const FLUTES = 20
const FLUTE_DEPTH = 0.022
const SHARP_TURN = 0.72

function duplicateSharpCorners(profile: readonly ProfilePoint[]) {
  const points: Vector2[] = []
  profile.forEach(([radius, height], index) => {
    const point = new Vector2(radius, height)
    const before = profile[index - 1]
    const after = profile[index + 1]
    points.push(point)
    if (!before || !after) return
    const incoming = new Vector2(radius - before[0], height - before[1]).normalize()
    const outgoing = new Vector2(after[0] - radius, after[1] - height).normalize()
    if (incoming.dot(outgoing) < SHARP_TURN) points.push(point.clone().addScaledVector(outgoing, 0.0004))
  })
  return points
}

function createLathe(profile: readonly ProfilePoint[]) {
  return new LatheGeometry(duplicateSharpCorners(profile), TURNS)
}

function createFlutedShaft() {
  const { bottom, top, radius } = COLUMN_SHAFT
  const rows = 40
  const profile = Array.from({ length: rows + 1 }, (_, row) => new Vector2(radius, bottom + (row / rows) * (top - bottom)))
  const geometry = new LatheGeometry(profile, FLUTES * 14)
  const position = geometry.getAttribute('position')
  for (let index = 0; index < position.count; index++) {
    const x = position.getX(index)
    const y = position.getY(index)
    const z = position.getZ(index)
    const angle = Math.atan2(z, x)
    const phase = Math.abs(Math.sin((angle * FLUTES) / 2))
    const endFade = Math.min(Math.max(Math.min(y - 0.25, 0.585 - y) / 0.035, 0), 1)
    const scoop = Math.sqrt(Math.max(phase * 1.12 - 0.12, 0)) * Math.sqrt(1 - (1 - endFade) ** 2)
    const scale = (radius - FLUTE_DEPTH * scoop) / radius
    position.setXYZ(index, x * scale, y, z * scale)
  }
  geometry.computeVertexNormals()
  return geometry
}

function createRoundedBlock({ halfWidth, bottom, top, rounding }: PlinthBlock) {
  const height = top - bottom
  const segments = 12
  const geometry = new BoxGeometry(halfWidth * 2, height, halfWidth * 2, segments, segments, segments)
  const position = geometry.getAttribute('position')
  const normals = new Float32Array(position.count * 3)
  const easeToEdge = (value: number, half: number) => {
    const step = Math.round(((value / half + 1) / 2) * segments)
    const edgeSteps = 4
    if (step <= edgeSteps) return -half + rounding * (1 - Math.cos(((step / edgeSteps) * Math.PI) / 2))
    if (step >= segments - edgeSteps) return half - rounding * (1 - Math.cos((((segments - step) / edgeSteps) * Math.PI) / 2))
    return ((step - segments / 2) / (segments / 2 - edgeSteps)) * (half - rounding)
  }
  for (let index = 0; index < position.count; index++) {
    const x = easeToEdge(position.getX(index), halfWidth)
    const y = easeToEdge(position.getY(index), height / 2)
    const z = easeToEdge(position.getZ(index), halfWidth)
    const coreX = Math.min(Math.max(x, rounding - halfWidth), halfWidth - rounding)
    const coreY = Math.min(Math.max(y, rounding - height / 2), height / 2 - rounding)
    const coreZ = Math.min(Math.max(z, rounding - halfWidth), halfWidth - rounding)
    const length = Math.hypot(x - coreX, y - coreY, z - coreZ) || 1
    const normalX = (x - coreX) / length
    const normalY = (y - coreY) / length
    const normalZ = (z - coreZ) / length
    position.setXYZ(
      index,
      coreX + normalX * rounding,
      coreY + normalY * rounding + (top + bottom) / 2,
      coreZ + normalZ * rounding,
    )
    normals[index * 3] = normalX
    normals[index * 3 + 1] = normalY
    normals[index * 3 + 2] = normalZ
  }
  geometry.setAttribute('normal', new BufferAttribute(normals, 3))
  return geometry
}

export function createPlinthGeometries() {
  return PLINTH_BLOCKS.map(createRoundedBlock)
}

export function createColumnGeometries() {
  return [createLathe(COLUMN_BASE_PROFILE), createFlutedShaft(), createLathe(COLUMN_CAP_PROFILE)]
}

export function createVaseGeometry() {
  return createLathe(VASE_PROFILE)
}

export function createSocleGeometry() {
  return createLathe(SOCLE_PROFILE)
}
