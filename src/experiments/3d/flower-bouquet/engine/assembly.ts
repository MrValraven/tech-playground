import {
  BufferAttribute,
  BufferGeometry,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Vector3,
} from 'three'
import type { Matrix4 } from 'three'
import type { FlowerModel, SolidFinish, SolidPart } from './flowerModel'
import type { PetalDetail } from './petalSpec'
import { createPetalTable } from './petalTable'
import type { AttachedPetal } from './petalTable'

export interface PlacedFlower {
  name: string
  model: FlowerModel
  matrix: Matrix4
  opensAfter: number
  budOpenness: number
  fullness: number
  seed: number
  isLoose: boolean
}

export interface VertexBatch {
  geometry: BufferGeometry
  points: BufferGeometry
  bakeStart: number
  bakeStride: number
}

export interface Assembly {
  petals: VertexBatch[]
  solids: VertexBatch
  dew: BufferGeometry
  petalTable: ReturnType<typeof createPetalTable>
  bakedVertexCount: number
  triangleCount: number
}

const GRID_BY_DETAIL: Record<PetalDetail, { across: number; along: number }> = {
  broad: { across: 18, along: 20 },
  fine: { across: 14, along: 16 },
  medium: { across: 10, along: 12 },
  small: { across: 4, along: 6 },
}

const FINISH_NUMBER: Record<SolidFinish, number> = { plain: 0, stem: 1, paper: 2, satin: 3, card: 4 }

function petalGrid(across: number, along: number) {
  const positions: number[] = []
  const indices: number[] = []
  for (let row = 0; row <= along; row++) {
    for (let column = 0; column <= across; column++) {
      const share = (column / across) * 2 - 1
      const spread = Math.sign(share) * Math.pow(Math.abs(share), 0.88)
      positions.push(spread, 1 - Math.pow(1 - row / along, 1.55), 0)
    }
  }
  for (let row = 0; row < along; row++) {
    for (let column = 0; column < across; column++) {
      const corner = row * (across + 1) + column
      const above = corner + across + 1
      indices.push(corner, corner + 1, above, corner + 1, above + 1, above)
    }
  }
  return { positions, indices }
}

function buildPetalBatch(detail: PetalDetail, petalIndices: number[], bakeStart: number): VertexBatch {
  const { across, along } = GRID_BY_DETAIL[detail]
  const { positions, indices } = petalGrid(across, along)
  const position = new BufferAttribute(new Float32Array(positions), 3)
  const petalIndex = new InstancedBufferAttribute(new Float32Array(petalIndices), 1)
  const order = new InstancedBufferAttribute(Float32Array.from(petalIndices, (_, index) => index), 1)
  const assemble = () => {
    const geometry = new InstancedBufferGeometry()
    geometry.setAttribute('position', position)
    geometry.setAttribute('petalIndex', petalIndex)
    geometry.setAttribute('petalOrder', order)
    geometry.instanceCount = petalIndices.length
    return geometry
  }
  const geometry = assemble()
  geometry.setIndex(indices)
  return { geometry, points: assemble(), bakeStart, bakeStride: positions.length / 3 }
}

interface AttachedSolid {
  part: SolidPart
  bloomIndex: number
}

