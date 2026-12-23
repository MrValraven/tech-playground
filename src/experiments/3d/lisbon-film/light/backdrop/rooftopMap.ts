import { ClampToEdgeWrapping, DataTexture, DataUtils, HalfFloatType, LinearFilter, RGFormat, Vector4 } from 'three'
import { facadeHeight } from '../../../alfama-tram/facade'
import { housePlan } from '../../../alfama-tram/housePlan'
import { groundHeight } from '../../../alfama-tram/terrain'
import { BACK_EDGE, EDGE, townHeight } from './townPlan'
import type { TownHouse } from './townHouses'

const REGION = { left: -260, right: 260, back: -250, front: 40 }
const COLUMNS = 650
const ROWS = 362
const BLUR_REACH = 5

const cellWidth = (REGION.right - REGION.left) / COLUMNS
const cellDepth = (REGION.front - REGION.back) / ROWS

export const rooftopRegion = new Vector4(REGION.left, REGION.back, REGION.right - REGION.left, REGION.front - REGION.back)

interface Footprint {
  x: number
  z: number
  turn: number
  width: number
  depth: number
  top: number
}

function raise(heights: Float32Array, { x, z, turn, width, depth, top }: Footprint) {
  const reach = Math.hypot(width / 2, depth)
  const firstColumn = Math.max(0, Math.floor((x - reach - REGION.left) / cellWidth))
  const lastColumn = Math.min(COLUMNS - 1, Math.ceil((x + reach - REGION.left) / cellWidth))
  const firstRow = Math.max(0, Math.floor((z - reach - REGION.back) / cellDepth))
  const lastRow = Math.min(ROWS - 1, Math.ceil((z + reach - REGION.back) / cellDepth))
  const cosine = Math.cos(turn)
  const sine = Math.sin(turn)
  for (let row = firstRow; row <= lastRow; row++) {
    const offsetZ = REGION.back + (row + 0.5) * cellDepth - z
    for (let column = firstColumn; column <= lastColumn; column++) {
      const offsetX = REGION.left + (column + 0.5) * cellWidth - x
      const along = offsetX * cosine - offsetZ * sine
      const inward = -(offsetX * sine + offsetZ * cosine)
      if (Math.abs(along) > width / 2 || inward < 0 || inward > depth) continue
      const cell = row * COLUMNS + column
      heights[cell] = Math.max(heights[cell], top)
    }
  }
}

function blurAlong(source: Float32Array, step: number, position: (index: number) => number, length: number) {
  const target = new Float32Array(source.length)
  for (let index = 0; index < source.length; index++) {
    const place = position(index)
    let sum = 0
    let count = 0
    for (let offset = -BLUR_REACH; offset <= BLUR_REACH; offset++) {
      if (place + offset < 0 || place + offset >= length) continue
      sum += source[index + offset * step]
      count++
    }
    target[index] = sum / count
  }
  return target
}

export function createRooftopMap(houses: TownHouse[]) {
  const heights = new Float32Array(COLUMNS * ROWS)
  for (let row = 0; row < ROWS; row++) {
    const z = REGION.back + (row + 0.5) * cellDepth
    for (let column = 0; column < COLUMNS; column++) {
      const x = REGION.left + (column + 0.5) * cellWidth
      heights[row * COLUMNS + column] = Math.abs(x) < EDGE && z > BACK_EDGE ? groundHeight(x, z) : townHeight(x, z)
    }
  }
  for (const { frame, design } of housePlan) {
    const { elements } = frame
    raise(heights, {
      x: elements[12],
      z: elements[14],
      turn: Math.atan2(elements[8], elements[10]),
      width: design.width,
      depth: design.depth,
      top: elements[13] + facadeHeight(design.floors.length),
    })
  }
  for (const { x, y, z, turn, width, depth, height } of houses) raise(heights, { x, z, turn, width, depth, top: y + height })
  const acrossBlur = blurAlong(heights, 1, index => index % COLUMNS, COLUMNS)
  const blurred = blurAlong(acrossBlur, COLUMNS, index => Math.floor(index / COLUMNS), ROWS)
  const packed = new Uint16Array(COLUMNS * ROWS * 2)
  for (let cell = 0; cell < heights.length; cell++) {
    packed[cell * 2] = DataUtils.toHalfFloat(heights[cell])
    packed[cell * 2 + 1] = DataUtils.toHalfFloat(blurred[cell])
  }
  const texture = new DataTexture(packed, COLUMNS, ROWS, RGFormat, HalfFloatType)
  texture.minFilter = texture.magFilter = LinearFilter
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping
  texture.needsUpdate = true
  return texture
}
