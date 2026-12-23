import { BufferAttribute, BufferGeometry, SphereGeometry, Vector3 } from 'three'
import { createLids, irisAngle } from '../sculpt/eyeShape'
import type { EyeShape } from '../sculpt/eyeShape'

const CORNEA_BULGE = 0.01

export function createEyeballGeometry(eye: EyeShape) {
  const irisEdge = irisAngle(eye)
  const geometry = new SphereGeometry(eye.radius, 96, 96)
  geometry.rotateX(Math.PI / 2)
  const position = geometry.getAttribute('position')
  const point = new Vector3()
  for (let index = 0; index < position.count; index++) {
    point.fromBufferAttribute(position, index)
    const fromAxis = Math.acos(Math.min(Math.max(point.z / eye.radius, -1), 1))
    const share = Math.max(1 - (fromAxis / (irisEdge * 1.12)) ** 2, 0)
    point.setLength(eye.radius + CORNEA_BULGE * share * share * (3 - 2 * share))
    position.setXYZ(index, point.x, point.y, point.z)
  }
  geometry.computeVertexNormals()
  return geometry
}

export function createTearLineGeometry(eye: EyeShape) {
  const { lidMiddle, lowerLidEdge } = createLids(eye)
  const columns = 60
  const sides = 6
  const points: number[] = []
  const indices: number[] = []
  for (const mirror of [-1, 1]) {
    const start = points.length / 3
    for (let column = 0; column <= columns; column++) {
      const across = -0.99 + (1.98 * column) / columns
      const azimuth = eye.innerCorner + ((across + 1) / 2) * (eye.outerCorner - eye.innerCorner)
      const elevation = Math.min(lowerLidEdge(across) + 0.006, lidMiddle(across))
      const thickness = 0.006 * (1 - 0.5 * across * across) + 0.004 * Math.max(-across - 0.7, 0)
      for (let side = 0; side < sides; side++) {
        const turn = (side / sides) * Math.PI * 2
        const reach = eye.radius + 0.002 + Math.cos(turn) * thickness
        const height = elevation + (Math.sin(turn) * thickness) / eye.radius
        const level = Math.cos(height) * reach
        points.push(
          (eye.centreX + Math.sin(azimuth) * level) * mirror,
          eye.centreY + Math.sin(height) * reach,
          eye.centreZ + Math.cos(azimuth) * level,
        )
        if (column === columns) continue
        const next = (side + 1) % sides
        const corner = start + column * sides
        const quad = [corner + side, corner + next, corner + sides + next, corner + sides + side]
        if (mirror > 0) indices.push(quad[0], quad[2], quad[1], quad[0], quad[3], quad[2])
        else indices.push(quad[0], quad[1], quad[2], quad[0], quad[2], quad[3])
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(points), 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

export function createTearDuctGeometry({ tearDuctScale = 1 }: EyeShape) {
  const geometry = new SphereGeometry(1, 24, 16)
  geometry.scale(0.024 * tearDuctScale, 0.013 * tearDuctScale, 0.008 * tearDuctScale)
  return geometry
}

export function tearDuctPlace(eye: EyeShape, mirror: number): [number, number, number] {
  const { lidMiddle } = createLids(eye)
  const azimuth = eye.innerCorner + 0.05 * (eye.tearDuctScale ?? 1)
  const elevation = lidMiddle(-0.9) + 0.01
  const reach = eye.radius - 0.002
  return [
    (eye.centreX + Math.sin(azimuth) * Math.cos(elevation) * reach) * mirror,
    eye.centreY + Math.sin(elevation) * reach,
    eye.centreZ + Math.cos(azimuth) * Math.cos(elevation) * reach,
  ]
}
