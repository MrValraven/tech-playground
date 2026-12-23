import { mix, smoothstep } from '../../../../components/portrait/sculpt/fieldMath'
import type { Point } from '../../../../components/portrait/sculpt/fieldMath'
import { buildHairMesh } from '../../../../components/portrait/sculpt/fineHairs'
import type { FineHair } from '../../../../components/portrait/sculpt/fineHairs'
import { createRandom } from '../../../../components/portrait/sculpt/random'
import type { SurfaceMesh } from '../../../../components/portrait/sculpt/surfaceMesh'

export interface StubbleGrowth {
  seed: number
  count: number
  density: Float32Array
  lengthAt: (place: Point) => number
  flowAt: (place: Point) => Point
  thinnest: number
  thickest: number
  lift: number
}

function shareOfSurface({ points, indices }: SurfaceMesh, density: Float32Array) {
  const running = new Float64Array(indices.length / 3)
  let total = 0
  for (let triangle = 0; triangle < running.length; triangle++) {
    const [first, second, third] = [0, 1, 2].map(corner => indices[triangle * 3 + corner])
    const cover = (density[first] + density[second] + density[third]) / 3
    if (cover > 0.02) {
      const edges = [second, third].map(corner => [0, 1, 2].map(axis => points[corner * 3 + axis] - points[first * 3 + axis]))
      const [across, along] = edges
      const area = Math.hypot(
        across[1] * along[2] - across[2] * along[1],
        across[2] * along[0] - across[0] * along[2],
        across[0] * along[1] - across[1] * along[0],
      )
      total += area * cover
    }
    running[triangle] = total
  }
  return { running, total }
}

function findTriangle(running: Float64Array, wanted: number) {
  let low = 0
  let high = running.length - 1
  while (low < high) {
    const middle = (low + high) >> 1
    if (running[middle] < wanted) low = middle + 1
    else high = middle
  }
  return low
}

export function growStubble(skin: SurfaceMesh, growth: StubbleGrowth): FineHair[] {
  const random = createRandom(growth.seed)
  const { running, total } = shareOfSurface(skin, growth.density)
  const hairs: FineHair[] = []
  for (let index = 0; index < growth.count; index++) {
    const triangle = findTriangle(running, ((index + random()) / growth.count) * total)
    const turnBack = random() + random()
    const across = turnBack > 1 ? 2 - turnBack : turnBack
    const second = across * random()
    const weights = [1 - across, second, across - second]
    const place: [number, number, number] = [0, 0, 0]
    const normal: [number, number, number] = [0, 0, 0]
    weights.forEach((weight, corner) => {
      const vertex = skin.indices[triangle * 3 + corner] * 3
      for (let axis = 0; axis < 3; axis++) {
        place[axis] += skin.points[vertex + axis] * weight
        normal[axis] += skin.normals[vertex + axis] * weight
      }
    })
    const flow = growth.flowAt(place).map(value => value + (random() - 0.5) * 0.7)
    const intoSkin = flow[0] * normal[0] + flow[1] * normal[1] + flow[2] * normal[2]
    const along = flow.map((value, axis) => value - normal[axis] * intoSkin)
    const reach = Math.hypot(...along) || 1
    const length = growth.lengthAt(place) * mix(0.6, 1.25, random())
    const lift = growth.lift * mix(0.7, 1.3, random())
    const pathPoint = (share: number): Point => {
      const outward = length * lift * Math.sin(Math.min(share * 1.5, 1.5)) - 0.003 * (1 - share)
      const forward = length * share * mix(0.75, 1, share)
      return [0, 1, 2].map(axis => place[axis] + normal[axis] * outward + (along[axis] / reach) * forward) as unknown as Point
    }
    hairs.push({
      path: [pathPoint(0), pathPoint(0.5), pathPoint(1)],
      thickness: mix(growth.thinnest, growth.thickest, random()),
      tone: random(),
    })
  }
  return hairs
}

function beardFlow([x, y, z]: Point): Point {
  const side = Math.sign(x) || 1
  const onMoustache = smoothstep(-0.72, -0.64, y) * smoothstep(0.42, 0.3, Math.abs(x)) * smoothstep(0.5, 0.65, z)
  const onChin = smoothstep(-0.95, -1.1, y) * smoothstep(0.4, 0.2, Math.abs(x))
  return [side * mix(0.12, 0.85, onMoustache * smoothstep(0, 0.12, Math.abs(x))), -1, mix(mix(-0.35, 0.2, onChin), 0.1, onMoustache)]
}

function beardLength([x, y, z]: Point) {
  const onChin = smoothstep(-0.9, -1.1, y) * smoothstep(0.5, 0.2, Math.abs(x)) * smoothstep(0.3, 0.5, z)
  const onCheek = smoothstep(0.62, 0.75, Math.abs(x)) * smoothstep(-0.6, -0.4, y)
  const underChin = smoothstep(-1.08, -1.2, y) * smoothstep(0.62, 0.45, z)
  const onMoustache = smoothstep(-0.8, -0.72, y) * smoothstep(0.42, 0.34, Math.abs(x)) * smoothstep(0.5, 0.65, z)
  return mix(mix(mix(0.04, 0.052, onChin), 0.031, onCheek), 0.034, onMoustache) * mix(1, 0.45, underChin)
}

function sideFlow([, y, z]: Point): Point {
  const onNape = smoothstep(0.1, -0.3, y) * smoothstep(-0.5, -0.8, z)
  return [0, -1, mix(-0.75, 0.05, onNape)]
}

function sideLength([, y]: Point) {
  return mix(0.028, 0.105, smoothstep(0.08, 0.55, y))
}

export function growBeardAndSides(skin: SurfaceMesh, beard: Float32Array, scalp: Float32Array) {
  return buildHairMesh([
    ...growStubble(skin, { seed: 5813, count: 23000, density: beard, lengthAt: beardLength, flowAt: beardFlow, thinnest: 0.0005, thickest: 0.0012, lift: 0.42 }),
    ...growStubble(skin, { seed: 8191, count: 15000, density: scalp, lengthAt: sideLength, flowAt: sideFlow, thinnest: 0.0004, thickest: 0.001, lift: 0.3 }),
  ], { sides: 3, hasPointedTips: true })
}
