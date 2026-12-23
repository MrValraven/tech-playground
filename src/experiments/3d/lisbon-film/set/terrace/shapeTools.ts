import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, LatheGeometry, MathUtils, TubeGeometry, Vector2, Vector3 } from 'three'
import type { ColorRepresentation } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export type SurfacePoint = (across: number, down: number, target: Vector3) => Vector3
export type SurfacePaint = (across: number, down: number) => ColorRepresentation

interface SheetOptions {
  color?: ColorRepresentation | SurfacePaint
  uvAcross?: number
  uvDown?: number
  isFlipped?: boolean
}

const CORD_GRAIN = 16
const NUDGE = 0.0015
const STEADYING_ATTEMPTS = 5
const STEADYING_STEP = 0.07
const paint = new Color()

export const mix = MathUtils.lerp
export const smooth = (value: number, from: number, to: number) => MathUtils.smoothstep(value, from, to)

export function between(value: number, stops: readonly (readonly [number, number])[]) {
  if (value <= stops[0][0]) return stops[0][1]
  for (let index = 1; index < stops.length; index++) {
    const [place, level] = stops[index]
    if (value > place) continue
    const [previousPlace, previousLevel] = stops[index - 1]
    return mix(previousLevel, level, smooth(value, previousPlace, place))
  }
  return stops[stops.length - 1][1]
}

export function sheet(columns: number, rows: number, pointAt: SurfacePoint, options: SheetOptions = {}) {
  const { color = '#ffffff', uvAcross = 1, uvDown = 1, isFlipped = false } = options
  const count = (columns + 1) * (rows + 1)
  const positions = new Float32Array(count * 3)
  const normals = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)
  const uvs = new Float32Array(count * 2)
  const indices: number[] = []
  const spot = new Vector3()
  const ahead = new Vector3()
  const behind = new Vector3()
  const alongAcross = new Vector3()
  const alongDown = new Vector3()
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      const vertex = row * (columns + 1) + column
      const across = column / columns
      const down = row / rows
      pointAt(across, down, spot).toArray(positions, vertex * 3)
      for (let attempt = 0; attempt < STEADYING_ATTEMPTS; attempt++) {
        const nearAcross = mix(across, 0.5, attempt * STEADYING_STEP)
        const nearDown = mix(down, 0.5, attempt * STEADYING_STEP)
        alongAcross.copy(pointAt(nearAcross + NUDGE, nearDown, ahead)).sub(pointAt(nearAcross - NUDGE, nearDown, behind))
        alongDown.copy(pointAt(nearAcross, nearDown + NUDGE, ahead)).sub(pointAt(nearAcross, nearDown - NUDGE, behind))
        const area = alongAcross.length() * alongDown.length()
        alongDown.cross(alongAcross)
        if (alongDown.length() > area * 0.05 && area > 1e-13) break
      }
      alongDown.normalize()
      if (alongDown.lengthSq() < 0.5) alongDown.set(0, 1, 0)
      if (isFlipped) alongDown.negate()
      alongDown.toArray(normals, vertex * 3)
      paint.set(typeof color === 'function' ? color(across, down) : color).toArray(colors, vertex * 3)
      uvs[vertex * 2] = across * uvAcross
      uvs[vertex * 2 + 1] = down * uvDown
      if (row === rows || column === columns) continue
      const beside = vertex + 1
      const below = vertex + columns + 1
      if (isFlipped) indices.push(vertex, beside, below, beside, below + 1, below)
      else indices.push(vertex, below, beside, beside, below, below + 1)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new BufferAttribute(normals, 3))
  geometry.setAttribute('color', new BufferAttribute(colors, 3))
  geometry.setAttribute('uv', new BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  return geometry
}

export function tinted(geometry: BufferGeometry, color: ColorRepresentation) {
  paint.set(color)
  const count = geometry.attributes.position.count
  const colors = new Float32Array(count * 3)
  for (let offset = 0; offset < colors.length; offset += 3) paint.toArray(colors, offset)
  geometry.setAttribute('color', new BufferAttribute(colors, 3))
  if (!geometry.index) geometry.setIndex(Array.from({ length: count }, (_, vertex) => vertex))
  return geometry
}

export function grainAlong(geometry: BufferGeometry, axis: 'x' | 'y' | 'z', density: number, offset = 0) {
  const { position, uv } = geometry.attributes
  for (let vertex = 0; vertex < uv.count; vertex++) {
    const x = position.getX(vertex)
    const y = position.getY(vertex)
    const z = position.getZ(vertex)
    const along = axis === 'x' ? x : axis === 'y' ? y : z
    uv.setXY(vertex, (x + y + z - along) * density + offset, along * density * 0.6 + offset)
  }
  return geometry
}

interface CordOptions {
  sides?: number
  steps?: number
  isClosed?: boolean
  color?: ColorRepresentation
  tension?: number
}

export function cord(points: Vector3[], radius: number, options: CordOptions = {}) {
  const { sides = 6, steps = points.length * 4, isClosed = false, color = '#ffffff', tension = 0.5 } = options
  const curve = new CatmullRomCurve3(points, isClosed, 'catmullrom', tension)
  const length = curve.getLength()
  const tube = new TubeGeometry(curve, steps, radius, sides, isClosed)
  const { uv } = tube.attributes
  for (let vertex = 0; vertex < uv.count; vertex++) uv.setXY(vertex, uv.getY(vertex) * radius * CORD_GRAIN, uv.getX(vertex) * length * 2)
  return tinted(tube, color)
}

export function turned(profile: [number, number][], color: ColorRepresentation, segments = 40) {
  return tinted(
    new LatheGeometry(
      profile.map(([radius, height]) => new Vector2(radius, height)),
      segments
    ),
    color
  )
}

export function joined(geometries: BufferGeometry[]) {
  const merged = mergeGeometries(geometries)
  if (!merged) throw new Error('The Red Shawl: terrace pieces could not be joined because their vertex layouts differ.')
  geometries.forEach(geometry => geometry.dispose())
  return merged
}
