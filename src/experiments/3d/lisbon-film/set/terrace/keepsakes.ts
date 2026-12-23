import { Matrix4 } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { placeAt } from '../../../alfama-tram/geometryKit'
import { paintBenches } from './benchBoards'
import { growFestaBasil, growGeranium } from './greenery'
import { FLOOR, LINE_ENDS, PIER_TOP, RAIL_Z } from './lineShape'
import { createPieceTray } from './pieceTray'
import type { PieceTray } from './pieceTray'
import { setCoffee } from './pottery'
import { tinted } from './shapeTools'
import { STOOL_HEIGHT, buildStool } from './stool'

const CURB_FACE = 6.58
const TILE = 0.142
const TILE_IMAGE_SHARE = 0.5

function leanTiles(tray: PieceTray) {
  const stacks: [number, number, number, number][] = [
    [12.12, 0, 0.21, 0.04],
    [12.19, 0.012, 0.25, -0.05],
    [12.44, 0, 0.19, 0.03],
  ]
  for (const [x, forward, tilt, turn] of stacks) {
    const tile = new RoundedBoxGeometry(TILE, TILE, 0.0085, 2, 0.0018)
    const { position, uv } = tile.attributes
    for (let vertex = 0; vertex < uv.count; vertex++) {
      uv.setXY(vertex, (position.getX(vertex) / TILE + 0.5) * TILE_IMAGE_SHARE * 0.66, (position.getY(vertex) / TILE + 0.5) * TILE_IMAGE_SHARE * 0.66)
    }
    tile.translate(0, TILE / 2, 0)
    tray.add('tile', tinted(tile, '#ffffff'), placeAt(x, FLOOR + 0.001, CURB_FACE - 0.005 - TILE * Math.sin(tilt) - forward, turn).multiply(new Matrix4().makeRotationX(tilt)))
  }
}

export function createKeepsakes() {
  const tray = createPieceTray()
  paintBenches(tray)
  growFestaBasil(tray, placeAt(LINE_ENDS.east + 0.13, PIER_TOP, RAIL_Z - 0.09))
  growGeranium(tray, { frame: placeAt(9.36, FLOOR, CURB_FACE - 0.13), seed: 21, radius: 0.118, height: 0.2, petals: ['#fbf6ef', '#f7ece6', '#fdfaf4'], heart: '#e3a9b4' })
  growGeranium(tray, { frame: placeAt(12.72, FLOOR, CURB_FACE - 0.135), seed: 34, radius: 0.125, height: 0.215, petals: ['#f0a8bb', '#f4bccb', '#ec9bb1'], heart: '#fbe6ea' })
  const stool = placeAt(15.12, FLOOR, 5.98, 0.22)
  buildStool(tray, stool)
  setCoffee(tray, stool.clone().multiply(placeAt(-0.02, STOOL_HEIGHT - 0.0015, 0.01, 0.9)))
  leanTiles(tray)
  return tray.build()
}
