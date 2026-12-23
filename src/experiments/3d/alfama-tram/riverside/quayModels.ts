import { SphereGeometry, TorusGeometry, Vector3 } from 'three'
import { block, column, latheProfile, placeAt } from '../geometryKit'
import { createPaintCollector } from './paintKit'
import { ball, pipe, strut } from './shapeKit'

export const LAMP_HEIGHT = 4.05
export const LAMP_TOP = 4.55
export const BOLLARD_HEIGHT = 0.6
export const ROPE_SAG = 0.3

const IRON = { color: '#1f2a28', roughness: 0.45, metalness: 0.5 }

export function createLampPost() {
  const paint = createPaintCollector()
  const post = latheProfile(
    [[0.24, 0], [0.24, 0.12], [0.19, 0.17], [0.17, 0.52], [0.2, 0.58], [0.13, 0.66], [0.085, 0.8], [0.065, 2.2], [0.09, 2.26], [0.06, 2.34], [0.05, 3.42], [0.1, 3.5], [0.1, 3.56], [0.03, 3.62]],
    12
  )
  paint.add(post, IRON)
  for (let flute = 0; flute < 8; flute++) {
    const angle = (flute / 8) * Math.PI * 2
    paint.add(strut(new Vector3(Math.cos(angle) * 0.17, 0.2, Math.sin(angle) * 0.17), new Vector3(Math.cos(angle) * 0.16, 0.5, Math.sin(angle) * 0.16), 0.016, 4), IRON)
  }
  paint.add(strut(new Vector3(-0.34, 3.2, 0), new Vector3(0.34, 3.2, 0), 0.022, 6), IRON)
  for (const side of [-1, 1]) {
    paint.add(ball(0.04, side * 0.36, 3.2, 0, 7, 5), IRON)
    paint.add(pipe([new Vector3(side * 0.05, 2.8, 0), new Vector3(side * 0.24, 2.95, 0), new Vector3(side * 0.22, 3.18, 0)], 0.014, 7, 4), IRON)
  }
  paint.add(column(0.2, 0.13, 0.5, 0, LAMP_HEIGHT - 0.12, 0, 6), { color: '#ffd9a0', roughness: 0.2, glow: 3.4 })
  for (let corner = 0; corner < 6; corner++) {
    const angle = (corner / 6) * Math.PI * 2
    paint.add(strut(new Vector3(Math.sin(angle) * 0.135, 3.66, Math.cos(angle) * 0.135), new Vector3(Math.sin(angle) * 0.205, 4.19, Math.cos(angle) * 0.205), 0.014, 4), IRON)
  }
  paint.add(latheProfile([[0.25, 0], [0.25, 0.04], [0.15, 0.17], [0.07, 0.24], [0.05, 0.32], [0, 0.4]], 6), { frame: placeAt(0, 4.17, 0), ...IRON })
  paint.add(column(0.15, 0.13, 0.05, 0, 3.66, 0, 6), IRON)
  return paint.build()
}

export function createBollard() {
  const paint = createPaintCollector()
  paint.add(latheProfile([[0.25, 0], [0.25, 0.05], [0.16, 0.1], [0.13, 0.36], [0.15, 0.42], [0.215, 0.47], [0.215, 0.53], [0.14, 0.59], [0, 0.6]], 14), { color: '#262c2e', roughness: 0.5, metalness: 0.45 })
  for (let coil = 0; coil < 3; coil++) {
    paint.add(new TorusGeometry(0.155, 0.028, 4, 12).rotateX(Math.PI / 2).translate(0, 0.17 + coil * 0.052, 0), { color: '#cdb98a', roughness: 0.95 })
  }
  return paint.build()
}

