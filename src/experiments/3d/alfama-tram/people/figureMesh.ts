import { BufferAttribute, BufferGeometry, Color, Matrix4, Vector3 } from 'three'
import type { ColorRepresentation } from 'three'

export type Triple = readonly [number, number, number]
export type Influence = readonly (readonly [joint: number, share: number])[]
export type InfluenceAt = (x: number, y: number, z: number) => Influence
export type PaintAt = (x: number, y: number, z: number, angle: number) => ColorRepresentation

export const FABRIC = { plain: 0, hoops: 1, pinstripe: 2, check: 3, dots: 4, blossom: 5, knit: 6 } as const
export type FabricName = keyof typeof FABRIC

export interface Finish {
  joints: Influence | InfluenceAt
  color: ColorRepresentation | PaintAt
  trim?: ColorRepresentation
  fabric?: FabricName
  frame?: Matrix4
}

export interface Ring {
  at: Triple
  side: number
  front: number
  back?: number
}

interface LoftOptions extends Finish {
  segments?: number
  axis?: 'y' | 'z'
  arc?: readonly [number, number]
  start?: 'round' | 'flat'
  end?: 'round' | 'flat'
  swell?: (angle: number, ringShare: number) => number
}

const JOINTS_PER_VERTEX = 4
const paint = new Color()
const trimPaint = new Color()
const spot = new Vector3()

const thinOut = <Item>(items: Item[]) => items.filter((_, index) => index % 2 === 0 || index === items.length - 1)

export class FigureMesh {
  private positions: number[] = []
  private normals: number[] = []
  private colors: number[] = []
  private trims: number[] = []
  private joints: number[] = []
  private shares: number[] = []
  private belongings: number[] = []
  private indices: number[] = []
  private row = 0
  private readonly silhouette?: FigureMesh

  constructor(silhouette?: FigureMesh) {
    this.silhouette = silhouette
  }

  startFigure(row: number) {
    this.row = row
    this.silhouette?.startFigure(row)
  }

  private get vertexCount() {
    return this.positions.length / 3
  }

  private addVertex(x: number, y: number, z: number, angle: number, finish: Finish) {
    spot.set(x, y, z)
    if (finish.frame) spot.applyMatrix4(finish.frame)
    this.positions.push(spot.x, spot.y, spot.z)
    this.normals.push(0, 0, 0)
    paint.set(typeof finish.color === 'function' ? finish.color(spot.x, spot.y, spot.z, angle) : finish.color)
    this.colors.push(paint.r, paint.g, paint.b)
    if (finish.trim) trimPaint.set(finish.trim)
    else trimPaint.copy(paint)
    this.trims.push(trimPaint.r, trimPaint.g, trimPaint.b)
    const influence = typeof finish.joints === 'function' ? finish.joints(spot.x, spot.y, spot.z) : finish.joints
    let total = 0
    for (let slot = 0; slot < JOINTS_PER_VERTEX; slot++) total += influence[slot]?.[1] ?? 0
    for (let slot = 0; slot < JOINTS_PER_VERTEX; slot++) {
      this.joints.push(influence[slot]?.[0] ?? 0)
      this.shares.push((influence[slot]?.[1] ?? 0) / total)
    }
    this.belongings.push(this.row, FABRIC[finish.fabric ?? 'plain'])
  }

  private smoothNormals(fromVertex: number, fromIndex: number) {
    const { positions, normals, indices } = this
    for (let corner = fromIndex; corner < indices.length; corner += 3) {
      const first = indices[corner] * 3
      const second = indices[corner + 1] * 3
      const third = indices[corner + 2] * 3
      const alongX = positions[second] - positions[first]
      const alongY = positions[second + 1] - positions[first + 1]
      const alongZ = positions[second + 2] - positions[first + 2]
      const acrossX = positions[third] - positions[first]
      const acrossY = positions[third + 1] - positions[first + 1]
      const acrossZ = positions[third + 2] - positions[first + 2]
      const normalX = alongY * acrossZ - alongZ * acrossY
      const normalY = alongZ * acrossX - alongX * acrossZ
      const normalZ = alongX * acrossY - alongY * acrossX
      for (const vertex of [first, second, third]) {
        normals[vertex] += normalX
        normals[vertex + 1] += normalY
        normals[vertex + 2] += normalZ
      }
    }
    for (let vertex = fromVertex * 3; vertex < normals.length; vertex += 3) {
      const length = Math.hypot(normals[vertex], normals[vertex + 1], normals[vertex + 2]) || 1
      normals[vertex] /= length
      normals[vertex + 1] /= length
      normals[vertex + 2] /= length
    }
  }

