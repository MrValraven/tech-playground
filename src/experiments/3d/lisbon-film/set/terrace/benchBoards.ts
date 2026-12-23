import { Color } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { placeAt } from '../../../alfama-tram/geometryKit'
import { createRandom, randomBetween } from '../../../alfama-tram/random'
import { FLOOR } from './lineShape'
import type { PieceTray } from './pieceTray'
import { grainAlong, tinted } from './shapeTools'

const BENCHES: [number, number][] = [
  [14, 5.9],
  [17.4, 4.4],
]
const PAINTED_GREEN = '#7d9c88'

export function paintBenches(tray: PieceTray) {
  const random = createRandom(88)
  for (const [x, z] of BENCHES) {
    const frame = placeAt(x, FLOOR, z)
    const addBoard = (height: number, depth: number, y: number, across: number) => {
      const board = new RoundedBoxGeometry(1.708, height, depth, 2, 0.005).translate(0, y, across)
      const shade = new Color(PAINTED_GREEN).multiplyScalar(randomBetween(random, 0.9, 1.06))
      tray.add('paintwork', tinted(grainAlong(board, 'x', 1.6, random()), shade), frame)
    }
    for (const across of [-0.14, 0, 0.14]) addBoard(0.054, 0.123, 0.465, across)
    for (const y of [0.64, 0.78, 0.92]) addBoard(0.108, 0.049, y, -0.18)
  }
}
