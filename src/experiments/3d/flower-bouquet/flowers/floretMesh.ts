import { BufferAttribute, BufferGeometry, Matrix4, Vector3 } from 'three'

const WORLD_UP = new Vector3(0, 1, 0)
const WORLD_SIDE = new Vector3(1, 0, 0)

export interface TubeRing {
  centre: Vector3
  radius: number
}

export interface SurfacePoint {
  position: Vector3
  normal: Vector3
}

export function perpendicularTo(direction: Vector3, preferred: Vector3 = WORLD_UP): Vector3 {
  const candidate = preferred.clone().addScaledVector(direction, -preferred.dot(direction))
  if (candidate.lengthSq() > 0.0004) return candidate.normalize()
  return WORLD_SIDE.clone().addScaledVector(direction, -WORLD_SIDE.dot(direction)).normalize()
}

export function standFacing(position: Vector3, facing: Vector3, upward: Vector3, scale = 1): Matrix4 {
  const axis = facing.clone().normalize()
  const crown = perpendicularTo(axis, upward)
  const side = new Vector3().crossVectors(crown, axis)
  return new Matrix4().makeBasis(crown, axis, side).scale(new Vector3().setScalar(scale)).setPosition(position)
}

export class FloretMesh {
  private readonly positions: number[] = []
  private readonly normals: number[] = []
  private readonly uvs: number[] = []
  private readonly indices: number[] = []

  addVertex({ position, normal }: SurfacePoint, u: number, v: number): number {
    this.positions.push(position.x, position.y, position.z)
    this.normals.push(normal.x, normal.y, normal.z)
    this.uvs.push(u, v)
    return this.positions.length / 3 - 1
  }

  addTriangle(first: number, second: number, third: number) {
    if (this.isSamePlace(first, second) || this.isSamePlace(second, third) || this.isSamePlace(third, first)) return
    if (this.facesItsNormals(first, second, third)) this.indices.push(first, second, third)
    else this.indices.push(first, third, second)
  }

  private vertexAt(source: number[], index: number) {
    return new Vector3().fromArray(source, index * 3)
  }

  private facesItsNormals(first: number, second: number, third: number) {
    const corner = this.vertexAt(this.positions, first)
    const face = this.vertexAt(this.positions, second)
      .sub(corner)
      .cross(this.vertexAt(this.positions, third).sub(corner))
    const shared = [first, second, third].reduce((sum, index) => sum.add(this.vertexAt(this.normals, index)), new Vector3())
    return face.dot(shared) >= 0
  }

  private isSamePlace(first: number, second: number) {
    return [0, 1, 2].every((axis) => Math.abs(this.positions[first * 3 + axis] - this.positions[second * 3 + axis]) < 1e-7)
  }

  addGrid(rows: number, columns: number, surfaceAt: (row: number, column: number) => SurfacePoint, uvAt: (row: number, column: number) => [number, number]) {
    const start = this.positions.length / 3
    for (let row = 0; row <= rows; row++) {
      for (let column = 0; column <= columns; column++) {
        this.addVertex(surfaceAt(row, column), ...uvAt(row, column))
      }
    }
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const corner = start + row * (columns + 1) + column
        const above = corner + columns + 1
        this.addTriangle(corner, above, corner + 1)
        this.addTriangle(corner + 1, above, above + 1)
      }
    }
  }

  addTube(rings: TubeRing[], sides: number, tag?: number) {
    const lastRing = rings.length - 1
    const directions = rings.map((_, index) =>
      rings[Math.min(index + 1, lastRing)].centre.clone().sub(rings[Math.max(index - 1, 0)].centre).normalize(),
    )
    const crowns: Vector3[] = []
    directions.forEach((direction, index) => {
      crowns.push(perpendicularTo(direction, index === 0 ? WORLD_SIDE : crowns[index - 1]))
    })
    this.addGrid(
      lastRing,
      sides,
      (row, column) => {
        const around = (column / sides) * Math.PI * 2
        const crown = crowns[row]
        const side = new Vector3().crossVectors(directions[row], crown)
        const normal = crown.clone().multiplyScalar(Math.cos(around)).addScaledVector(side, Math.sin(around))
        return { position: rings[row].centre.clone().addScaledVector(normal, rings[row].radius), normal }
      },
      (row, column) => [tag ?? column / sides, row / lastRing],
    )
  }

  addLathe(stand: Matrix4, profile: { radius: number; height: number }[], sides: number, tag: number, flare: (row: number, around: number) => number = () => 0) {
    const lastRow = profile.length - 1
    this.addGrid(
      lastRow,
      sides,
      (row, column) => {
        const around = (column / sides) * Math.PI * 2
        const { radius, height } = profile[row]
        const before = profile[Math.max(row - 1, 0)]
        const after = profile[Math.min(row + 1, lastRow)]
        const rise = after.height - before.height
        const spread = after.radius - before.radius
        const steepness = Math.hypot(rise, spread) || 1
        const flared = flare(row, around)
        const reach = radius + flared * 1.2
        const position = new Vector3(Math.cos(around) * reach, height + flared, Math.sin(around) * reach)
        const normal = new Vector3((Math.cos(around) * rise) / steepness, -spread / steepness, (Math.sin(around) * rise) / steepness)
        return { position: position.applyMatrix4(stand), normal: normal.transformDirection(stand) }
      },
      (row) => [tag, row / lastRow],
    )
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(this.positions), 3))
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(this.normals), 3))
    geometry.setAttribute('uv', new BufferAttribute(new Float32Array(this.uvs), 2))
    geometry.setIndex(this.indices)
    return geometry
  }
}
