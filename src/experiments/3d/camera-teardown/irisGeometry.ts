import { BufferGeometry, Float32BufferAttribute } from 'three'
import { IRIS } from './dimensions'

const ARC_START = -0.16
const ARC_END = 2.45
const ARC_STEPS = 72
const HELIX_RISE = 0.05
const BRUSH_TILT = 0.34
const INNER_EDGE_SHARE = 0.035
const RADIAL_STEPS = [0, INNER_EDGE_SHARE, INNER_EDGE_SHARE + 0.001, 0.5, 1]

function bladeWidthAt(share: number) {
  const rounding = Math.min(1, Math.sqrt(Math.min(share, 1 - share) / 0.07))
  const taper = 1 - 0.28 * share * share
  return IRIS.bladeWidth * rounding * taper
}

export function createIrisBladeGeometry() {
  const positions: number[] = []
  const normals: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  const rowLength = RADIAL_STEPS.length

  for (let step = 0; step <= ARC_STEPS; step++) {
    const share = step / ARC_STEPS
    const angle = ARC_START + (ARC_END - ARC_START) * share
    const width = bladeWidthAt(share)
    const middleRadius = IRIS.openRadius + (IRIS.bladeWidth * (1 - 0.28 * share * share)) / 2
    RADIAL_STEPS.forEach((radialShare, radialIndex) => {
      const straightInner = IRIS.openRadius
      const inner = share > 0.93 || share < 0.07 ? middleRadius - width / 2 : straightInner
      const radius = inner + width * radialShare
      positions.push(Math.cos(angle) * radius - IRIS.pivotRadius, Math.sin(angle) * radius, angle * HELIX_RISE)
      const tilt = Math.hypot(BRUSH_TILT, 1)
      normals.push((-Math.sin(angle) * BRUSH_TILT) / tilt, (Math.cos(angle) * BRUSH_TILT) / tilt, 1 / tilt)
      const shade = radialIndex < 2 ? 1 : 0.34 + 0.24 * share
      colors.push(shade, shade, shade)
      if (step === ARC_STEPS || radialIndex === rowLength - 1) return
      const start = step * rowLength + radialIndex
      indices.push(start, start + 1, start + rowLength + 1, start, start + rowLength + 1, start + rowLength)
    })
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  return geometry
}
