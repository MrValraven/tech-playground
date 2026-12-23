import type { EyeShape, Lids } from './eyeShape'
import { clamp, createCurve, mix, smoothstep } from './fieldMath'
import type { CurvePoint, Point } from './fieldMath'
import { buildHairMesh } from './fineHairs'
import type { FineHair, HairMeshOptions } from './fineHairs'
import { createRandom } from './random'

export interface BrowGrowth {
  height: readonly CurvePoint[]
  halfDepth: readonly CurvePoint[]
  start: number
  end: number
  count: number
  seed: number
  innerLength: number
  outerLength: number
  thinnest: number
  thickest: number
  steps?: number
  feathering?: number
  mesh?: HairMeshOptions
}

export interface LashRow {
  count: number
  seed: number
  innerLength: number
  outerLength: number
  thickness: number
}

export interface LashGrowth {
  upper: LashRow
  lower: LashRow
  hasLidLine: boolean
}

export interface SkinReader {
  projectToSkin: (x: number, y: number, startZ: number) => Point
  skinNormal: (x: number, y: number, z: number) => Point
}

export function createBrowGrower(brows: BrowGrowth, skin: SkinReader) {
  const browHeight = createCurve(brows.height)
  const browHalfDepth = createCurve(brows.halfDepth)
  const feathering = brows.feathering ?? 0

  function combBrows() {
    const random = createRandom(brows.seed)
    const hairs: FineHair[] = []
    for (const mirror of [-1, 1]) {
      for (let index = 0; index < brows.count; index++) {
        const share = Math.pow((index + random()) / brows.count, 0.86)
        const across = mix(brows.start, brows.end, share)
        const spread = (random() + random() + random() - 1.5) * 1.15 * (1 + 0.5 * feathering)
        const edgeThinning = 1 - 0.6 * feathering * smoothstep(0.35, 1.1, Math.abs(spread))
        const height = browHeight(across) + spread * browHalfDepth(across)
        const slope = (browHeight(across + 0.02) - browHeight(across - 0.02)) / 0.04
        const upwardTurn = mix(1.0, 0.08, smoothstep(0, 0.36, share)) - spread * 0.42 * smoothstep(0.1, 0.4, share)
        const angle = Math.atan(slope) + upwardTurn + (random() - 0.5) * mix(0.75, 0.3, smoothstep(0, 0.25, share))
        const length = mix(brows.innerLength, brows.outerLength, smoothstep(0, 0.35, share)) * mix(1, 0.62, smoothstep(0.6, 1, share)) * (0.75 + random() * 0.45) * edgeThinning
        const path: Point[] = []
        const steps = brows.steps ?? 5
        for (let step = 0; step <= steps; step++) {
          const along = step / steps
          const bend = angle - along * upwardTurn * 0.35
          const x = across + Math.cos(bend) * length * along
          const y = height + Math.sin(bend) * length * along
          const surface = skin.projectToSkin(x, y, 1.0)
          const normal = skin.skinNormal(...surface)
          const lift = 0.002 + 0.016 * Math.sin(Math.PI * Math.min(along * 0.75 + 0.05, 1)) * (0.6 + random() * 0.12)
          path.push([(surface[0] + normal[0] * lift) * mirror, surface[1] + normal[1] * lift, surface[2] + normal[2] * lift])
        }
        hairs.push({ path, thickness: (brows.thinnest + random() * (brows.thickest - brows.thinnest)) * mix(0.5, 1, smoothstep(0, 0.3, share)) * edgeThinning, tone: random() })
      }
    }
    return hairs
  }

  return () => buildHairMesh(combBrows(), brows.mesh)
}

export function createLashGrower(eye: EyeShape, { upperLidEdge, lowerLidEdge }: Lids, lashes: LashGrowth) {
  function lidPoint(across: number, elevation: number, reach: number): Point {
    const azimuth = mix(eye.innerCorner, eye.outerCorner, (across + 1) / 2)
    const level = Math.cos(elevation) * reach
    return [
      eye.centreX + Math.sin(azimuth) * level,
      eye.centreY + Math.sin(elevation) * reach,
      eye.centreZ + Math.cos(azimuth) * level,
    ]
  }

  function growLashRow(isUpper: boolean, { count, seed, innerLength, outerLength, thickness }: LashRow) {
    const random = createRandom(seed)
    const hairs: FineHair[] = []
    for (const mirror of [-1, 1]) {
      for (let index = 0; index < count; index++) {
        const share = (index + random() * 0.8) / count
        const across = mix(isUpper ? -0.86 : -0.55, isUpper ? 1.0 : 0.97, share)
        const edge = isUpper ? upperLidEdge(across) : lowerLidEdge(across)
        const row = random()
        const reach = eye.radius + eye.lidThickness * (0.55 + 0.45 * row)
        const root = lidPoint(across, edge + (isUpper ? 0.004 : -0.004), reach)
        const outerShare = smoothstep(-0.7, 0.85, across)
        const clump = Math.sin(across * 34 + seed) * 0.14
        const length = isUpper
          ? mix(innerLength, outerLength, outerShare) * (0.68 + random() * 0.42) * mix(1, 0.82, smoothstep(0.9, 1, across))
          : mix(innerLength, outerLength, outerShare) * (0.75 + random() * 0.4)
        const fan = clamp(across, -1, 1) * 0.75 + 0.14 + clump + (random() - 0.5) * 0.26
        const outward: Point = [Math.sin(fan), 0, Math.cos(fan)]
        const rise = isUpper ? 1 : -1
        const steps = 7
        const path: Point[] = [[root[0] * mirror, root[1], root[2]]]
        let [x, y, z] = root
        for (let step = 1; step <= steps; step++) {
          const along = step / steps
          const pitch = isUpper ? mix(-0.5, 1.05, Math.pow(along, 0.9)) : mix(0.35, 0.72, along)
          x += (outward[0] * Math.cos(pitch) * length) / steps
          z += (outward[2] * Math.cos(pitch) * length) / steps
          y += (rise * Math.sin(pitch) * length) / steps
          path.push([x * mirror, y, z])
        }
        hairs.push({ path, thickness: thickness * (0.85 + random() * 0.3), tone: random() * 0.4 })
      }
    }
    return hairs
  }

  function drawUpperLidLines() {
    const steps = 72
    return [-1, 1].map((mirror): FineHair => ({
      isLidLine: true,
      thickness: 0.0045,
      tone: 0,
      path: Array.from({ length: steps + 1 }, (_, step): Point => {
        const across = mix(-0.97, 1.0, step / steps)
        const [x, y, z] = lidPoint(across, upperLidEdge(across) - 0.006, eye.radius + 0.0035)
        return [x * mirror, y, z]
      }),
    }))
  }

  return () =>
    buildHairMesh([...(lashes.hasLidLine ? drawUpperLidLines() : []), ...growLashRow(true, lashes.upper), ...growLashRow(false, lashes.lower)])
}
