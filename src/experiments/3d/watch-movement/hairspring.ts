import { BufferAttribute, BufferGeometry } from 'three'

const SEGMENTS = 640
const TURNS = 7
const INNER_RADIUS = 0.42
const OUTER_RADIUS = 2.5
const RIBBON_THICKNESS = 0.06
const RIBBON_HEIGHT = 0.14

const CORNERS = [
  [-1, 0],
  [1, 0],
  [1, 1],
  [-1, 1],
] as const

export function createHairspringGeometry() {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array((SEGMENTS + 1) * CORNERS.length * 3), 3))
  const indices: number[] = []
  for (let segment = 0; segment < SEGMENTS; segment++) {
    for (let corner = 0; corner < CORNERS.length; corner++) {
      const near = segment * CORNERS.length + corner
      const nearFollowing = segment * CORNERS.length + ((corner + 1) % CORNERS.length)
      indices.push(near, nearFollowing, near + CORNERS.length)
      indices.push(nearFollowing, nearFollowing + CORNERS.length, near + CORNERS.length)
    }
  }
  geometry.setIndex(indices)
  coilHairspring(geometry, 0)
  geometry.computeBoundingSphere()
  return geometry
}

export function coilHairspring(geometry: BufferGeometry, balanceAngle: number) {
  const positions = geometry.getAttribute('position')
  for (let step = 0; step <= SEGMENTS; step++) {
    const progress = step / SEGMENTS
    const angle = progress * TURNS * Math.PI * 2 + balanceAngle * (1 - progress)
    const breathing = 1 - 0.05 * (balanceAngle / Math.PI) * Math.sin(progress * Math.PI)
    const radius = (INNER_RADIUS + (OUTER_RADIUS - INNER_RADIUS) * progress) * breathing
    CORNERS.forEach(([side, level], corner) => {
      const cornerRadius = radius + (side * RIBBON_THICKNESS) / 2
      positions.setXYZ(
        step * CORNERS.length + corner,
        cornerRadius * Math.cos(angle),
        cornerRadius * Math.sin(angle),
        level * RIBBON_HEIGHT
      )
    })
  }
  positions.needsUpdate = true
  geometry.computeVertexNormals()
}
