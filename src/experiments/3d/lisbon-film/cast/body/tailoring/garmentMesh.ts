import { BufferAttribute, BufferGeometry, Color, Vector3 } from 'three'
import type { ColorRepresentation } from 'three'
import { FABRIC } from './fabrics'
import type { FabricName } from './fabrics'
import type { Influence, InfluenceAt } from './influences'

export type Amount = number | ((across: number, along: number) => number)
export type Surface = (across: number, along: number, target: Vector3) => Vector3

export interface ClothFinish {
  joints: InfluenceAt
  color: ColorRepresentation
  fabric: FabricName
  crease?: Amount
  drape?: Amount
  shade?: Amount
}

type Edge = 'left' | 'right' | 'bottom' | 'top'

export interface SheetPlan extends ClothFinish {
  columns: number
  rows: number
  surface: Surface
  isClosed?: boolean
  isFlipped?: boolean
  thickness?: number
  rolled?: readonly Edge[]
  weaveSize?: readonly [number, number]
  isOutlined?: boolean
}

export interface SolidShape {
  positions: ArrayLike<number>
  normals: ArrayLike<number>
  indices: ArrayLike<number>
}

export interface LayeredShape extends SolidShape {
  closeIndices?: ArrayLike<number>
  outline: ArrayLike<number>
}

export interface GarmentRanges {
  close: number
  worn: number
  far: number
  outline: number
}

export interface SolidDetail {
  place: Vector3
  facing: Vector3
  weaveX: number
  weaveY: number
  crease: number
  drape: number
  shade: number
  color: ColorRepresentation
  joints: Influence | null
}

export type Describe = (detail: SolidDetail) => void

const ROLL = [
  [0.45, 0.16],
  [0.45, 0.84],
  [0, 1],
  [-3.2, 1.1],
] as const

const BONES_PER_VERTEX = 4
const OUTLINE_STRIDE = 2
const STITCH_WIDTH = 0.0062
const RIB_WIDTH = 0.0105
const paint = new Color()
const spot = new Vector3()
const outward = new Vector3()
const facing = new Vector3()

const amountAt = (amount: Amount | undefined, fallback: number, across: number, along: number) => (typeof amount === 'function' ? amount(across, along) : (amount ?? fallback))

export class GarmentMesh {
  private readonly positions: number[] = []
  private readonly normals: number[] = []
  private readonly colors: number[] = []
  private readonly bones: number[] = []
  private readonly shares: number[] = []
  private readonly weaves: number[] = []
  private readonly traits: number[] = []
  private readonly indices: number[] = []
  private readonly closeIndices: number[] = []
  private readonly farIndices: number[] = []
  private readonly outline: number[] = []

  private get vertexCount() {
    return this.positions.length / 3
  }

  private addVertex(place: Vector3, finish: ClothFinish, weaveX: number, weaveY: number, across: number, along: number, anchor = place) {
    this.positions.push(place.x, place.y, place.z)
    this.normals.push(0, 0, 0)
    paint.set(finish.color)
    this.colors.push(paint.r, paint.g, paint.b)
    this.influence(finish.joints(anchor.x, anchor.y, anchor.z))
    this.weaves.push(weaveX, weaveY, amountAt(finish.crease, 0, across, along), amountAt(finish.drape, 0, across, along))
    this.traits.push(FABRIC[finish.fabric], amountAt(finish.shade, 1, across, along))
    return this.vertexCount - 1
  }

  private influence(influence: ReturnType<InfluenceAt>) {
    const strongest = influence.length > BONES_PER_VERTEX ? [...influence].sort((first, second) => second[1] - first[1]) : influence
    let total = 0
    for (let slot = 0; slot < BONES_PER_VERTEX; slot++) total += strongest[slot]?.[1] ?? 0
    for (let slot = 0; slot < BONES_PER_VERTEX; slot++) {
      this.bones.push(strongest[slot]?.[0] ?? 0)
      this.shares.push((strongest[slot]?.[1] ?? 0) / total)
    }
  }

  private read(values: number[], vertex: number, target: Vector3) {
    return target.set(values[vertex * 3], values[vertex * 3 + 1], values[vertex * 3 + 2])
  }