  loft(rings: Ring[], options: LoftOptions) {
    this.silhouette?.loft(thinOut(rings), { ...options, segments: Math.max(4, Math.round((options.segments ?? 8) * 0.5)) })
    const { segments = 8, axis = 'y', arc, start, end, swell } = options
    const isOpen = arc !== undefined
    const columns = isOpen ? segments + 1 : segments
    const [arcFrom, arcTo] = arc ?? [0, Math.PI * 2]
    const fromVertex = this.vertexCount
    const fromIndex = this.indices.length
    const travel = axis === 'y' ? rings[rings.length - 1].at[1] - rings[0].at[1] : rings[0].at[2] - rings[rings.length - 1].at[2]
    const isFlipped = travel < 0

    const addRing = (ring: Ring, ringShare: number) => {
      const first = this.vertexCount
      const { at, side, front, back = front } = ring
      for (let column = 0; column < columns; column++) {
        const angle = arcFrom + ((arcTo - arcFrom) * column) / segments
        const reach = swell ? swell(angle, ringShare) : 1
        const sideways = Math.sin(angle) * side * reach
        const outward = Math.cos(angle) * (Math.cos(angle) > 0 ? front : back) * reach
        if (axis === 'y') this.addVertex(at[0] + sideways, at[1], at[2] + outward, angle, options)
        else this.addVertex(at[0] + sideways, at[1] + outward, at[2], angle, options)
      }
      return first
    }
    const addTriangle = (first: number, second: number, third: number) => {
      if (isFlipped) this.indices.push(first, third, second)
      else this.indices.push(first, second, third)
    }
    const addCap = (ring: Ring, ringStart: number, isTop: boolean) => {
      const center = this.vertexCount
      this.addVertex(ring.at[0], ring.at[1], ring.at[2], 0, options)
      for (let column = 0; column < segments; column++) {
        const here = ringStart + column
        const beside = ringStart + ((column + 1) % columns)
        if (isTop) addTriangle(center, here, beside)
        else addTriangle(center, beside, here)
      }
    }

    const ringStarts = rings.map((ring, index) => addRing(ring, index / Math.max(1, rings.length - 1)))
    for (let level = 0; level < rings.length - 1; level++) {
      for (let column = 0; column < segments; column++) {
        const beside = (column + 1) % columns
        const lower = ringStarts[level]
        const upper = ringStarts[level + 1]
        addTriangle(lower + column, lower + beside, upper + column)
        addTriangle(lower + beside, upper + beside, upper + column)
      }
    }
    if (start === 'round') addCap(rings[0], ringStarts[0], false)
    if (end === 'round') addCap(rings[rings.length - 1], ringStarts[ringStarts.length - 1], true)
    this.smoothNormals(fromVertex, fromIndex)
    if (start === 'flat') this.flatCap(() => addCap(rings[0], addRing(rings[0], 0), false))
    if (end === 'flat') this.flatCap(() => addCap(rings[rings.length - 1], addRing(rings[rings.length - 1], 1), true))
  }

  sculpt(levels: number, segments: number, finish: Finish, surface: (angle: number, level: number) => Triple) {
    this.silhouette?.sculpt(Math.ceil(levels / 2), Math.max(5, Math.ceil(segments / 2)), finish, (angle, level) =>
      surface(angle, Math.min(levels - 1, level * 2))
    )
    const fromVertex = this.vertexCount
    const fromIndex = this.indices.length
    for (let level = 0; level < levels; level++) {
      for (let column = 0; column < segments; column++) {
        const angle = (column / segments) * Math.PI * 2
        const [x, y, z] = surface(angle, level)
        this.addVertex(x, y, z, angle, finish)
      }
    }
    for (let level = 0; level < levels - 1; level++) {
      for (let column = 0; column < segments; column++) {
        const here = fromVertex + level * segments + column
        const beside = fromVertex + level * segments + ((column + 1) % segments)
        this.indices.push(here, beside, here + segments, beside, beside + segments, here + segments)
      }
    }
    this.smoothNormals(fromVertex, fromIndex)
  }

  private flatCap(addParts: () => void) {
    const fromVertex = this.vertexCount
    const fromIndex = this.indices.length
    addParts()
    this.smoothNormals(fromVertex, fromIndex)
  }

