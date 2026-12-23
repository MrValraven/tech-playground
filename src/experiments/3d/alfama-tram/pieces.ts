import { BufferAttribute, BufferGeometry, CylinderGeometry, PlaneGeometry, TorusGeometry } from 'three'
import { DOOR_SIZE, WINDOW_SIZES } from './facade'
import type { FinishName } from './finishes'
import { block, column, framedPanel, merge, projectSurfaceUvs } from './geometryKit'

const REVEAL = 0.2
const REVEAL_LAP = 0.015

function createSurround(width: number, height: number, hasSill: boolean, hasHood: boolean) {
  const band = 0.17
  const parts = [
    block(band, height + band, 0.3, REVEAL_LAP - width / 2 - band / 2, height / 2 + band / 2, -0.07),
    block(band, height + band, 0.3, width / 2 + band / 2 - REVEAL_LAP, height / 2 + band / 2, -0.07),
    block(width, band, 0.3, 0, height + band / 2 - REVEAL_LAP, -0.07),
  ]
  if (hasSill) parts.push(block(width + band * 2 + 0.16, 0.12, 0.42, 0, REVEAL_LAP - 0.06, -0.01))
  if (hasHood) {
    parts.push(block(width + band * 2 + 0.18, 0.07, 0.3, 0, height + band + 0.12, 0.03))
    parts.push(block(width + band * 2 + 0.06, 0.09, 0.24, 0, height + band + 0.045, 0))
  }
  const geometry = merge(parts)
  projectSurfaceUvs(geometry)
  return geometry
}

function createCasement(width: number, height: number, rows: number, solidHeight: number) {
  const leafWidth = width / 2 - 0.05
  const parts = [framedPanel(width, height, 0.06, 0.09, 0, 0, -REVEAL + 0.03)]
  for (const side of [-1, 1]) {
    const middle = (side * width) / 4
    parts.push(framedPanel(leafWidth, height - 0.1, 0.06, 0.06, middle, 0.05, -REVEAL + 0.04))
    for (let row = 1; row < rows; row++) {
      const barHeight = solidHeight + ((height - solidHeight) * row) / rows
      parts.push(block(leafWidth, 0.035, 0.04, middle, barHeight, -REVEAL + 0.04))
    }
    if (solidHeight > 0) {
      parts.push(block(leafWidth - 0.08, solidHeight, 0.04, middle, solidHeight / 2, -REVEAL + 0.03))
      parts.push(framedPanel(leafWidth - 0.2, solidHeight - 0.2, 0.03, 0.03, middle, 0.12, -REVEAL + 0.06))
    }
  }
  return merge(parts)
}

function createDoor() {
  const { width, height } = DOOR_SIZE
  const leafHeight = height - 0.55
  const parts = [
    framedPanel(width, height, 0.08, 0.12, 0, 0, -REVEAL + 0.04),
    block(width, 0.09, 0.12, 0, leafHeight, -REVEAL + 0.05),
    block(0.05, leafHeight, 0.05, 0, leafHeight / 2, -REVEAL + 0.09),
  ]
  for (const side of [-1, 1]) {
    const middle = (side * width) / 4
    parts.push(block(width / 2 - 0.04, leafHeight, 0.05, middle, leafHeight / 2, -REVEAL + 0.03))
    parts.push(framedPanel(0.4, 0.52, 0.05, 0.04, middle, 0.16, -REVEAL + 0.07))
    parts.push(framedPanel(0.4, 0.98, 0.05, 0.04, middle, 0.86, -REVEAL + 0.07))
    parts.push(block(0.2, 0.26, 0.05, middle, 0.42, -REVEAL + 0.07))
    parts.push(block(0.2, 0.7, 0.05, middle, 1.35, -REVEAL + 0.07))
    parts.push(block(0.03, 0.42, 0.04, middle, leafHeight + 0.28, -REVEAL + 0.05))
  }
  return merge(parts)
}

function createShutterPair(width: number, height: number) {
  const leafWidth = width / 2
  const parts: BufferGeometry[] = []
  for (const side of [-1, 1]) {
    const middle = side * (width / 2 + 0.19 + leafWidth / 2)
    parts.push(framedPanel(leafWidth, height, 0.055, 0.055, middle, 0, 0.07))
    parts.push(block(leafWidth, 0.055, 0.055, middle, height * 0.48, 0.07))
    const slatCount = Math.round(height / 0.105)
    for (let slat = 1; slat < slatCount; slat++) {
      const slatGeometry = new PlaneGeometry(leafWidth - 0.1, 0.11)
      slatGeometry.rotateX(-0.65).translate(middle, (height * slat) / slatCount, 0.07)
      parts.push(slatGeometry)
    }
  }
  return merge(parts)
}

function createPane(width: number, height: number) {
  return new PlaneGeometry(width, height).translate(0, height / 2, -REVEAL)
}