function buildSolidBatch(solids: AttachedSolid[], bakeStart: number): VertexBatch {
  const vertexCount = solids.reduce((sum, { part }) => sum + part.geometry.attributes.position.count, 0)
  const positions = new Float32Array(vertexCount * 3)
  const budPositions = new Float32Array(vertexCount * 3)
  const normals = new Float32Array(vertexCount * 3)
  const colours = new Float32Array(vertexCount * 3)
  const uvs = new Float32Array(vertexCount * 2)
  const surfaces = new Float32Array(vertexCount * 4)
  const blooms = new Float32Array(vertexCount)
  const indices: number[] = []
  const position = new Vector3()
  const normal = new Vector3()
  let start = 0
  for (const { part, bloomIndex } of solids) {
    const { geometry } = part
    if (!geometry.attributes.normal) geometry.computeVertexNormals()
    const { position: positionSource, normal: normalSource, uv: uvSource } = geometry.attributes
    for (let vertex = 0; vertex < positionSource.count; vertex++) {
      const target = start + vertex
      position.fromBufferAttribute(positionSource, vertex)
      normal.fromBufferAttribute(normalSource, vertex)
      const u = uvSource ? uvSource.getX(vertex) : 0
      const v = uvSource ? uvSource.getY(vertex) : 0
      const colour = typeof part.colour === 'function' ? part.colour(position, normal, u, v) : part.colour
      const budPosition = part.budPosition ? part.budPosition(position.clone(), u, v) : position
      positions.set([position.x, position.y, position.z], target * 3)
      budPositions.set([budPosition.x, budPosition.y, budPosition.z], target * 3)
      normals.set([normal.x, normal.y, normal.z], target * 3)
      colours.set(colour, target * 3)
      uvs.set([u, v], target * 2)
      surfaces.set([part.translucency, part.gloss, part.sheen, FINISH_NUMBER[part.finish]], target * 4)
      blooms[target] = bloomIndex
    }
    if (geometry.index) {
      for (let entry = 0; entry < geometry.index.count; entry++) indices.push(start + geometry.index.getX(entry))
    } else {
      for (let vertex = 0; vertex < positionSource.count; vertex++) indices.push(start + vertex)
    }
    start += positionSource.count
  }
  const attributes: Record<string, BufferAttribute> = {
    position: new BufferAttribute(positions, 3),
    budPosition: new BufferAttribute(budPositions, 3),
    normal: new BufferAttribute(normals, 3),
    paint: new BufferAttribute(colours, 3),
    uv: new BufferAttribute(uvs, 2),
    surface: new BufferAttribute(surfaces, 4),
    bloomIndex: new BufferAttribute(blooms, 1),
  }
  const assemble = () => {
    const geometry = new BufferGeometry()
    Object.entries(attributes).forEach(([name, attribute]) => geometry.setAttribute(name, attribute))
    return geometry
  }
  const geometry = assemble()
  geometry.setIndex(indices)
  return { geometry, points: assemble(), bakeStart, bakeStride: vertexCount }
}

interface AttachedDew {
  petalIndex: number
  across: number
  along: number
  size: number
}

function buildDew(drops: AttachedDew[]) {
  const rings = 5
  const sides = 10
  const positions: number[] = [0, 0, 1]
  const indices: number[] = []
  for (let ring = 1; ring <= rings; ring++) {
    const polar = (ring / rings) * Math.PI * 0.58
    for (let side = 0; side < sides; side++) {
      const around = (side / sides) * Math.PI * 2
      positions.push(Math.sin(polar) * Math.cos(around), Math.sin(polar) * Math.sin(around), Math.cos(polar))
    }
  }
  for (let side = 0; side < sides; side++) indices.push(0, 1 + side, 1 + ((side + 1) % sides))
  for (let ring = 0; ring < rings - 1; ring++) {
    for (let side = 0; side < sides; side++) {
      const inner = 1 + ring * sides + side
      const innerNext = 1 + ring * sides + ((side + 1) % sides)
      indices.push(inner, inner + sides, innerNext, innerNext, inner + sides, innerNext + sides)
    }
  }
  const geometry = new InstancedBufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setAttribute(
    'drop',
    new InstancedBufferAttribute(
      new Float32Array(drops.flatMap((drop) => [drop.petalIndex, drop.across, drop.along, drop.size])),
      4,
    ),
  )
  geometry.setIndex(indices)
  geometry.instanceCount = drops.length
  return geometry
}

export function assembleFlowers(flowers: PlacedFlower[]): Assembly {
  const petals: AttachedPetal[] = []
  const solids: AttachedSolid[] = []
  const drops: AttachedDew[] = []
  const indicesByDetail: Record<PetalDetail, number[]> = { broad: [], fine: [], medium: [], small: [] }
  flowers.forEach(({ model }, bloomIndex) => {
    const firstPetal = petals.length
    model.petals.forEach((petal) => {
      indicesByDetail[petal.detail].push(petals.length)
      petals.push({ petal, bloomIndex })
    })
    model.solids.forEach((part) => solids.push({ part, bloomIndex }))
    model.dew.forEach((drop) => drops.push({ ...drop, petalIndex: firstPetal + drop.petal }))
  })
  const batches: VertexBatch[] = []
  let bakedVertexCount = 0
  let triangleCount = 0
  for (const detail of ['broad', 'fine', 'medium', 'small'] as const) {
    const petalIndices = indicesByDetail[detail]
    if (petalIndices.length === 0) continue
    const batch = buildPetalBatch(detail, petalIndices, bakedVertexCount)
    batches.push(batch)
    bakedVertexCount += batch.bakeStride * petalIndices.length
    triangleCount += ((batch.geometry.index?.count ?? 0) / 3) * petalIndices.length
  }
  const solidBatch = buildSolidBatch(solids, bakedVertexCount)
  bakedVertexCount += solidBatch.bakeStride
  triangleCount += (solidBatch.geometry.index?.count ?? 0) / 3
  return {
    petals: batches,
    solids: solidBatch,
    dew: buildDew(drops),
    petalTable: createPetalTable(petals),
    bakedVertexCount,
    triangleCount,
  }
}