export function createFishCrate() {
  const paint = createPaintCollector()
  const shellPaint = { color: '#ffffff', isLivery: true, roughness: 0.55 }
  for (const side of [-1, 1]) {
    for (const height of [0.06, 0.17]) {
      paint.add(block(0.7, 0.085, 0.025, 0, height, side * 0.21), shellPaint)
      paint.add(block(0.025, 0.085, 0.44, side * 0.35, height, 0), shellPaint)
    }
    for (const x of [-0.34, 0.34]) paint.add(block(0.04, 0.24, 0.04, x, 0.12, side * 0.205), shellPaint)
  }
  paint.add(block(0.68, 0.025, 0.4, 0, 0.025, 0), shellPaint)
  paint.add(block(0.64, 0.05, 0.38, 0, 0.13, 0), { color: '#dbe7ea', roughness: 0.3 })
  for (let fish = 0; fish < 9; fish++) {
    const x = -0.24 + (fish % 5) * 0.12
    const z = fish < 5 ? -0.08 : 0.09
    paint.add(new SphereGeometry(0.1, 5, 4).scale(0.34, 0.3, 1).translate(x + (fish < 5 ? 0 : 0.05), 0.165, z), { color: fish % 2 ? '#8fa6b0' : '#b9c7cb', roughness: 0.2, metalness: 0.5 })
  }
  return paint.build()
}

export function createLobsterPot() {
  const paint = createPaintCollector()
  const wood = { color: '#a57c4c', roughness: 0.8 }
  const netting = { color: '#3f7f70', roughness: 0.95 }
  const radius = 0.24
  for (const x of [-0.36, 0, 0.36]) {
    paint.add(new TorusGeometry(radius, 0.018, 4, 10, Math.PI).rotateY(Math.PI / 2), { frame: placeAt(x, 0.05, 0), ...wood })
    paint.add(block(0.035, 0.035, radius * 2 + 0.05, x, 0.035, 0), wood)
  }
  for (let slat = 0; slat <= 6; slat++) {
    const angle = (slat / 6) * Math.PI
    paint.add(block(0.76, 0.014, 0.032), { frame: placeAt(0, 0.05 + Math.sin(angle) * radius, Math.cos(angle) * radius), ...wood })
  }
  for (let hoop = 0; hoop < 7; hoop++) {
    paint.add(new TorusGeometry(radius - 0.012, 0.006, 3, 9, Math.PI).rotateY(Math.PI / 2), { frame: placeAt(-0.3 + hoop * 0.1, 0.05, 0), ...netting })
  }
  paint.add(column(0.09, 0.05, 0.12, 0, 0, 0, 8).rotateZ(Math.PI / 2), { frame: placeAt(0.36, 0.17, 0), ...netting })
  return paint.build()
}

export function createNetHeap() {
  const paint = createPaintCollector()
  const heap = new SphereGeometry(1, 20, 9, 0, Math.PI * 2, 0, Math.PI * 0.5)
  const { position } = heap.attributes
  for (let vertex = 0; vertex < position.count; vertex++) {
    const angle = Math.atan2(position.getZ(vertex), position.getX(vertex))
    const lump = 1 + Math.sin(angle * 3 + 0.4) * 0.13 + Math.sin(angle * 7) * 0.05
    const fold = 1 + Math.sin(angle * 11 + position.getY(vertex) * 6) * 0.06
    position.setXYZ(vertex, position.getX(vertex) * lump * 0.75, position.getY(vertex) * 0.42 * fold, position.getZ(vertex) * lump * 0.5)
  }
  heap.computeVertexNormals()
  paint.add(heap, { color: '#ffffff', isLivery: true, roughness: 0.98 })
  for (let strand = 0; strand < 4; strand++) {
    const lift = 0.12 + strand * 0.075
    const reach = Math.sqrt(1 - (lift / 0.46) ** 2) * 1.02
    paint.add(new TorusGeometry(1, 0.018, 3, 18).rotateX(Math.PI / 2).scale(0.75 * reach, 1, 0.5 * reach).translate(strand * 0.02, lift, 0), { color: '#d9cfae', roughness: 0.95 })
  }
  for (let float = 0; float < 11; float++) {
    const angle = float * 0.62
    const lift = 0.1 + (float % 3) * 0.1
    const reach = Math.sqrt(1 - (lift / 0.5) ** 2)
    paint.add(ball(0.065, Math.cos(angle) * 0.8 * reach, lift + 0.03, Math.sin(angle) * 0.54 * reach, 6, 4), { color: float % 3 === 0 ? '#f6efe0' : '#ff7a1f', roughness: 0.45 })
  }
  return paint.build()
}