function createPantile(segments: number, hasCap: boolean) {
  const lowerRadius = 0.145
  const upperRadius = 0.115
  const length = 0.5
  const lip = 0.028
  const positions: number[] = []
  const ring = (radius: number, along: number) =>
    Array.from({ length: segments + 1 }, (_, segment) => {
      const angle = (segment / segments) * Math.PI
      return [-Math.cos(angle) * radius, Math.sin(angle) * radius, along] as const
    })
  const upper = ring(upperRadius, -length / 2)
  const lower = ring(lowerRadius, length / 2)
  const inner = ring(lowerRadius - lip, length / 2)
  for (let segment = 0; segment < segments; segment++) {
    positions.push(...upper[segment], ...lower[segment], ...lower[segment + 1])
    positions.push(...upper[segment], ...lower[segment + 1], ...upper[segment + 1])
  }
  const smooth = new BufferGeometry()
  smooth.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  const normals = new Float32Array(positions.length)
  for (let offset = 0; offset < positions.length; offset += 3) {
    const reach = Math.hypot(positions[offset], positions[offset + 1])
    normals[offset] = positions[offset] / reach
    normals[offset + 1] = positions[offset + 1] / reach
  }
  smooth.setAttribute('normal', new BufferAttribute(normals, 3))
  if (!hasCap) return merge([smooth])
  const capPositions: number[] = []
  for (let segment = 0; segment < segments; segment++) {
    capPositions.push(...lower[segment], ...inner[segment], ...inner[segment + 1])
    capPositions.push(...lower[segment], ...inner[segment + 1], ...lower[segment + 1])
  }
  const cap = new BufferGeometry()
  cap.setAttribute('position', new BufferAttribute(new Float32Array(capPositions), 3))
  cap.computeVertexNormals()
  const pantile = merge([smooth, cap])
  projectSurfaceUvs(pantile)
  return pantile
}

function createCobble() {
  const shoulder = 0.49
  const crown = 0.3
  const rings = [
    { reach: shoulder, height: -0.2 },
    { reach: crown, height: 0.32 },
  ]
  const corners: [number, number][] = [
    [-1, -1],
    [0, -1.06],
    [1, -1],
    [1.06, 0],
    [1, 1],
    [0, 1.06],
    [-1, 1],
    [-1.06, 0],
  ]
  const positions: number[] = []
  const pointAt = (ring: number, corner: number) => {
    const [cornerX, cornerZ] = corners[corner % corners.length]
    const { reach, height } = rings[ring]
    return [cornerX * reach, height, cornerZ * reach] as const
  }
  for (let ring = 0; ring < rings.length - 1; ring++) {
    for (let corner = 0; corner < corners.length; corner++) {
      positions.push(...pointAt(ring, corner), ...pointAt(ring + 1, corner), ...pointAt(ring + 1, corner + 1))
      positions.push(...pointAt(ring, corner), ...pointAt(ring + 1, corner + 1), ...pointAt(ring, corner + 1))
    }
  }
  for (let corner = 0; corner < corners.length; corner++) {
    positions.push(0, 0.36, 0, ...pointAt(1, corner + 1), ...pointAt(1, corner))
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.computeVertexNormals()
  const { position, normal } = geometry.attributes
  for (let vertex = 0; vertex < position.count; vertex++) {
    const height = position.getY(vertex)
    if (height < -1) continue
    const x = position.getX(vertex) * (height > 0.3 ? 0.55 : 1.1)
    const z = position.getZ(vertex) * (height > 0.3 ? 0.55 : 1.1)
    const length = Math.hypot(x, 0.8, z)
    normal.setXYZ(vertex, x / length, 0.8 / length, z / length)
  }
  return geometry
}

function createLeaf() {
  const geometry = new BufferGeometry()
  const positions = [0, 0, -0.5, 0, 0, 0.5, 0.27, 0.09, 0, 0, 0, -0.5, -0.27, 0.09, 0, 0, 0, 0.5]
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  const normals = [0, 1, 0, 0, 1, 0, -0.4, 0.92, 0, 0, 1, 0, 0.4, 0.92, 0, 0, 1, 0]
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3))
  return geometry
}

function createLanternIron() {
  return merge([
    block(0.05, 0.05, 0.5, 0, 0.42, 0.25),
    block(0.05, 0.5, 0.05, 0, 0.3, 0.02),
    new TorusGeometry(0.17, 0.018, 5, 10, Math.PI / 2).rotateY(Math.PI / 2).translate(0, 0.22, 0.2),
    block(0.025, 0.12, 0.025, 0, 0.35, 0.48),
    column(0.05, 0.25, 0.16, 0, 0.22, 0.48, 4),
    column(0.21, 0.21, 0.03, 0, 0.13, 0.48, 4),
    column(0.11, 0.11, 0.04, 0, -0.32, 0.48, 4),
    ...[0, 1, 2, 3].map(corner => {
      const angle = (corner * Math.PI) / 2
      return new CylinderGeometry(0.014, 0.014, 0.45, 4)
        .rotateZ(-Math.cos(angle) * 0.21)
        .rotateX(Math.sin(angle) * 0.21)
        .translate(Math.cos(angle) * 0.15, -0.1, 0.48 + Math.sin(angle) * 0.15)
    }),
  ])
}

