import { bump, smoothstep } from '../sculpt/fieldMath'
import type { Point } from '../sculpt/fieldMath'
import { add, cross, normalised, placed, scaled, subtract, withoutPart } from '../sculpt/vectors'
import type { Placement } from '../sculpt/vectors'
import type { BodySurface } from './bodySurface'
import { createLoopWalker } from './drape'
import type { DrapedLoop } from './drape'
import type { ShadeMesh } from './jewelMeshes'

export const SKIN_CLEARANCE = 0.005
const AWAY_FROM_LIGHT: Point = [0.35, -0.42, 0]

export function createShadeCollector(surface: BodySurface, clearanceAt: (height: number) => number = () => SKIN_CLEARANCE) {
  const { restingField, restingNormal, settleOnBody } = surface
  const points: number[] = []
  const shades: number[] = []
  const indices: number[] = []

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
        if (Math.max(shades[corner], shades[corner + 1], shades[corner + columns], shades[corner + columns + 1]) < 0.01) continue
        indices.push(corner, corner + columns, corner + 1, corner + 1, corner + columns, corner + columns + 1)
      }
    }
  }

  return {
    addLoop(loop: DrapedLoop, reachAt: (share: number) => number, strength: number) {
      const walker = createLoopWalker(loop.points)
      const rows = Math.round(walker.length / 0.03)
      const columns = 9
      addGrid(columns, rows + 1, (column, row) => {
        const distance = (walker.length * (row % rows)) / rows
        const centre = walker.pointAt(distance)
        const reach = reachAt(1 - Math.abs((distance / walker.length) * 2 - 1))
        const along = normalised(subtract(walker.pointAt(distance + 0.03), walker.pointAt(distance - 0.03)))
        const normal = restingNormal(...centre)
        const gap = restingField(...centre)
        const across = normalised(cross(normal, along))
        const share = (column / (columns - 1)) * 2 - 1
        const halfWidth = reach * 1.9 + 0.012
        const drift = scaled(withoutPart(AWAY_FROM_LIGHT, normal), Math.min(gap, 0.12))
        const beneath = add(add(centre, scaled(normal, -gap)), add(scaled(across, share * halfWidth), drift))
        const closeness = 1 - smoothstep(reach * 1.15, reach * 1.15 + 0.06, gap)
        const edge = 1 - smoothstep(0.82, 1, Math.abs(share))
        return { point: settleOnBody(beneath, clearanceAt(beneath[1])), shade: strength * closeness * edge * bump(share, 0, 0.5) }
      })
    },
    addShape(placement: Placement, box: { length: number; halfWidth: number; halfThickness: number }, distanceTo: (across: number, upward: number) => number, strength: number) {
      const margin = 0.06
      const cell = Math.min(0.02, box.halfWidth / 5)
      const columns = Math.ceil((box.halfWidth * 2 + margin * 3) / cell) + 1
      const rows = Math.ceil((box.length + margin * 2) / cell) + 1
      addGrid(columns, rows, (column, row) => {
        const across = -box.halfWidth - margin * 1.5 + column * cell
        const upward = margin - row * cell
        const overhead = placed(placement, [across, upward, -box.halfThickness])
        const gap = Math.max(restingField(...overhead), 0)
        const drift = 0.03 + gap
        const distance = distanceTo(across - drift * AWAY_FROM_LIGHT[0], upward - drift * AWAY_FROM_LIGHT[1])
        const closeness = 1 - smoothstep(0.02, 0.16, gap)
        const softness = 0.014 + gap * 0.4
        return {
          point: settleOnBody(overhead, clearanceAt(overhead[1])),
          shade: strength * closeness * smoothstep(softness * 1.6, -softness, distance),
        }
      })
    },
    finish(): ShadeMesh {
      return { points: new Float32Array(points), shade: new Float32Array(shades), indices: new Uint32Array(indices) }
    },
  }
}
