import { BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, Path, Shape } from 'three'
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { BODY } from './dimensions'

const CREASE_ANGLE = 0.5

interface RoundedOutline {
  left: number
  right: number
  bottom: number
  top: number
  radius: number
  leftRadius?: number
}

function traceRoundedOutline<Outline extends Path>(
  outline: Outline,
  { left, right, bottom, top, radius, leftRadius = radius }: RoundedOutline
) {
  outline.moveTo(left + leftRadius, bottom)
  outline.lineTo(right - radius, bottom)
  outline.absarc(right - radius, bottom + radius, radius, -Math.PI / 2, 0, false)
  outline.lineTo(right, top - radius)
  outline.absarc(right - radius, top - radius, radius, 0, Math.PI / 2, false)
  outline.lineTo(left + leftRadius, top)
  outline.absarc(left + leftRadius, top - leftRadius, leftRadius, Math.PI / 2, Math.PI, false)
  outline.lineTo(left, bottom + leftRadius)
  outline.absarc(left + leftRadius, bottom + leftRadius, leftRadius, Math.PI, Math.PI * 1.5, false)
  return outline
}

export function createRoundedShape(outline: RoundedOutline) {
  return traceRoundedOutline(new Shape(), outline)
}

export function createCenteredShape(width: number, height: number, radius: number, centerX = 0, centerY = 0) {
  return createRoundedShape(centeredOutline(width, height, radius, centerX, centerY))
}

export function createCenteredHole(width: number, height: number, radius: number, centerX = 0, centerY = 0) {
  return traceRoundedOutline(new Path(), centeredOutline(width, height, radius, centerX, centerY))
}

function centeredOutline(width: number, height: number, radius: number, centerX: number, centerY: number) {
  return {
    left: centerX - width / 2,
    right: centerX + width / 2,
    bottom: centerY - height / 2,
    top: centerY + height / 2,
    radius,
  }
}

export function createSlabGeometry(shape: Shape, back: number, front: number, bevel: number, bevelSegments = 3) {
  const extruded = new ExtrudeGeometry(shape, {
    depth: front - back - bevel * 2,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments,
    curveSegments: 20,
  })
  extruded.translate(0, 0, back + bevel)
  return toCreasedNormals(extruded, CREASE_ANGLE)
}

export function createPlateGeometry(shape: Shape, bottom: number, top: number, bevel: number) {
  return createSlabGeometry(shape, bottom, top, bevel).rotateX(-Math.PI / 2)
}

export function createBodyPlanShape(inset = 0) {
  return createRoundedShape({
    left: -BODY.halfWidth + inset,
    right: BODY.halfWidth - inset,
    bottom: -BODY.halfDepth + inset,
    top: BODY.halfDepth - inset,
    radius: BODY.cornerRadius - inset,
  })
}

const splitAngle = Math.asin((-BODY.splitDepth - (BODY.halfDepth - BODY.cornerRadius)) / BODY.cornerRadius)

export function createBackPlanShape(clearance: number) {
  const cornerX = BODY.halfWidth - BODY.cornerRadius
  const cornerY = BODY.halfDepth - BODY.cornerRadius
  const radius = BODY.cornerRadius
  const shape = new Shape()
  shape.absarc(cornerX, cornerY, radius, splitAngle + clearance, Math.PI / 2, false)
  shape.absarc(-cornerX, cornerY, radius, Math.PI / 2, Math.PI - splitAngle - clearance, false)
  shape.closePath()
  return shape
}

interface PlanStation {
  x: number
  z: number
  normalX: number
  normalZ: number
  distance: number
}

function tracePlanStations(lensX: number, holeRadius: number) {
  const cornerX = BODY.halfWidth - BODY.cornerRadius
  const cornerZ = BODY.halfDepth - BODY.cornerRadius
  const arcSteps = 14
  const holeSteps = 72
  const corners: Omit<PlanStation, 'distance'>[] = []
  const addArc = (centerX: number, centerZ: number, fromAngle: number, toAngle: number) => {
    for (let step = 0; step <= arcSteps; step++) {
      const angle = fromAngle + ((toAngle - fromAngle) * step) / arcSteps
      corners.push({
        x: centerX + Math.cos(angle) * BODY.cornerRadius,
        z: centerZ + Math.sin(angle) * BODY.cornerRadius,
        normalX: Math.cos(angle),
        normalZ: Math.sin(angle),
      })
    }
  }
  addArc(-cornerX, -cornerZ, Math.PI + splitAngle, Math.PI)
  addArc(-cornerX, cornerZ, Math.PI, Math.PI / 2)
  for (let step = 0; step <= holeSteps; step++) {
    const x = lensX - Math.cos((step / holeSteps) * Math.PI) * holeRadius
    corners.push({ x, z: BODY.halfDepth, normalX: 0, normalZ: 1 })
  }
  addArc(cornerX, cornerZ, Math.PI / 2, 0)
  addArc(cornerX, -cornerZ, 0, -splitAngle)

  let distance = 0
  return corners.map((station, index): PlanStation => {
    const previous = corners[Math.max(index - 1, 0)]
    distance += Math.hypot(station.x - previous.x, station.z - previous.z)
    return { ...station, distance }
  })
}

interface WrapOptions {
  lensX: number
  lensY: number
  holeRadius: number
  offset: number
  isInside: boolean
}

export function createWrapGeometry({ lensX, lensY, holeRadius, offset, isInside }: WrapOptions) {
  const stations = tracePlanStations(lensX, holeRadius)
  const positions: number[] = []
  const normals: number[] = []
  const textureCoordinates: number[] = []
  const indices: number[] = []
  const facing = isInside ? -1 : 1

  const addStrip = (boundsAt: (station: PlanStation) => readonly [number, number]) => {
    const firstVertex = positions.length / 3
    stations.forEach((station, index) => {
      boundsAt(station).forEach(height => {
        positions.push(station.x + station.normalX * offset, height, station.z + station.normalZ * offset)
        normals.push(station.normalX * facing, 0, station.normalZ * facing)
        textureCoordinates.push(station.distance, height)
      })
      if (index === stations.length - 1) return
      const start = firstVertex + index * 2
      if (isInside) indices.push(start, start + 3, start + 2, start, start + 1, start + 3)
      else indices.push(start, start + 2, start + 3, start, start + 3, start + 1)
    })
  }
  const holeReachAt = ({ x, normalZ }: PlanStation) =>
    normalZ === 1 ? Math.sqrt(Math.max(0, holeRadius ** 2 - (x - lensX) ** 2)) : 0
  addStrip(station => [BODY.wrapBottom, lensY - holeReachAt(station)])
  addStrip(station => [lensY + holeReachAt(station), BODY.wrapTop])

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(textureCoordinates, 2))
  geometry.setIndex(indices)
  return geometry
}

export function wrapRimAt(side: 1 | -1) {
  const cornerX = BODY.halfWidth - BODY.cornerRadius
  const cornerZ = BODY.halfDepth - BODY.cornerRadius
  return {
    x: side * (cornerX + Math.cos(splitAngle) * (BODY.cornerRadius - 0.07)),
    z: -cornerZ - Math.sin(splitAngle) * (BODY.cornerRadius - 0.07),
    angle: side * splitAngle,
  }
}

export function createRibbonGeometry(points: readonly (readonly [y: number, z: number])[], width: number) {
  const positions = points.flatMap(([y, z]) => [-width / 2, y, z, width / 2, y, z])
  const indices = points.slice(1).flatMap((_, index) => {
    const start = index * 2
    return [start, start + 1, start + 3, start, start + 3, start + 2]
  })
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}
