import { BufferAttribute, BufferGeometry, Vector3 } from 'three'

export interface GridVertex {
  point: Vector3
  u: number
  v: number
}

export function clampShare(value: number) {
  return Math.min(Math.max(value, 0), 1)
}

export function easeBetween(low: number, high: number, value: number) {
  const share = clampShare((value - low) / (high - low))
  return share * share * (3 - 2 * share)
}

export function blend(from: number, to: number, share: number) {
  return from + (to - from) * share
}

export function gridGeometry(columns: number, rows: number, vertexAt: (column: number, row: number) => GridVertex) {
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      const { point, u, v } = vertexAt(column, row)
      positions.push(point.x, point.y, point.z)
      uvs.push(u, v)
    }
  }
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const corner = row * (columns + 1) + column
      const above = corner + columns + 1
      indices.push(corner, corner + 1, above, corner + 1, above + 1, above)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

export function weldSeamNormals(geometry: BufferGeometry, columns: number, rows: number) {
  const normals = geometry.attributes.normal
  const first = new Vector3()
  const last = new Vector3()
  for (let row = 0; row <= rows; row++) {
    const start = row * (columns + 1)
    first.fromBufferAttribute(normals, start)
    last.fromBufferAttribute(normals, start + columns)
    first.add(last).normalize()
    normals.setXYZ(start, first.x, first.y, first.z)
    normals.setXYZ(start + columns, first.x, first.y, first.z)
  }
  return geometry
}
