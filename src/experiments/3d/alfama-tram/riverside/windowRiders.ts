import { Shape, ShapeGeometry, SphereGeometry } from 'three'
import type { BufferGeometry } from 'three'
import { placeAt } from '../geometryKit'
import type { PaintCollector } from './paintKit'

const LOOKS = [
  { coat: '#7d4038', hair: '#2a1d18', skin: '#a97c5e', height: 1.02, isLongHaired: true },
  { coat: '#40566e', hair: '#5b4030', skin: '#8a5f45', height: 1.1, isLongHaired: false },
  { coat: '#6d6a4a', hair: '#8f8a82', skin: '#b58c70', height: 0.96, isLongHaired: false },
  { coat: '#5c4469', hair: '#1f1714', skin: '#6b4632', height: 1, isLongHaired: true },
]

function createShoulders() {
  const outline = new Shape()
  outline.moveTo(-0.23, 0)
  outline.lineTo(0.23, 0)
  outline.bezierCurveTo(0.24, 0.15, 0.22, 0.25, 0.13, 0.29)
  outline.bezierCurveTo(0.07, 0.31, 0.055, 0.34, 0.05, 0.4)
  outline.lineTo(-0.05, 0.4)
  outline.bezierCurveTo(-0.055, 0.34, -0.07, 0.31, -0.13, 0.29)
  outline.bezierCurveTo(-0.22, 0.25, -0.24, 0.15, -0.23, 0)
  return new ShapeGeometry(outline, 6)
}

interface WindowRider {
  x: number
  y: number
  z: number
  seat: number
  scale?: number
}

export function addWindowRider(paint: PaintCollector, { x, y, z, seat, scale = 1 }: WindowRider) {
  const { coat, hair, skin, height, isLongHaired } = LOOKS[seat % LOOKS.length]
  const frame = placeAt(x, y, z, z > 0 ? 0 : Math.PI)
  const nose = Math.sign(z) * 0.018
  const size = height * scale
  const place = (geometry: BufferGeometry) => geometry.scale(size, size, 1)
  paint.add(place(createShoulders()), { frame, color: coat, roughness: 0.8 })
  if (isLongHaired) paint.add(place(new SphereGeometry(0.125, 14, 10).scale(1, 1.45, 0.02).translate(-nose, 0.44, 0.001)), { frame, color: hair, roughness: 0.8 })
  paint.add(place(new SphereGeometry(0.1, 14, 10).scale(0.92, 1.18, 0.04).translate(nose, 0.49, 0.003)), { frame, color: skin, roughness: 0.7 })
  paint.add(place(new SphereGeometry(0.108, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.46).scale(0.98, 1.2, 0.05).translate(-nose, 0.505, 0.005)), { frame, color: hair, roughness: 0.8 })
}
