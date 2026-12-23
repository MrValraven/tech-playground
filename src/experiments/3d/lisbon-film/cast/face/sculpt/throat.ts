import { BufferAttribute, Matrix4, Vector3 } from 'three'
import { createCurve, smooth } from './forms'
import type { Skin } from './skinSurface'

export const THROAT_TOP = -0.02
const THROAT_BASE = -0.095
const HEAD_SETTLE = 0.0078
const FULLNESS = 2.35
const LAID_OVER = 0.004
const CHEST_DEPTH = -0.037

const chestFront = createCurve([[-0.44, 0.356], [-0.36, 0.309], [-0.318, 0.283], [-0.277, 0.257], [-0.236, 0.232], [-0.194, 0.2], [-0.153, 0.156], [-0.112, 0.138], [-0.075, 0.136]])
const chestSide = createCurve([[-0.44, 0.605], [-0.36, 0.56], [-0.318, 0.518], [-0.277, 0.452], [-0.236, 0.388], [-0.194, 0.312], [-0.153, 0.208], [-0.112, 0.187], [-0.075, 0.186]])

function layOnChest(angle: number, y: number, target: Vector3) {
  const sine = Math.sin(angle)
  const cosine = Math.cos(angle)
  const reach = (Math.abs(sine) ** FULLNESS + Math.abs(cosine) ** FULLNESS) ** (-1 / FULLNESS)
  return target.set(sine * reach * (chestSide(y) + LAID_OVER), y, cosine * reach * (chestFront(y) + LAID_OVER) + CHEST_DEPTH)
}

export function layThroat({ geometry, shape }: Skin) {
  const { rows, width, angles } = shape.grid
  const places = geometry.getAttribute('position')
  const count = places.count
  const spots = new Float32Array(count * 4)
  const facings = new Float32Array(count * 3)
  const settled = Array.from({ length: rows * width }, (_, vertex) => new Vector3().fromBufferAttribute(places, vertex))
  const onChest = new Vector3()
  for (let vertex = 0; vertex < rows * width; vertex++) {
    const turn = angles[vertex % width]
    const { y } = settled[vertex]
    const share = smooth(THROAT_TOP, THROAT_BASE, y) * smooth(1.75, 1.4, Math.abs(turn))
    if (share === 0) continue
    layOnChest(turn, y, onChest)
    spots.set([onChest.x, onChest.y, onChest.z, share], vertex * 4)
    settled[vertex].lerp(onChest, share)
  }
  const along = new Vector3()
  const downward = new Vector3()
  for (let row = 1; row < rows; row++) {
    for (let column = 1; column < width - 1; column++) {
      const vertex = row * width + column
      if (spots[vertex * 4 + 3] === 0) continue
      along.subVectors(settled[vertex + 1], settled[vertex - 1])
      downward.subVectors(settled[Math.min(rows - 1, row + 1) * width + column], settled[vertex - width])
      downward.cross(along).normalize().toArray(facings, vertex * 3)
    }
  }
  geometry.setAttribute('throatSpot', new BufferAttribute(spots, 4))
  geometry.setAttribute('throatFacing', new BufferAttribute(facings, 3))
}

export function createThroatPose(headHeight: number, chinRise: number) {
  const fromHeadUnits = new Matrix4().makeScale(headHeight, headHeight, headHeight).setPosition(0, chinRise - HEAD_SETTLE, 0)
  const headPlace = new Matrix4().makeScale(headHeight, headHeight, headHeight).setPosition(0, chinRise, 0)
  const headFrame = new Matrix4()
  const wholeSize = new Vector3(1, 1, 1)
  const uniforms = { chestInHead: { value: new Matrix4() }, throatShare: { value: 0 } }
  return {
    uniforms,
    rest(chestFrame: Matrix4, head: { position: Vector3; quaternion: Parameters<Matrix4['compose']>[1] }) {
      headFrame.compose(head.position, head.quaternion, wholeSize).multiply(headPlace).invert()
      uniforms.chestInHead.value.multiplyMatrices(headFrame, chestFrame).multiply(fromHeadUnits)
      uniforms.throatShare.value = 1
    },
  }
}

export type ThroatPose = ReturnType<typeof createThroatPose>
