import { BufferAttribute, BufferGeometry, Vector2 } from 'three'
import { rgb } from '../engine/colour'
import type { FlowerModel } from '../engine/flowerModel'

export const CARD_SIZE = { width: 0.66, height: 0.46 }

export const CARD_THICKNESS = 0.012
const CORNER_RADIUS = 0.02
const BEVEL = 0.0028
const CORNER_STEPS = 6
const COTTON = rgb('#f7f1e6')

function cardOutline(inset: number) {
  const outline: Vector2[] = []
  const radius = CORNER_RADIUS - inset
  const reachX = CARD_SIZE.width / 2 - CORNER_RADIUS
  const reachY = CARD_SIZE.height / 2 - CORNER_RADIUS
  const corners = [
    [reachX, reachY],
    [-reachX, reachY],
    [-reachX, -reachY],
    [reachX, -reachY],
  ]
  corners.forEach(([centreX, centreY], corner) => {
    for (let step = 0; step <= CORNER_STEPS; step++) {
      const angle = ((corner + step / CORNER_STEPS) * Math.PI) / 2
      outline.push(new Vector2(centreX + Math.cos(angle) * radius, centreY + Math.sin(angle) * radius))
    }
  })
  return outline
}

function faceGeometry(depth: number) {
  const outline = cardOutline(BEVEL)
  const positions = [0, 0, depth]
  const normals = [0, 0, 1]
  const uvs = [0.5, 0.5]
  const indices: number[] = []
  outline.forEach((corner, index) => {
    positions.push(corner.x, corner.y, depth)
    normals.push(0, 0, 1)
    uvs.push(corner.x / CARD_SIZE.width + 0.5, corner.y / CARD_SIZE.height + 0.5)
    const following = 1 + ((index + 1) % outline.length)
    indices.push(0, 1 + index, following)
  })
  return assembleGeometry(positions, normals, uvs, indices)
}

function assembleGeometry(positions: number[], normals: number[] | null, uvs: number[], indices: number[]) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
  if (normals) geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3))
  geometry.setIndex(indices)
  if (!normals) geometry.computeVertexNormals()
  return geometry
}

function edgeGeometry() {
  const half = CARD_THICKNESS / 2
  const outlines = [
    { inset: BEVEL, depth: half },
    { inset: BEVEL * 0.3, depth: half - BEVEL * 0.3 },
    { inset: 0, depth: half - BEVEL },
    { inset: 0, depth: BEVEL - half },
    { inset: BEVEL * 0.3, depth: BEVEL * 0.3 - half },
    { inset: BEVEL, depth: -half },
  ].map(({ inset, depth }) => ({ corners: cardOutline(inset), depth }))
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const around = outlines[0].corners.length
  outlines.forEach(({ corners, depth }, ring) => {
    corners.forEach((corner, index) => {
      positions.push(corner.x, corner.y, depth)
      uvs.push(index / around, ring / (outlines.length - 1))
      if (ring === outlines.length - 1) return
      const start = ring * around + index
      const following = ring * around + ((index + 1) % around)
      indices.push(start, start + around, following, following, start + around, following + around)
    })
  })
  return assembleGeometry(positions, null, uvs, indices)
}

export function buildCard(): FlowerModel {
  const cotton = { colour: COTTON, translucency: 0.08, gloss: 0.04, sheen: 0.12 }
  return {
    petals: [],
    solids: [
      { ...cotton, geometry: faceGeometry(CARD_THICKNESS / 2), finish: 'card' },
      { ...cotton, geometry: faceGeometry(-CARD_THICKNESS / 2), finish: 'card' },
      { ...cotton, geometry: edgeGeometry(), finish: 'paper' },
    ],
    dew: [],
    touchRadius: 0.39,
    touchHeight: 0,
  }
}