  sheet(plan: SheetPlan) {
    const { columns, rows, surface, isClosed = false, isFlipped = false, thickness = 0, rolled = [] } = plan
    const fromVertex = this.vertexCount
    const fromIndex = this.indices.length
    const stride = columns + 1
    const [measuredWidth, weaveHeight] = plan.weaveSize ?? this.measure(surface)
    const repeat = plan.fabric === 'knit' ? STITCH_WIDTH : plan.fabric === 'rib' ? RIB_WIDTH : 0
    const weaveWidth = isClosed && repeat > 0 ? Math.round(measuredWidth / repeat) * repeat : measuredWidth
    for (let row = 0; row <= rows; row++) {
      for (let column = 0; column <= columns; column++) {
        const across = column / columns
        const along = row / rows
        surface(isClosed && column === columns ? 0 : across, along, spot)
        this.addVertex(spot, plan, across * weaveWidth, along * weaveHeight, across, along)
      }
    }
    const at = (column: number, row: number) => fromVertex + row * stride + column
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        this.quad(at(column, row), at(column + 1, row), at(column + 1, row + 1), at(column, row + 1), isFlipped)
      }
    }
    if (plan.isOutlined !== false) this.outlineSheet(at, columns, rows, isFlipped)
    this.smoothNormals(fromVertex, fromIndex)
    if (isClosed) for (let row = 0; row <= rows; row++) this.weld(at(0, row), at(columns, row))
    if (thickness === 0) return
    const everyColumn = Array.from({ length: stride }, (_, column) => column)
    const everyRow = Array.from({ length: rows + 1 }, (_, row) => row)
    const edges: Record<Edge, [number[], number[]]> = {
      bottom: [everyColumn.map(column => at(column, 0)), everyColumn.map(column => at(column, 1))],
      top: [everyColumn.map(column => at(column, rows)).reverse(), everyColumn.map(column => at(column, rows - 1)).reverse()],
      left: [everyRow.map(row => at(0, row)).reverse(), everyRow.map(row => at(1, row)).reverse()],
      right: [everyRow.map(row => at(columns, row)), everyRow.map(row => at(columns - 1, row))],
    }
    for (const edge of rolled) this.rollEdge(edges[edge][0], edges[edge][1], thickness, plan, isFlipped)
  }

  private measure(surface: Surface): [number, number] {
    const before = new Vector3()
    const length = (place: (share: number) => Vector3) => {
      let total = 0
      before.copy(place(0))
      for (let step = 1; step <= 24; step++) {
        const here = place(step / 24)
        total += here.distanceTo(before)
        before.copy(here)
      }
      return total
    }
    return [length(share => surface(Math.min(share, 0.9999), 0.5, spot)), length(share => surface(0.25, share, spot))]
  }

  private quad(first: number, second: number, third: number, fourth: number, isFlipped: boolean, indices = this.indices) {
    if (isFlipped) indices.push(first, third, second, first, fourth, third)
    else indices.push(first, second, third, first, third, fourth)
  }

  private outlineSheet(at: (column: number, row: number) => number, columns: number, rows: number, isFlipped: boolean) {
    for (let row = 0; row < rows; row += OUTLINE_STRIDE) {
      const nextRow = Math.min(rows, row + OUTLINE_STRIDE)
      for (let column = 0; column < columns; column += OUTLINE_STRIDE) {
        const nextColumn = Math.min(columns, column + OUTLINE_STRIDE)
        this.quad(at(column, row), at(nextColumn, row), at(nextColumn, nextRow), at(column, nextRow), isFlipped, this.outline)
      }
    }
  }

  private rollEdge(edge: number[], inner: number[], thickness: number, finish: ClothFinish, isFlipped: boolean) {
    const fromVertex = this.vertexCount
    const fromIndex = this.indices.length
    const place = new Vector3()
    const count = edge.length
    for (const vertex of edge) this.copyVertex(vertex)
    for (const [out, deep] of ROLL) {
      edge.forEach((vertex, index) => {
        this.read(this.positions, vertex, spot)
        this.read(this.positions, inner[index], outward).sub(spot).negate().normalize()
        this.read(this.normals, vertex, facing)
        place.copy(spot).addScaledVector(outward, out * thickness).addScaledVector(facing, -deep * thickness)
        const weaveX = this.weaves[vertex * 4] + out * thickness
        const weaveY = this.weaves[vertex * 4 + 1] + out * thickness
        this.addVertex(place, { ...finish, shade: deep > 0.9 ? 0.45 : 0.85, crease: 0, drape: 0 }, weaveX, weaveY, 0, 0, spot)
      })
    }
    for (let level = 0; level < ROLL.length; level++) {
      for (let index = 0; index < count - 1; index++) {
        const here = fromVertex + level * count + index
        this.quad(here + count, here + count + 1, here + 1, here, isFlipped)
      }
    }
    this.smoothNormals(fromVertex, fromIndex)
    edge.forEach((vertex, index) => this.weld(vertex, fromVertex + index))
  }

  private copyVertex(vertex: number) {
    const copy = (values: number[], size: number) => {
      for (let slot = 0; slot < size; slot++) values.push(values[vertex * size + slot])
    }
    copy(this.positions, 3)
    this.normals.push(0, 0, 0)
    copy(this.colors, 3)
    copy(this.bones, 4)
    copy(this.shares, 4)
    copy(this.weaves, 4)
    copy(this.traits, 2)
  }

  solid(shape: LayeredShape, finish: ClothFinish, describe?: Describe, isMirrored = false) {
    const fromVertex = this.vertexCount
    const detail: SolidDetail = { place: new Vector3(), facing: new Vector3(), weaveX: 0, weaveY: 0, crease: 0, drape: 0, shade: 1, color: finish.color, joints: null }
    for (let vertex = 0; vertex < shape.positions.length; vertex += 3) {
      detail.place.fromArray(shape.positions, vertex)
      detail.facing.fromArray(shape.normals, vertex)
      detail.weaveX = detail.place.x + detail.place.z
      detail.weaveY = detail.place.y + detail.place.z * 0.5
      describe?.(detail)
      if (isMirrored) {
        detail.place.x *= -1
        detail.facing.x *= -1
      }
      const { place, facing: normal, weaveX, weaveY, crease, drape, shade, color, joints } = detail
      this.positions.push(place.x, place.y, place.z)
      this.normals.push(normal.x, normal.y, normal.z)
      paint.set(color)
      this.colors.push(paint.r, paint.g, paint.b)
      this.influence(joints ?? finish.joints(place.x, place.y, place.z))
      this.weaves.push(weaveX, weaveY, crease, drape)
      this.traits.push(FABRIC[finish.fabric], shade)
    }
    const copy = (from: ArrayLike<number>, to: number[]) => {
      for (let corner = 0; corner < from.length; corner += 3) {
        const [first, second, third] = [from[corner], from[corner + 1], from[corner + 2]]
        if (isMirrored) to.push(fromVertex + first, fromVertex + third, fromVertex + second)
        else to.push(fromVertex + first, fromVertex + second, fromVertex + third)
      }
    }
    copy(shape.outline, this.outline)
    if (shape.closeIndices) copy(shape.closeIndices, this.closeIndices)
    copy(shape.indices, shape.closeIndices ? this.farIndices : this.indices)
  }

  private weld(first: number, second: number) {
    const { normals } = this
    this.read(normals, first, facing).add(this.read(normals, second, outward)).normalize()
    for (const vertex of [first, second]) {
      normals[vertex * 3] = facing.x
      normals[vertex * 3 + 1] = facing.y
      normals[vertex * 3 + 2] = facing.z
    }
  }

  private smoothNormals(fromVertex: number, fromIndex: number) {
    const { positions, normals, indices } = this
    const origin = new Vector3()
    for (let corner = fromIndex; corner < indices.length; corner += 3) {
      const [first, second, third] = [indices[corner], indices[corner + 1], indices[corner + 2]]
      this.read(positions, first, origin)
      this.read(positions, second, spot).sub(origin)
      this.read(positions, third, outward).sub(origin)
      facing.crossVectors(spot, outward)
      for (const vertex of [first, second, third]) {
        normals[vertex * 3] += facing.x
        normals[vertex * 3 + 1] += facing.y
        normals[vertex * 3 + 2] += facing.z
      }
    }
    for (let vertex = fromVertex; vertex < this.vertexCount; vertex++) {
      this.read(normals, vertex, facing).normalize()
      normals[vertex * 3] = facing.x
      normals[vertex * 3 + 1] = facing.y
      normals[vertex * 3 + 2] = facing.z
    }
  }

  build(): { geometry: BufferGeometry; ranges: GarmentRanges } {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(this.positions), 3))
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(this.normals), 3))
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(this.colors), 3))
    geometry.setAttribute('bones', new BufferAttribute(new Uint8Array(this.bones), 4))
    geometry.setAttribute('boneShares', new BufferAttribute(new Float32Array(this.shares), 4))
    geometry.setAttribute('weave', new BufferAttribute(new Float32Array(this.weaves), 4))
    geometry.setAttribute('traits', new BufferAttribute(new Float32Array(this.traits), 2))
    const { closeIndices, indices, farIndices, outline } = this
    const order = new Uint32Array(closeIndices.length + indices.length + farIndices.length + outline.length)
    order.set(closeIndices)
    order.set(indices, closeIndices.length)
    order.set(farIndices, closeIndices.length + indices.length)
    order.set(outline, order.length - outline.length)
    geometry.setIndex(new BufferAttribute(order, 1))
    return { geometry, ranges: { close: closeIndices.length, worn: indices.length, far: farIndices.length, outline: outline.length } }
  }
}
