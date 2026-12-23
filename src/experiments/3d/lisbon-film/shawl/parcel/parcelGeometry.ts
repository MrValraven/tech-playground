import { BufferAttribute, BufferGeometry } from 'three'
import { createRandom, randomBetween } from '../../../alfama-tram/random'
import { CLOTH_SIZE } from '../cloth/weave'

export const PARCEL = { width: 0.34, depth: 0.24, height: 0.062, overhang: 0.03 }

const LAYERS = [0.013, 0.008, 0.009, 0.007, 0.012, 0.008]
const AROUND = 28
const ALONG = 26
const FLAP_ROWS = 40
const PLAIN = 0.5

interface Mesh {
  positions: number[]
  places: number[]
  shades: number[]
  indices: number[]
}

const sagAt = (across: number, deep: number) => -((across / PARCEL.width) ** 2) * 0.05 - ((deep / PARCEL.depth) ** 2) * 0.012

function layLattice(mesh: Mesh, columns: number, rows: number, spotAt: (column: number, row: number) => readonly [number, number, number, number, number, number]) {
  const first = mesh.positions.length / 3
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      const [x, y, z, u, v, shade] = spotAt(column / columns, row / rows)
      mesh.positions.push(x, y + sagAt(x, z), z)
      mesh.places.push(u, v)
      mesh.shades.push(shade, shade * shade, shade * shade)
      if (row === rows || column === columns) continue
      const corner = first + row * (columns + 1) + column
      mesh.indices.push(corner, corner + 1, corner + columns + 1, corner + 1, corner + columns + 2, corner + columns + 1)
    }
  }
}

function layFold(mesh: Mesh, bottom: number, thickness: number, seed: number) {
  const random = createRandom(seed)
  const width = PARCEL.width * randomBetween(random, 0.955, 1)
  const depth = PARCEL.depth * randomBetween(random, 0.94, 1)
  const shiftX = randomBetween(random, -0.004, 0.004)
  const shiftZ = randomBetween(random, -0.004, 0.004)
  const wave = randomBetween(random, 0, 6)
  const rounded = (value: number, power: number) => Math.sign(value) * Math.abs(value) ** power
  layLattice(mesh, ALONG, AROUND, (along, around) => {
    const side = along * 2 - 1
    const closing = Math.sqrt(Math.max(0, 1 - Math.abs(side) ** 26))
    const angle = around * Math.PI * 2
    const deep = rounded(Math.cos(angle), 0.32) * (depth / 2 - (1 - closing) * thickness * 0.5)
    const high = rounded(Math.sin(angle), 0.62) * (thickness / 2) * (0.25 + 0.75 * closing)
    const x = (side * width) / 2 + shiftX
    const puff = Math.sin(x * 19 + wave) * 0.0011 + Math.sin(deep * 31 + wave * 2) * 0.0009
    return [x, bottom + thickness / 2 + high + puff, deep + shiftZ + Math.sin(x * 23 + wave) * 0.0015, PLAIN + x / CLOTH_SIZE, PLAIN + (deep + high * 2) / CLOTH_SIZE, 0.34 + 0.66 * (1 - Math.min(1, Math.abs(high) / (thickness / 2))) ** 0.8]
  })
}

export function flapSpot(across: number, fromHem: number) {
  const { width, depth, height, overhang } = PARCEL
  const front = depth / 2 + 0.003
  const radius = 0.009
  const x = across - width / 2
  const quarter = (radius * Math.PI) / 2
  const top = height + 0.006 + Math.sin(across * 21 + fromHem * 9) * 0.0012
  const flutter = Math.sin(across * 26 + 0.7) * 0.0035
  if (fromHem < overhang) return { x, y: top - radius - (overhang - fromHem), z: front + 0.001 + flutter * (1 - fromHem / overhang) }
  if (fromHem < overhang + quarter) {
    const angle = ((fromHem - overhang) / quarter) * (Math.PI / 2)
    return { x, y: top - radius + Math.sin(angle) * radius, z: front - radius + Math.cos(angle) * radius }
  }
  return { x, y: top, z: front - radius - (fromHem - overhang - quarter) }
}

export const settleSoftly = <Spot extends { x: number; y: number; z: number }>(spot: Spot) => {
  spot.y += sagAt(spot.x, spot.z)
  return spot
}

export function createParcelGeometry() {
  const mesh: Mesh = { positions: [], places: [], shades: [], indices: [] }
  let bottom = 0
  const spare = PARCEL.height / LAYERS.reduce((sum, layer) => sum + layer, 0)
  LAYERS.forEach((layer, index) => {
    layFold(mesh, bottom, layer * spare * 1.05, 40 + index * 7)
    bottom += layer * spare
  })
  const length = PARCEL.depth + PARCEL.overhang - 0.002
  layLattice(mesh, 30, FLAP_ROWS, (along, down) => {
    const across = along * PARCEL.width
    const fromHem = down * length
    const { x, y, z } = flapSpot(across, fromHem)
    const edge = Math.min(1, Math.min(across, PARCEL.width - across) / 0.012)
    return [x * 1.004, y - (1 - edge) ** 2 * 0.005, z, across / CLOTH_SIZE, fromHem / CLOTH_SIZE, 1]
  })
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(mesh.positions), 3))
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(mesh.places), 2))
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(mesh.shades), 3))
  geometry.setIndex(mesh.indices)
  geometry.computeVertexNormals()
  return geometry
}
