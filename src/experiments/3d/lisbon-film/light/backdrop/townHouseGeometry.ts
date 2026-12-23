import { Box3, BufferAttribute, Color, InstancedBufferAttribute, InstancedBufferGeometry, Vector3 } from 'three'
import type { TownHouse } from './townHouses'

const PART = { front: 0, rear: 1, side: 2, roof: 3, roofEnd: 4, trim: 5, chimney: 6 }
const FOUNDATION = 6
const ROOF_ALLOWANCE = 10
const spot = new Vector3()
const CHIMNEY = { x: 0.24, z: -0.36, halfWidth: 0.34, halfDepth: 0.3, height: 1.5 }

interface Corner {
  at: [number, number, number]
  lift?: number
  reach?: [number, number]
  ridge?: number
}

function createHouseCorners(isDetailed: boolean) {
  const positions: number[] = []
  const reaches: number[] = []
  const parts: number[] = []
  const index: number[] = []

  const addFace = (part: number, corners: Corner[]) => {
    const first = positions.length / 3
    for (const { at, lift = 0, reach = [0, 0], ridge = 0 } of corners) {
      positions.push(...at)
      reaches.push(reach[0], reach[1], lift, ridge)
      parts.push(part)
    }
    for (let corner = 1; corner < corners.length - 1; corner++) index.push(first, first + corner, first + corner + 1)
  }

  const wall = (part: number, from: [number, number], to: [number, number]) =>
    addFace(part, [
      { at: [from[0], 0, from[1]], lift: -FOUNDATION },
      { at: [to[0], 0, to[1]], lift: -FOUNDATION },
      { at: [to[0], 1, to[1]] },
      { at: [from[0], 1, from[1]] },
    ])
  wall(PART.front, [-0.5, 0], [0.5, 0])
  wall(PART.rear, [0.5, -1], [-0.5, -1])
  wall(PART.side, [0.5, 0], [0.5, -1])
  wall(PART.side, [-0.5, -1], [-0.5, 0])

  const eave = (x: -1 | 1, z: -1 | 1, lift: number): Corner => ({ at: [x / 2, 1, z === 1 ? 0 : -1], reach: [x, z], lift })
  const ridge = (x: -1 | 1): Corner => ({ at: [x / 2, 1, -0.5], reach: [x, 0], ridge: 1, lift: isDetailed ? 0.14 : -0.06 })
  const eaveLift = isDetailed ? 0.14 : -0.06
  addFace(PART.roof, [eave(-1, 1, eaveLift), eave(1, 1, eaveLift), ridge(1), ridge(-1)])
  addFace(PART.roof, [eave(1, -1, eaveLift), eave(-1, -1, eaveLift), ridge(-1), ridge(1)])
  addFace(PART.roofEnd, [eave(1, 1, eaveLift), eave(1, -1, eaveLift), ridge(1)])
  addFace(PART.roofEnd, [eave(-1, -1, eaveLift), eave(-1, 1, eaveLift), ridge(-1)])
  if (!isDetailed) return { positions, reaches, parts, index }
  addFace(PART.trim, [eave(-1, 1, -0.04), eave(1, 1, -0.04), eave(1, 1, 0.14), eave(-1, 1, 0.14)])
  addFace(PART.trim, [eave(1, -1, -0.04), eave(-1, -1, -0.04), eave(-1, -1, 0.14), eave(1, -1, 0.14)])
  addFace(PART.trim, [eave(-1, 1, -0.04), eave(-1, -1, -0.04), eave(1, -1, -0.04), eave(1, 1, -0.04)])

  const flue = (x: -1 | 1, z: -1 | 1, isTop: boolean): Corner => ({
    at: [CHIMNEY.x, 1, CHIMNEY.z],
    reach: [x * CHIMNEY.halfWidth, z * CHIMNEY.halfDepth],
    lift: isTop ? CHIMNEY.height : 0,
    ridge: isTop ? 1 : 0,
  })
  for (const [from, to] of [[[-1, 1], [1, 1]], [[1, 1], [1, -1]], [[1, -1], [-1, -1]], [[-1, -1], [-1, 1]]] as [[-1 | 1, -1 | 1], [-1 | 1, -1 | 1]][]) {
    addFace(PART.chimney, [flue(...from, false), flue(...to, false), flue(...to, true), flue(...from, true)])
  }
  addFace(PART.chimney, [flue(-1, 1, true), flue(1, 1, true), flue(1, -1, true), flue(-1, -1, true)])
  return { positions, reaches, parts, index }
}

export function createTownHouseGeometry(houses: TownHouse[], isDetailed: boolean) {
  const { positions, reaches, parts, index } = createHouseCorners(isDetailed)
  const geometry = new InstancedBufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(positions.length).fill(0.577), 3))
  geometry.setAttribute('reach', new BufferAttribute(new Float32Array(reaches), 4))
  geometry.setAttribute('part', new BufferAttribute(new Float32Array(parts), 1))
  geometry.setIndex(index)
  const places = new Float32Array(houses.length * 4)
  const shapes = new Float32Array(houses.length * 4)
  const paints = new Float32Array(houses.length * 4)
  const color = new Color()
  const reached = new Box3()
  houses.forEach(({ x, y, z, turn, width, height, depth, hip, wall, seed }, house) => {
    const around = Math.hypot(width, depth) + 1
    reached.expandByPoint(spot.set(x - around, y - FOUNDATION, z - around))
    reached.expandByPoint(spot.set(x + around, y + height + ROOF_ALLOWANCE, z + around))
    places.set([x, y, z, turn], house * 4)
    shapes.set([width, height, depth, hip], house * 4)
    color.set(wall)
    paints.set([color.r, color.g, color.b, seed], house * 4)
  })
  geometry.setAttribute('place', new InstancedBufferAttribute(places, 4))
  geometry.setAttribute('shape', new InstancedBufferAttribute(shapes, 4))
  geometry.setAttribute('paint', new InstancedBufferAttribute(paints, 4))
  geometry.instanceCount = houses.length
  return { geometry, box: reached }
}