function createMerlon() {
  const merlon = merge([block(0.7, 0.8, 0.36, 0, 0.4, 0), new CylinderGeometry(0.2, 0.53, 0.1, 4).rotateY(Math.PI / 4).scale(1, 1, 0.56).translate(0, 0.85, 0)])
  merlon.setAttribute('color', new BufferAttribute(new Float32Array(merlon.attributes.position.count * 3).fill(1), 3))
  projectSurfaceUvs(merlon)
  return merlon
}

interface PieceDefinition {
  geometry: BufferGeometry
  finish: FinishName
  hasShadow: boolean
}

const definePiece = (geometry: BufferGeometry, finish: FinishName, hasShadow = true): PieceDefinition => ({
  geometry,
  finish,
  hasShadow,
})

const { sash, french, attic } = WINDOW_SIZES
const paneGeometries = {
  sash: createPane(sash.width, sash.height),
  french: createPane(french.width, french.height),
  attic: createPane(attic.width, attic.height),
}

export const pieceDefinitions = {
  sashSurround: definePiece(createSurround(sash.width, sash.height, true, true), 'stonePiece'),
  frenchSurround: definePiece(createSurround(french.width, french.height, false, true), 'stonePiece'),
  atticSurround: definePiece(createSurround(attic.width, attic.height, true, false), 'stonePiece'),
  doorSurround: definePiece(createSurround(DOOR_SIZE.width, DOOR_SIZE.height, false, true), 'stonePiece'),
  sashCasement: definePiece(createCasement(sash.width, sash.height, 3, 0), 'woodPiece'),
  frenchCasement: definePiece(createCasement(french.width, french.height, 3, 0.62), 'woodPiece'),
  atticCasement: definePiece(createCasement(attic.width, attic.height, 2, 0), 'woodPiece'),
  door: definePiece(createDoor(), 'woodPiece'),
  sashShutters: definePiece(createShutterPair(sash.width, sash.height), 'woodPiece'),
  frenchShutters: definePiece(createShutterPair(french.width, french.height), 'woodPiece'),
  sashGlassEarly: definePiece(paneGeometries.sash, 'glassEarly', false),
  sashGlassEvening: definePiece(paneGeometries.sash, 'glassEvening', false),
  sashGlassLate: definePiece(paneGeometries.sash, 'glassLate', false),
  sashGlassDark: definePiece(paneGeometries.sash, 'glassDark', false),
  frenchGlassEarly: definePiece(paneGeometries.french, 'glassEarly', false),
  frenchGlassEvening: definePiece(paneGeometries.french, 'glassEvening', false),
  frenchGlassLate: definePiece(paneGeometries.french, 'glassLate', false),
  frenchGlassDark: definePiece(paneGeometries.french, 'glassDark', false),
  atticGlassEarly: definePiece(paneGeometries.attic, 'glassEarly', false),
  atticGlassEvening: definePiece(paneGeometries.attic, 'glassEvening', false),
  atticGlassLate: definePiece(paneGeometries.attic, 'glassLate', false),
  atticGlassDark: definePiece(paneGeometries.attic, 'glassDark', false),
  pantile: definePiece(createPantile(6, true), 'roofTile'),
  pantileFar: definePiece(createPantile(4, false), 'roofTile', false),
  merlon: definePiece(createMerlon(), 'ashlar'),
  cobble: definePiece(createCobble(), 'cobble', false),
  kerbStone: definePiece(block(0.96, 0.3, 0.2), 'stonePiece', false),
  baluster: definePiece(
    merge([
      new CylinderGeometry(0.016, 0.016, 1, 5).translate(0, 0.5, 0),
      new CylinderGeometry(0.034, 0.034, 0.06, 6).translate(0, 0.42, 0),
    ]),
    'ironPiece'
  ),
  ironRing: definePiece(new TorusGeometry(0.052, 0.012, 4, 9), 'ironPiece'),
  flowerPot: definePiece(
    merge([
      new CylinderGeometry(0.13, 0.09, 0.2, 12).translate(0, 0.1, 0),
      new CylinderGeometry(0.15, 0.15, 0.05, 12).translate(0, 0.21, 0),
    ]),
    'terracotta'
  ),
  leaf: definePiece(createLeaf(), 'leaf'),
  lanternIron: definePiece(createLanternIron(), 'ironPiece'),
  lanternGlass: definePiece(
    new CylinderGeometry(0.185, 0.09, 0.42, 4).translate(0, -0.1, 0.48),
    'lampGlass',
    false
  ),
} satisfies Record<string, PieceDefinition>

export type PieceName = keyof typeof pieceDefinitions
