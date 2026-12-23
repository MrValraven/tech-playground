import { BufferAttribute, BufferGeometry, Color, Vector3 } from 'three'

export const GATHERED = 0.005

export interface Lock {
  path: readonly Vector3[]
  girth: (along: number) => number
  flatness?: number
  sides?: number
  color: Color
  tip?: Color
  outward?: Vector3
  isFine?: boolean
  castsShadow?: boolean
  leaning?: Vector3
  crease?: Color
}

const ARCH = 1.24

const tangent = new Vector3()
const across = new Vector3()
const upward = new Vector3()
const radial = new Vector3()

export class HairCanvas {
  readonly points: number[] = []
  readonly normals: number[] = []
  readonly colors: number[] = []
  readonly flows: number[] = []
  readonly strands: number[] = []
  readonly faces: number[] = []
  readonly shadowFaces: number[] = []

  get count() {
    return this.points.length / 3
  }

  addVertex(point: Vector3, normal: Vector3, flow: Vector3, color: Color, strand: number, along: number, swirl = 0) {
    this.points.push(point.x, point.y, point.z)
    this.normals.push(normal.x, normal.y, normal.z)
    this.flows.push(flow.x, flow.y, flow.z)
    this.colors.push(color.r, color.g, color.b)
    this.strands.push(strand, along, swirl)
  }

  addLock({ path, girth, flatness = 1, sides = 6, color, tip, outward, isFine = false, castsShadow = false, leaning, crease }: Lock) {
    const start = this.count
    const seed = (start * 0.6180339) % 17
    const last = path.length - 1
    const place = new Vector3()
    const normal = new Vector3()
    const tone = new Color()
    const shaded = new Color()
    path.forEach((spot, index) => {
      const along = index / last
      tangent.subVectors(path[Math.min(last, index + 1)], path[Math.max(0, index - 1)]).normalize()
      if (outward) upward.copy(outward)
      else if (index === 0) upward.set(0.13, 0.31, 0.94)
      across.crossVectors(tangent, upward).normalize()
      upward.crossVectors(across, tangent).normalize()
      const radius = girth(along)
      tone.copy(color)
      if (tip) tone.lerp(tip, along)
      for (let side = 0; side <= sides; side++) {
        const turn = crease ? ((side / sides - 0.5) * ARCH + 0.5) * Math.PI : (side / sides) * Math.PI * 2
        radial.copy(across).multiplyScalar(Math.cos(turn)).addScaledVector(upward, Math.sin(turn) * flatness)
        place.copy(spot).addScaledVector(radial, radius)
        normal.copy(across).multiplyScalar(Math.cos(turn) * flatness).addScaledVector(upward, Math.sin(turn)).normalize()
        if (leaning) normal.lerp(leaning, 0.3).normalize()
        if (isFine && outward) normal.lerp(outward, 0.85).normalize()
        if (crease) shaded.copy(tone).lerp(crease, 0.75 * Math.abs(Math.cos(turn)))
        this.addVertex(place, normal, tangent, crease ? shaded : tone, seed + (isFine ? 0 : side / sides), along)
      }
    })
    const width = sides + 1
    const skipped = 2
    for (let index = 0; castsShadow && index < last; index += skipped) {
      const rise = (Math.min(last, index + skipped) - index) * width
      for (let side = 0; side < sides; side++) {
        const corner = start + index * width + side
        this.shadowFaces.push(corner, corner + rise + 1, corner + 1, corner, corner + rise, corner + rise + 1)
      }
    }
    for (let index = 0; index < last; index++) {
      for (let side = 0; side < sides; side++) {
        const corner = start + index * width + side
        this.faces.push(corner, corner + width + 1, corner + 1, corner, corner + width, corner + width + 1)
      }
    }
  }

  addSheet(start: number, rows: number, columns: number, stride: number, faces: number[]) {
    const width = columns + 1
    for (let row = 0; row < rows; row += stride) {
      const rise = (Math.min(rows, row + stride) - row) * width
      for (let column = 0; column < columns; column += stride) {
        const corner = start + row * width + column
        const side = Math.min(columns, column + stride) - column
        faces.push(corner, corner + side, corner + rise + side, corner, corner + rise + side, corner + rise)
      }
    }
  }

  build() {
    const geometry = new BufferGeometry()
    const add = (name: string, values: number[], size: number) => geometry.setAttribute(name, new BufferAttribute(new Float32Array(values), size))
    add('position', this.points, 3)
    add('normal', this.normals, 3)
    add('color', this.colors, 3)
    add('flow', this.flows, 3)
    add('strand', this.strands, 3)
    return { geometry, shown: this.faces, casting: this.shadowFaces }
  }
}
