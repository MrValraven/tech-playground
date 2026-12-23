import { BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, LatheGeometry, Path, Shape, ShapeUtils, Vector2 } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export type ProfilePoint = readonly [radius: number, depth: number]

export function createTurnedGeometry(profile: readonly ProfilePoint[], segmentCount = 144) {
  const isCounterClockwise = ShapeUtils.area(profile.map(([radius, depth]) => new Vector2(radius, depth))) > 0
  const outline = isCounterClockwise ? profile : [...profile].reverse()
  const positions: number[] = []
  const normals: number[] = []
  const textureCoordinates: number[] = []
  const indices: number[] = []
  let travelled = 0

  outline.forEach(([startRadius, startDepth], pointIndex) => {
    const [endRadius, endDepth] = outline[(pointIndex + 1) % outline.length]
    const length = Math.hypot(endRadius - startRadius, endDepth - startDepth)
    const normalRadius = (endDepth - startDepth) / length
    const normalDepth = -(endRadius - startRadius) / length
    const firstVertex = positions.length / 3
    for (let segment = 0; segment <= segmentCount; segment++) {
      const angle = (segment / segmentCount) * Math.PI * 2
      const cosine = Math.cos(angle)
      const sine = Math.sin(angle)
      positions.push(startRadius * cosine, startRadius * sine, startDepth, endRadius * cosine, endRadius * sine, endDepth)
      normals.push(normalRadius * cosine, normalRadius * sine, normalDepth)
      normals.push(normalRadius * cosine, normalRadius * sine, normalDepth)
      textureCoordinates.push(angle * 2, travelled, angle * 2, travelled + length)
      if (segment === segmentCount) continue
      const start = firstVertex + segment * 2
      indices.push(start, start + 2, start + 3, start, start + 3, start + 1)
    }
    travelled += length
  })

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(textureCoordinates, 2))
  geometry.setIndex(indices)
  return geometry
}

interface TubeOptions {
  innerRadius: number
  outerRadius: number
  back: number
  front: number
  chamfer?: number
}

export function createTubeGeometry({ innerRadius, outerRadius, back, front, chamfer = 0.04 }: TubeOptions) {
  return createTurnedGeometry([
    [innerRadius, back],
    [outerRadius - chamfer, back],
    [outerRadius, back + chamfer],
    [outerRadius, front - chamfer],
    [outerRadius - chamfer, front],
    [innerRadius + chamfer, front],
    [innerRadius, front - chamfer],
  ])
}

interface KnurledRingOptions {
  innerRadius: number
  outerRadius: number
  toothDepth: number
  teeth: number
  back: number
  front: number
  chamfer?: number
}

export function createKnurledRingGeometry({
  innerRadius,
  outerRadius,
  toothDepth,
  teeth,
  back,
  front,
  chamfer = 0.05,
}: KnurledRingOptions) {
  const valleyRadius = outerRadius - toothDepth
  const toothOutline = [
    [0, valleyRadius],
    [0.22, valleyRadius],
    [0.42, outerRadius],
    [0.8, outerRadius],
  ] as const
  const points = Array.from({ length: teeth }, (_, tooth) =>
    toothOutline.map(([share, radius]) => {
      const angle = ((tooth + share) / teeth) * Math.PI * 2
      return new Vector2(Math.cos(angle) * radius, Math.sin(angle) * radius)
    })
  ).flat()
  const shape = new Shape(points)
  if (innerRadius > 0) shape.holes.push(new Path().absarc(0, 0, innerRadius, 0, Math.PI * 2, true))
  const geometry = new ExtrudeGeometry(shape, {
    depth: front - back - chamfer * 2,
    bevelEnabled: true,
    bevelThickness: chamfer,
    bevelSize: chamfer,
    bevelOffset: -chamfer,
    bevelSegments: 1,
    curveSegments: 48,
  })
  geometry.translate(0, 0, back + chamfer)
  return geometry
}

interface LensElementOptions {
  radius: number
  frontRim: number
  backRim: number
  frontBulge: number
  backBulge: number
}

function createDomeGeometry(radius: number, rim: number, bulge: number) {
  const ringCount = 24
  const points = Array.from({ length: ringCount + 1 }, (_, ring) => {
    const share = Math.max(ring / ringCount, 0.0001)
    return new Vector2(radius * share, rim + bulge * (1 - share * share))
  })
  return new LatheGeometry(points, 96).rotateX(Math.PI / 2)
}

export function createLensElementGeometry({ radius, frontRim, backRim, frontBulge, backBulge }: LensElementOptions) {
  return mergeGeometries([
    createDomeGeometry(radius, backRim, backBulge),
    createDomeGeometry(radius, frontRim, frontBulge),
  ])
}