export function createRopeCoil() {
  const paint = createPaintCollector()
  for (let turn = 0; turn < 4; turn++) {
    paint.add(new TorusGeometry(0.27 - (turn % 2) * 0.03, 0.036, 4, 14).rotateX(Math.PI / 2).translate(0, 0.036 + turn * 0.055, 0), { color: '#cbb585', roughness: 0.95 })
  }
  paint.add(pipe([new Vector3(0.26, 0.04, 0), new Vector3(0.42, 0.03, 0.14), new Vector3(0.62, 0.03, 0.08), new Vector3(0.74, 0.03, 0.22)], 0.032, 8), { color: '#cbb585', roughness: 0.95 })
  return paint.build()
}

export function createLifebuoyPost() {
  const paint = createPaintCollector()
  paint.add(column(0.045, 0.05, 1.5, 0, 0.75, 0, 8), { color: '#f4f0e6', roughness: 0.45 })
  paint.add(column(0.1, 0.13, 0.08, 0, 0.04, 0, 10), IRON)
  paint.add(block(0.72, 0.8, 0.035, 0, 1.22, 0.03), { color: '#c8322a', roughness: 0.45 })
  paint.add(block(0.8, 0.05, 0.16, 0, 1.65, 0.05), { color: '#f4f0e6', roughness: 0.45 })
  paint.add(new TorusGeometry(0.245, 0.06, 8, 22).translate(0, 1.2, 0.1), { color: '#ff6a1c', roughness: 0.5 })
  for (let band = 0; band < 4; band++) {
    const angle = Math.PI / 4 + (band * Math.PI) / 2
    paint.add(ball(0.075, Math.cos(angle) * 0.245, 1.2 + Math.sin(angle) * 0.245, 0.1, 7, 5), { color: '#f8f5ec', roughness: 0.5 })
  }
  return paint.build()
}

export function createFloatBuoy() {
  const paint = createPaintCollector()
  paint.add(new SphereGeometry(0.24, 12, 9), { color: '#ffffff', isLivery: true, roughness: 0.4 })
  paint.add(column(0.215, 0.24, 0.07, 0, 0.07, 0, 14), { color: '#f8f5ec', roughness: 0.45 })
  paint.add(column(0.035, 0.05, 0.14, 0, 0.28, 0, 8), IRON)
  paint.add(new TorusGeometry(0.055, 0.014, 5, 10).translate(0, 0.38, 0), IRON)
  return paint.build()
}

export function createRope() {
  const paint = createPaintCollector()
  const points = Array.from({ length: 9 }, (_, index) => {
    const share = index / 8
    return new Vector3(share, -4 * share * (1 - share) * ROPE_SAG, 0)
  })
  paint.add(pipe(points, 0.021, 12, 5), { color: '#d6c69c', roughness: 0.95 })
  return paint.build()
}

export function createPerchedGull() {
  const paint = createPaintCollector()
  const white = { color: '#f7f6f1', roughness: 0.8 }
  const grey = { color: '#97a2ab', roughness: 0.8 }
  paint.add(new SphereGeometry(0.14, 12, 9).scale(1.55, 0.95, 0.85).translate(0, 0.27, 0), white)
  paint.add(new SphereGeometry(0.085, 10, 8).scale(1.1, 1, 0.92).translate(0.2, 0.44, 0), white)
  paint.add(strut(new Vector3(0.12, 0.31, 0), new Vector3(0.19, 0.43, 0), 0.08, 8, 0.062), white)
  paint.add(strut(new Vector3(0.27, 0.435, 0), new Vector3(0.385, 0.415, 0), 0.022, 5, 0.008), { color: '#f0a81e', roughness: 0.5 })
  for (const side of [-1, 1]) {
    paint.add(new SphereGeometry(0.13, 10, 7).scale(1.75, 0.62, 0.22).translate(-0.07, 0.31, side * 0.105), grey)
    paint.add(new SphereGeometry(0.06, 7, 5).scale(2.3, 0.4, 0.3).translate(-0.31, 0.3, side * 0.06), { color: '#1c1e21', roughness: 0.8 })
    paint.add(ball(0.013, 0.245, 0.462, side * 0.066, 5, 4), { color: '#16181a', roughness: 0.2 })
    paint.add(column(0.009, 0.009, 0.16, 0.01, 0.08, side * 0.045, 4), { color: '#e78a2a' })
    paint.add(block(0.08, 0.01, 0.05, 0.03, 0.005, side * 0.045), { color: '#e78a2a' })
  }
  return paint.build()
}
