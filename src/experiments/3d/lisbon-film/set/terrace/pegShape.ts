import { ExtrudeGeometry, Shape, Vector3 } from 'three'
import { cord, grainAlong, tinted } from './shapeTools'

export const PIVOT_HEIGHT = 0.024

const WIDTH = 0.0098
const BEVEL = 0.0006
const WIRE = 0.00066
const COIL_RADIUS = 0.0029

export function carvePegHalf() {
  const outline = new Shape()
  outline.moveTo(0.0012, -0.0095)
  outline.lineTo(0.0011, -0.003)
  outline.absarc(0, 0, 0.0032, -Math.PI * 0.39, Math.PI * 0.39, false)
  outline.lineTo(0.001, 0.0065)
  outline.absarc(0, 0.0098, 0.0022, -Math.PI * 0.3, Math.PI * 0.3, false)
  outline.lineTo(0.001, 0.019)
  outline.absarc(0, PIVOT_HEIGHT, 0.0037, -Math.PI * 0.38, Math.PI * 0.38, false)
  outline.lineTo(0.0016, 0.031)
  outline.lineTo(0.0046, 0.0605)
  outline.quadraticCurveTo(0.0049, 0.0628, 0.0068, 0.0628)
  outline.lineTo(0.009, 0.0626)
  outline.quadraticCurveTo(0.0108, 0.0622, 0.0106, 0.06)
  outline.lineTo(0.0088, 0.026)
  outline.lineTo(0.0079, 0.0122)
  outline.lineTo(0.0066, 0.0114)
  outline.lineTo(0.0065, 0.0092)
  outline.lineTo(0.0076, 0.0084)
  outline.lineTo(0.0068, -0.002)
  outline.lineTo(0.0042, -0.0088)
  outline.quadraticCurveTo(0.0036, -0.0098, 0.0026, -0.0098)
  outline.closePath()
  const body = new ExtrudeGeometry(outline, { depth: WIDTH - BEVEL * 2, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: BEVEL * 0.7, bevelOffset: -BEVEL * 0.7, bevelSegments: 2, curveSegments: 9 })
  body.translate(0, 0, -(WIDTH - BEVEL * 2) / 2).rotateY(-Math.PI / 2)
  return tinted(grainAlong(body, 'y', 5), '#ffffff')
}

export function windPegSpring() {
  const side = WIDTH / 2 + WIRE * 0.9
  const points = [
    new Vector3(side - 0.0026, 0.0103, 0.0074),
    new Vector3(0, 0.0103, 0.0075),
    new Vector3(-side + 0.0012, 0.0103, 0.0075),
    new Vector3(-side, 0.0112, 0.0066),
    new Vector3(-side, 0.017, 0.0052),
  ]
  const turns = 5
  const stepsPerTurn = 12
  for (let step = 0; step <= turns * stepsPerTurn; step++) {
    const angle = (step / stepsPerTurn) * Math.PI * 2
    const share = step / (turns * stepsPerTurn)
    points.push(new Vector3(-side + share * side * 2, PIVOT_HEIGHT + Math.sin(angle) * COIL_RADIUS, Math.cos(angle) * COIL_RADIUS))
  }
  points.pop()
  points.push(
    new Vector3(side, 0.017, -0.0052),
    new Vector3(side, 0.0112, -0.0066),
    new Vector3(side - 0.0012, 0.0103, -0.0075),
    new Vector3(0, 0.0103, -0.0075),
    new Vector3(-side + 0.0026, 0.0103, -0.0074)
  )
  return cord(points, WIRE, { sides: 8, steps: points.length * 5, color: '#c9c6bd' })
}