  blob(center: Triple, radii: Triple, finish: Finish, segments = 8, levels = 4) {
    const rings: Ring[] = []
    for (let level = 0; level <= levels; level++) {
      const slope = -Math.PI / 2 + (Math.PI * (level + 0.35)) / (levels + 0.7)
      const reach = Math.cos(slope)
      rings.push({
        at: [center[0], center[1] + Math.sin(slope) * radii[1], center[2]],
        side: radii[0] * reach,
        front: radii[2] * reach,
      })
    }
    this.loft(rings, { ...finish, segments, start: 'round', end: 'round' })
  }

  tube(path: Triple[], radius: number | ((share: number) => number), finish: Finish, sides = 5, isLoop = false) {
    this.silhouette?.tube(isLoop ? path.filter((_, index) => index % 2 === 0) : thinOut(path), radius, finish, 3, isLoop)
    const fromVertex = this.vertexCount
    const fromIndex = this.indices.length
    const direction = new Vector3()
    const across = new Vector3()
    const upward = new Vector3()
    const count = path.length
    path.forEach((point, index) => {
      const before = path[isLoop ? (index + count - 1) % count : Math.max(0, index - 1)]
      const after = path[isLoop ? (index + 1) % count : Math.min(count - 1, index + 1)]
      direction.set(after[0] - before[0], after[1] - before[1], after[2] - before[2]).normalize()
      if (index === 0) across.set(Math.abs(direction.x) > 0.8 ? 0 : 1, 0, Math.abs(direction.x) > 0.8 ? 1 : 0)
      upward.crossVectors(direction, across).normalize()
      across.crossVectors(upward, direction).normalize()
      const reach = typeof radius === 'number' ? radius : radius(index / Math.max(1, count - 1))
      for (let side = 0; side < sides; side++) {
        const angle = (side / sides) * Math.PI * 2
        const rightward = Math.cos(angle) * reach
        const rising = Math.sin(angle) * reach
        this.addVertex(
          point[0] + across.x * rightward + upward.x * rising,
          point[1] + across.y * rightward + upward.y * rising,
          point[2] + across.z * rightward + upward.z * rising,
          angle,
          finish
        )
      }
    })
    const spans = isLoop ? count : count - 1
    for (let span = 0; span < spans; span++) {
      const here = fromVertex + span * sides
      const next = fromVertex + ((span + 1) % count) * sides
      for (let side = 0; side < sides; side++) {
        const beside = (side + 1) % sides
        this.indices.push(here + side, next + side, here + beside, here + beside, next + side, next + beside)
      }
    }
    this.smoothNormals(fromVertex, fromIndex)
  }

  box(center: Triple, size: Triple, finish: Finish) {
    this.silhouette?.box(center, size, finish)
    const faces: [Triple, Triple, Triple][] = [
      [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
      [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
      [[1, 0, 0], [0, 0, -1], [0, 1, 0]],
      [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
      [[0, 1, 0], [1, 0, 0], [0, 0, -1]],
      [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
    ]
    for (const [outward, across, upward] of faces) {
      const fromVertex = this.vertexCount
      const fromIndex = this.indices.length
      for (const [horizontal, vertical] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        this.addVertex(
          center[0] + ((outward[0] + across[0] * horizontal + upward[0] * vertical) * size[0]) / 2,
          center[1] + ((outward[1] + across[1] * horizontal + upward[1] * vertical) * size[1]) / 2,
          center[2] + ((outward[2] + across[2] * horizontal + upward[2] * vertical) * size[2]) / 2,
          0,
          finish
        )
      }
      this.indices.push(fromVertex, fromVertex + 1, fromVertex + 2, fromVertex, fromVertex + 2, fromVertex + 3)
      this.smoothNormals(fromVertex, fromIndex)
    }
  }

  build() {
    const geometry = new BufferGeometry()
    const packUnit = (values: number[]) => Uint16Array.from(values, value => Math.round(value * 65535))
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(this.positions), 3))
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(this.normals), 3))
    geometry.setAttribute('color', new BufferAttribute(packUnit(this.colors), 3, true))
    geometry.setAttribute('trim', new BufferAttribute(packUnit(this.trims), 3, true))
    geometry.setAttribute('joints', new BufferAttribute(new Uint8Array(this.joints), 4))
    geometry.setAttribute('jointShares', new BufferAttribute(new Float32Array(this.shares), 4))
    geometry.setAttribute('belonging', new BufferAttribute(new Uint16Array(this.belongings), 2))
    geometry.setIndex(new BufferAttribute(new Uint32Array(this.indices), 1))
    return geometry
  }
}

export interface FigureCanvas {
  solid: FigureMesh
  detail: FigureMesh
}
