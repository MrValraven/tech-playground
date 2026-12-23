import type { Matrix4 } from 'three'
import { BoxGeometry, CylinderGeometry, Vector3 } from 'three'
import { createRandom, randomBetween } from '../../../alfama-tram/random'
import { placeAt } from '../../../alfama-tram/geometryKit'
import type { PieceTray } from './pieceTray'
import { cord, grainAlong, tinted, turned } from './shapeTools'

export const STOOL_HEIGHT = 0.428

const PAINT = '#5d7f9f'
const HALF = 0.155
const RUSHES = ['#d2b06b', '#c4a05a', '#dcc083', '#b89350']

function turnLegs(tray: PieceTray, frame: Matrix4) {
  for (const x of [-HALF, HALF]) {
    for (const z of [-HALF, HALF]) {
      tray.add('paintwork', grainAlong(turned([[0, 0], [0.012, 0], [0.0135, 0.02], [0.019, 0.07], [0.0195, 0.12], [0.0145, 0.135], [0.02, 0.15], [0.0205, 0.3], [0.015, 0.315], [0.02, 0.33], [0.021, 0.425], [0.016, 0.437], [0, 0.44]], PAINT, 18), 'y', 1.4, x + z), frame.clone().multiply(placeAt(x, 0, z)))
    }
  }
  for (const side of [-HALF, HALF]) {
    const railAt = (height: number, radius: number, isAcross: boolean) => {
      const rail = new CylinderGeometry(radius, radius, HALF * 2, 12)
      if (isAcross) rail.rotateZ(Math.PI / 2)
      else rail.rotateX(Math.PI / 2)
      rail.translate(isAcross ? 0 : side, height, isAcross ? side : 0)
      tray.add('paintwork', tinted(grainAlong(rail, isAcross ? 'x' : 'z', 1.4), PAINT), frame)
    }
    railAt(0.2, 0.0085, true)
    railAt(0.235, 0.0085, false)
  }
}

function weaveSeat(tray: PieceTray, frame: Matrix4) {
  tray.add('wicker', tinted(new BoxGeometry(HALF * 2, 0.012, HALF * 2).translate(0, STOOL_HEIGHT - 0.013, 0), '#6d4f22'), frame)
  const random = createRandom(301)
  const strands = 23
  const reach = HALF + 0.016
  for (let side = 0; side < 4; side++) {
    const quarter = frame.clone().multiply(placeAt(0, 0, 0, (side * Math.PI) / 2))
    for (let strand = 0; strand < strands; strand++) {
      const across = ((strand + 0.5) / strands) * reach
      const height = STOOL_HEIGHT - 0.0048 - (across < 0.02 ? 0.002 : 0) + randomBetween(random, -0.0006, 0.0006)
      const from = new Vector3(-across, height - 0.003, across)
      const to = new Vector3(across, height - 0.003, across)
      const swell = new Vector3(0, height + 0.0015, across + randomBetween(random, -0.0008, 0.0008))
      tray.add('wicker', cord([from, swell, to], 0.0042, { sides: 7, steps: 8, color: RUSHES[Math.floor(random() * RUSHES.length)] }), quarter)
    }
    const edge = [new Vector3(-reach, STOOL_HEIGHT - 0.012, reach), new Vector3(reach, STOOL_HEIGHT - 0.012, reach)]
    for (const drop of [0, 0.011, 0.022]) {
      tray.add('wicker', cord(edge.map(point => point.clone().setY(point.y - drop)), 0.0062, { sides: 8, steps: 4, color: RUSHES[side] }), quarter)
    }
  }
}

export function buildStool(tray: PieceTray, frame: Matrix4) {
  turnLegs(tray, frame)
  weaveSeat(tray, frame)
}
