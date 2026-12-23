import {
  BufferAttribute,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  Matrix4,
  Quaternion,
  TubeGeometry,
  Vector3,
} from 'three'
import type { BufferGeometry, ColorRepresentation, Vector3Tuple } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { merge } from '../geometryKit'

const surfaces = {
  wood: [0.62, 0, 1],
  paintedWood: [0.5, 0, 0.3],
  iron: [0.46, 0.55, 0],
  paint: [0.34, 0.12, 0],
  enamel: [0.2, 0.05, 0],
  marble: [0.2, 0, -1],
  ceramic: [0.18, 0, 0],
  brass: [0.28, 0.95, 0],
  zinc: [0.36, 0.8, 0],
  stone: [0.82, 0, -0.35],
  skin: [0.42, 0, 0],
  crust: [0.86, 0, 0.25],
  scales: [0.24, 0.55, 0],
  foliage: [0.66, 0, 0],
  rubber: [0.88, 0, 0],
  chalk: [0.95, 0, 0],
} satisfies Record<string, [number, number, number]>

export type SurfaceName = keyof typeof surfaces
export type VertexPainter = (position: Vector3, normal: Vector3, color: Color) => void

const paintSpot = new Vector3()
const paintNormal = new Vector3()

function alignGrain(geometry: BufferGeometry) {
  geometry.computeBoundingBox()
  const reach = geometry.boundingBox?.getSize(new Vector3()) ?? new Vector3(1, 0, 0)
  const { position, uv } = geometry.attributes
  const isDeep = reach.z >= reach.x && reach.z >= reach.y
  const isTall = !isDeep && reach.y > reach.x
  for (let vertex = 0; vertex < position.count; vertex++) {
    const x = position.getX(vertex)
    const y = position.getY(vertex)
    const z = position.getZ(vertex)
    if (isDeep) uv.setXY(vertex, z, x + y * 1.3)
    else if (isTall) uv.setXY(vertex, y, x + z * 1.3)
    else uv.setXY(vertex, x, z + y * 1.3)
  }
}

export function shape(
  surface: SurfaceName,
  color: ColorRepresentation,
  geometry: BufferGeometry | BufferGeometry[],
  paint?: VertexPainter
) {
  const part = merge(Array.isArray(geometry) ? geometry : [geometry])
  alignGrain(part)
  const { position, normal } = part.attributes
  const colors = new Float32Array(position.count * 3)
  const traits = new Float32Array(position.count * 3)
  const base = new Color(color)
  const shade = new Color()
  for (let vertex = 0; vertex < position.count; vertex++) {
    shade.copy(base)
    if (paint) {
      paintSpot.fromBufferAttribute(position, vertex)
      paintNormal.fromBufferAttribute(normal, vertex)
      paint(paintSpot, paintNormal, shade)
    }
    shade.toArray(colors, vertex * 3)
    traits.set(surfaces[surface], vertex * 3)
  }
  part.setAttribute('color', new BufferAttribute(colors, 3))
  part.setAttribute('surface', new BufferAttribute(traits, 3))
  return part
}

export function fuse(parts: BufferGeometry[]): BufferGeometry {
  const fused = mergeGeometries(parts)
  if (!fused) throw new Error('Festas: some shapes could not be joined because their vertex layouts differ.')
  return fused
}

const upright = new Vector3(0, 1, 0)

export function rod(from: Vector3Tuple, to: Vector3Tuple, radius: number, sides = 6, endRadius = radius): BufferGeometry {
  const start = new Vector3(...from)
  const direction = new Vector3(...to).sub(start)
  const length = direction.length()
  const middle = start.addScaledVector(direction, 0.5)
  const turn = new Quaternion().setFromUnitVectors(upright, direction.normalize())
  return new CylinderGeometry(endRadius, radius, length, sides).applyMatrix4(
    new Matrix4().compose(middle, turn, new Vector3(1, 1, 1))
  )
}

export function bentTube(points: Vector3Tuple[], radius: number, segments = 24, sides = 5, isClosed = false): BufferGeometry {
  const path = new CatmullRomCurve3(
    points.map(point => new Vector3(...point)),
    isClosed,
    'centripetal'
  )
  return new TubeGeometry(path, segments, radius, sides, isClosed)
}

export function stretched(geometry: BufferGeometry, x: number, y: number, z: number) {
  return geometry.scale(x, y, z)
}
