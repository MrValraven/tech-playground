import {
  BoxGeometry,
  BufferAttribute,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  LatheGeometry,
  Matrix4,
  Path,
  Shape,
  Vector2,
} from 'three'
import type { BufferGeometry, ColorRepresentation } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const KEPT_ATTRIBUTES = new Set(['position', 'normal', 'uv'])

export function placeAt(x: number, y: number, z: number, turn = 0) {
  return new Matrix4().makeRotationY(turn).setPosition(x, y, z)
}

export function within(frame: Matrix4, local: Matrix4) {
  return frame.clone().multiply(local)
}

export function projectSurfaceUvs(geometry: BufferGeometry) {
  const { position, normal, uv } = geometry.attributes
  for (let vertex = 0; vertex < position.count; vertex++) {
    const sideways = Math.abs(normal.getX(vertex))
    const upward = Math.abs(normal.getY(vertex))
    const forward = Math.abs(normal.getZ(vertex))
    if (upward > sideways && upward > forward) uv.setXY(vertex, position.getX(vertex), position.getZ(vertex))
    else if (sideways > forward) uv.setXY(vertex, position.getZ(vertex), position.getY(vertex))
    else uv.setXY(vertex, position.getX(vertex), position.getY(vertex))
  }
}

export function block(width: number, height: number, depth: number, x = 0, y = 0, z = 0): BufferGeometry {
  return new BoxGeometry(width, height, depth).translate(x, y, z)
}

export function column(
  topRadius: number,
  bottomRadius: number,
  height: number,
  x: number,
  y: number,
  z: number,
  sides = 16
): BufferGeometry {
  return new CylinderGeometry(topRadius, bottomRadius, height, sides).translate(x, y, z)
}

export function latheProfile(profile: [number, number][], segments = 48): BufferGeometry {
  return new LatheGeometry(
    profile.map(([radius, height]) => new Vector2(radius, height)),
    segments
  )
}

export interface Opening {
  x: number
  y: number
  width: number
  height: number
  isArched?: boolean
}

export function wallWithOpenings(outline: [number, number][], openings: Opening[], thickness: number) {
  const shape = new Shape()
  outline.forEach(([x, y], index) => (index === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)))
  openings.forEach(({ x, y, width, height, isArched }) => {
    const hole = new Path()
    const springing = isArched ? y + height - width / 2 : y + height
    hole.moveTo(x - width / 2, y)
    hole.lineTo(x - width / 2, springing)
    if (isArched) hole.absarc(x, springing, width / 2, Math.PI, 0, true)
    else hole.lineTo(x + width / 2, springing)
    hole.lineTo(x + width / 2, y)
    hole.closePath()
    shape.holes.push(hole)
  })
  return new ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 10 }).translate(
    0,
    0,
    -thickness
  )
}

export function framedPanel(width: number, height: number, border: number, depth: number, x = 0, y = 0, z = 0) {
  return merge([
    block(border, height, depth, x - width / 2 + border / 2, y + height / 2, z),
    block(border, height, depth, x + width / 2 - border / 2, y + height / 2, z),
    block(width - border * 2, border, depth, x, y + border / 2, z),
    block(width - border * 2, border, depth, x, y + height - border / 2, z),
  ])
}

function normalized(geometry: BufferGeometry, hasOwnColors = false) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry
  Object.keys(flat.attributes)
    .filter(name => !KEPT_ATTRIBUTES.has(name) && !(hasOwnColors && name === 'color'))
    .forEach(name => flat.deleteAttribute(name))
  flat.clearGroups()
  if (!flat.attributes.normal) flat.computeVertexNormals()
  if (!flat.attributes.uv) {
    flat.setAttribute('uv', new BufferAttribute(new Float32Array(flat.attributes.position.count * 2), 2))
  }
  return flat
}

export function merge(geometries: BufferGeometry[]): BufferGeometry {
  const merged = mergeGeometries(geometries.map(geometry => normalized(geometry)))
  if (!merged) throw new Error('Alfama: some parts could not be joined because their vertex layouts differ.')
  return merged
}

export function roundedOutline(corners: Vector2[], radius: number) {
  const shape = new Shape()
  corners.forEach((corner, index) => {
    const previous = corners[(index + corners.length - 1) % corners.length]
    const next = corners[(index + 1) % corners.length]
    const arriving = corner.clone().add(previous.clone().sub(corner).setLength(radius))
    const leaving = corner.clone().add(next.clone().sub(corner).setLength(radius))
    if (index === 0) shape.moveTo(arriving.x, arriving.y)
    else shape.lineTo(arriving.x, arriving.y)
    shape.quadraticCurveTo(corner.x, corner.y, leaving.x, leaving.y)
  })
  shape.closePath()
  return shape
}

interface PartOptions {
  frame?: Matrix4
  color?: ColorRepresentation
  hasOwnUvs?: boolean
  hasOwnColors?: boolean
}

export function createPartCollector<FinishName extends string>() {
  const buckets = new Map<FinishName, BufferGeometry[]>()
  const paint = new Color()

  return {
    add(
      finish: FinishName,
      geometry: BufferGeometry,
      { frame, color = '#ffffff', hasOwnUvs = false, hasOwnColors = false }: PartOptions = {}
    ) {
      const part = normalized(geometry, hasOwnColors)
      if (!hasOwnUvs) projectSurfaceUvs(part)
      if (frame) part.applyMatrix4(frame)
      if (!hasOwnColors) {
        paint.set(color)
        const colors = new Float32Array(part.attributes.position.count * 3)
        for (let offset = 0; offset < colors.length; offset += 3) paint.toArray(colors, offset)
        part.setAttribute('color', new BufferAttribute(colors, 3))
      }
      const bucket = buckets.get(finish)
      if (bucket) bucket.push(part)
      else buckets.set(finish, [part])
    },
    build() {
      return [...buckets].map(([finish, parts]) => {
        const geometry = mergeGeometries(parts)
        if (!geometry) throw new Error(`Alfama: the ${finish} parts could not be joined into one mesh.`)
        return { finish, geometry }
      })
    },
  }
}

export type PartCollector<FinishName extends string> = ReturnType<typeof createPartCollector<FinishName>>
export type BuiltPart<FinishName extends string> = { finish: FinishName; geometry: BufferGeometry }

export interface PieceBatch {
  matrices: Matrix4[]
  colors: Color[]
}

export function createPieceCollector<PieceName extends string>() {
  const batches = new Map<PieceName, PieceBatch>()

  return {
    place(piece: PieceName, matrix: Matrix4, color: ColorRepresentation = '#ffffff') {
      const batch = batches.get(piece) ?? { matrices: [], colors: [] }
      batch.matrices.push(matrix)
      batch.colors.push(new Color(color))
      batches.set(piece, batch)
    },
    build() {
      return [...batches].map(([piece, batch]) => ({ piece, batch }))
    },
  }
}

export type PieceCollector<PieceName extends string> = ReturnType<typeof createPieceCollector<PieceName>>
