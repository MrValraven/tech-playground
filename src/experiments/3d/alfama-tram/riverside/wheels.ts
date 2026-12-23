import { CircleGeometry, TorusGeometry, Vector3 } from 'three'
import { block, column, latheProfile, placeAt } from '../geometryKit'
import { createPaintCollector } from './paintKit'
import { strut } from './shapeKit'

export function createRoadWheel() {
  const paint = createPaintCollector()
  const tyre = latheProfile([[0.62, -0.42], [0.9, -0.5], [1, -0.36], [1, 0.36], [0.9, 0.5], [0.62, 0.42]], 18).rotateX(Math.PI / 2)
  paint.add(tyre, { color: '#1c1c1d', roughness: 0.92 })
  for (const face of [-1, 1]) {
    const rim = latheProfile([[0.68, 0.36], [0.62, 0.43], [0.52, 0.27], [0, 0.38]], 14).rotateX((face * Math.PI) / 2)
    paint.add(rim, { color: '#c9ccca', roughness: 0.3, metalness: 0.7 })
    for (let hole = 0; hole < 7; hole++) {
      const angle = (hole / 7) * Math.PI * 2
      const slot = new CircleGeometry(0.065, 5).rotateY(face === 1 ? 0 : Math.PI).translate(Math.cos(angle) * 0.4, Math.sin(angle) * 0.4, face * 0.325)
      paint.add(slot, { color: '#1b1c1d', roughness: 0.9 })
    }
  }
  return paint.build()
}

export function createSpokedWheel() {
  const paint = createPaintCollector()
  paint.add(new TorusGeometry(0.95, 0.055, 6, 26), { color: '#1c1c1d', roughness: 0.9 })
  paint.add(new TorusGeometry(0.88, 0.03, 4, 26), { color: '#c9ccca', roughness: 0.3, metalness: 0.7 })
  paint.add(column(0.07, 0.07, 0.24, 0, 0, 0, 8).rotateX(Math.PI / 2), { color: '#c9ccca', metalness: 0.7, roughness: 0.3 })
  for (let spoke = 0; spoke < 12; spoke++) {
    const angle = (spoke / 12) * Math.PI * 2
    paint.add(strut(new Vector3(), new Vector3(Math.cos(angle) * 0.88, Math.sin(angle) * 0.88, 0), 0.011, 3), { color: '#dfe2e0', metalness: 0.6 })
  }
  return paint.build()
}

export function createPedalCrank() {
  const paint = createPaintCollector()
  paint.add(new TorusGeometry(0.095, 0.012, 5, 16), { color: '#d9a441', metalness: 0.8, roughness: 0.3 })
  for (const side of [-1, 1]) {
    paint.add(strut(new Vector3(0, 0, side * 0.05), new Vector3(side * 0.16, 0, side * 0.07), 0.013, 5), { color: '#9da2a3', metalness: 0.7 })
    paint.add(block(0.09, 0.02, 0.09), { frame: placeAt(side * 0.16, 0, side * 0.12), color: '#232425' })
  }
  return paint.build()
}

export function createLimb(color: string) {
  const paint = createPaintCollector()
  paint.add(column(0.052, 0.07, 1, 0, 0.5, 0, 7), { color, roughness: 0.9 })
  return paint.build()
}
