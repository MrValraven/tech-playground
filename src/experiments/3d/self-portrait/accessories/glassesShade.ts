import type { ShadeMesh } from '../../../../components/portrait/jewellery/jewelMeshes'
import { bump, clamp, smoothstep } from '../../../../components/portrait/sculpt/fieldMath'
import type { Point } from '../../../../components/portrait/sculpt/fieldMath'
import { add, dot, lengthOf, normalised, scaled, subtract } from '../../../../components/portrait/sculpt/vectors'
import { projectToSkin, skinField, skinNormal } from '../sculpt/figureField'
import { lensOutline, placedOnLens, traceTemple } from './glassesShape'

const TOWARD_WINDOW = normalised([-0.5, 0.56, 0.66])
const SKIN_GAP = 0.0045
const FACE = { halfWidth: 0.7, low: -0.56, high: 0.1, columns: 118, rows: 56 }
const STRONGEST = 0.34
const EYE = { side: 0.33, height: 0.01, halfWidth: 0.2, halfHeight: 0.125 }
const DEEPEST_STEP = 0.035

function wireSamples() {
  const samples: Point[] = []
  const steps = 72
  for (let step = 0; step < steps; step++) {
    const [x, y, z] = placedOnLens(...lensOutline((step / steps) * Math.PI * 2))
    samples.push([x, y, z], [-x, y, z])
  }
  for (let step = -4; step <= 4; step++) samples.push([step * 0.03, 0.068 - 0.03 * (step / 4) ** 2, 0.905])
  return samples
}

function shadeUnder(point: Point, samples: readonly Point[]) {
  let darkest = 0
  for (const sample of samples) {
    const toSample = subtract(sample, point)
    const ahead = dot(toSample, TOWARD_WINDOW)
    if (ahead < 0) continue
    const aside = lengthOf(subtract(toSample, scaled(TOWARD_WINDOW, ahead)))
    const softness = 0.016 + ahead * 0.11
    if (aside > softness * 2.4) continue
    darkest = Math.max(darkest, bump(aside, 0, softness) * clamp(0.026 / softness, 0, 1))
  }
  return darkest
}

function awayFromEye(x: number, y: number) {
  const reach = Math.hypot((Math.abs(x) - EYE.side) / EYE.halfWidth, (y - EYE.height) / EYE.halfHeight)
  return smoothstep(0.95, 1.35, reach)
}

export function bakeGlassesShade(): ShadeMesh {
  const points: number[] = []
  const shades: number[] = []
  const indices: number[] = []
  const samples = wireSamples()

  const addGrid = (columns: number, rows: number, sampleAt: (column: number, row: number) => { point: Point; shade: number }) => {
    const start = shades.length
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const { point, shade } = sampleAt(column, row)
        points.push(...point)
        shades.push(shade)
      }
    }
    for (let row = 0; row < rows - 1; row++) {
      for (let column = 0; column < columns - 1; column++) {
        const corner = start + row * columns + column
        const corners = [corner, corner + 1, corner + columns, corner + columns + 1]
        if (Math.max(...corners.map(index => shades[index])) < 0.008) continue
        const depths = corners.map(index => points[index * 3 + 2])
        if (Math.max(...depths) - Math.min(...depths) > DEEPEST_STEP) continue
        indices.push(corner, corner + columns, corner + 1, corner + 1, corner + columns, corner + columns + 1)
      }
    }
  }

  addGrid(FACE.columns, FACE.rows, (column, row) => {
    const x = ((column / (FACE.columns - 1)) * 2 - 1) * FACE.halfWidth
    const y = FACE.high + (FACE.low - FACE.high) * (row / (FACE.rows - 1))
    const onSkin = projectToSkin(x, y, 1.15)
    const clearOfEye = awayFromEye(x, y)
    if (clearOfEye <= 0) return { point: onSkin, shade: 0 }
    const normal = skinNormal(...onSkin)
    const lit = smoothstep(-0.05, 0.3, dot(normal, TOWARD_WINDOW))
    const margin = smoothstep(FACE.halfWidth, FACE.halfWidth - 0.08, Math.abs(x)) * smoothstep(FACE.low, FACE.low + 0.06, y) * smoothstep(FACE.high, FACE.high - 0.03, y)
    return { point: add(onSkin, scaled(normal, SKIN_GAP)), shade: STRONGEST * shadeUnder(onSkin, samples) * lit * clearOfEye * margin }
  })

  const temple = traceTemple().path.filter(([, , z]) => z < 0.58 && z > -0.12)
  const columns = 9
  for (const side of [-1, 1]) {
    addGrid(columns, temple.length, (column, row) => {
      const across = ((column / (columns - 1)) * 2 - 1) * side
      const [x, y, z] = temple[row]
      let place: Point = [x * side, y - 0.012 + across * 0.045, z]
      for (let step = 0; step < 3; step++) {
        const normal = skinNormal(...place)
        place = subtract(place, scaled(normal, skinField(...place) - SKIN_GAP))
      }
      const ending = smoothstep(0, 7, row) * smoothstep(temple.length - 1, temple.length - 7, row)
      return { point: place, shade: 0.4 * bump(across, 0, 0.45) * smoothstep(1, 0.75, Math.abs(across)) * ending }
    })
  }
  return { points: new Float32Array(points), shade: new Float32Array(shades), indices: new Uint32Array(indices) }
}
