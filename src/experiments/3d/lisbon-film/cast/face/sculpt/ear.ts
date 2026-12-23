import type { FacePlan } from '../plans/facePlan'
import { bell, createCurve, mix, smooth } from './forms'
import type { Point } from './forms'
import type { Skull } from './skull'
import type { SurfaceCanvas } from './surfaceCanvas'

const TURNS = 34
const RINGS: readonly (readonly [scale: number, floor: number, relief: number])[] = [
  [0, -0.12, 0],
  [0.16, -0.12, 0],
  [0.32, -0.09, 0],
  [0.44, 0.02, 0.4],
  [0.54, 0.05, 1],
  [0.63, 0.05, 0.75],
  [0.72, 0.03, 0.05],
  [0.8, 0.05, 0.1],
  [0.87, 0.1, 0.8],
  [0.94, 0.12, 1.1],
  [1, 0.08, 0.95],
  [1.02, 0.01, 0.6],
  [0.98, -0.06, 0.2],
  [0.86, -0.13, 0],
  [0.6, -0.3, 0],
]

const wrap = (turn: number) => (turn > Math.PI ? turn - Math.PI * 2 : turn)

const outline = createCurve([
  [-3.15, 0.5],
  [-2.5, 0.36],
  [-1.7, 0.3],
  [-1, 0.33],
  [-0.45, 0.46],
  [0.1, 0.5],
  [0.7, 0.51],
  [1.3, 0.45],
  [1.9, 0.38],
  [2.5, 0.4],
  [3.15, 0.5],
])

export function addEars(canvas: SurfaceCanvas, plan: FacePlan, skull: Skull, paint: (vertex: number, openness: number, lobe: number) => void) {
  const { size, y: centreY, flare } = plan.ear
  const socket: Point = [0, 0, 0]
  skull.pointAt(Math.PI * 0.53, centreY - 0.01, socket)
  const lobes: Point[] = []
  for (const sign of [1, -1]) {
    const start = canvas.count
    RINGS.forEach(([scale, floor, relief], ring) => {
      for (let step = 0; step < TURNS; step++) {
        const turn = wrap((step / TURNS) * Math.PI * 2)
        const curl = smooth(-1.5, -0.6, turn) * smooth(2.75, 2.1, turn)
        const inner = smooth(-0.9, 0.2, turn) * smooth(2.9, 2.3, turn)
        const lobe = bell(Math.abs(turn), Math.PI, 0.55)
        const reach = outline(turn) * scale * size
        const back = Math.sin(turn) * reach * (Math.abs(turn) < 1.4 ? 0.95 : 1)
        const up = Math.cos(turn) * reach
        const isRim = ring > 6
        const front = bell(turn, -1.75, 0.55) * bell(scale, 0.42, 0.18)
        const raised = floor * (isRim ? 1 : mix(1, 0.25, lobe)) + relief * (isRim ? curl * 0.075 : inner * 0.07) + front * 0.13 + lobe * 0.05 * bell(scale, 0.6, 0.4)
        const outward = raised * size + back * Math.sin(flare) * smooth(-0.2, 0.3, back / size)
        const lean = 0.16
        const backward = back * Math.cos(lean) + up * Math.sin(lean)
        const height = up * Math.cos(lean) - back * Math.sin(lean)
        const vertex = canvas.addPoint(sign * (socket[0] + outward + 0.004), centreY + height, socket[2] - backward - 0.012)
        const openness = isRim ? 1 : mix(0.42, 1, smooth(-0.1, 0.1, raised))
        paint(vertex, openness, lobe)
      }
    })
    for (let ring = 0; ring < RINGS.length - 1; ring++) {
      const inner = (step: number) => start + ring * TURNS + (step % TURNS)
      const outer = (step: number) => start + (ring + 1) * TURNS + (step % TURNS)
      if (sign > 0) canvas.stitch(outer, inner, TURNS)
      else canvas.stitch(inner, outer, TURNS)
    }
    lobes.push([sign * (socket[0] + 0.012), centreY - size * 0.44, socket[2] - 0.018])
  }
  return lobes
}
