import { createLids } from './eyeShape'
import type { EyeShape, Lids } from './eyeShape'
import { bump, softCarve, softUnion, smoothstep } from './fieldMath'
import { createSkinFolds } from './skinFolds'
import type { SkinFold } from './skinFolds'
import type { DistanceField } from './fieldMath'
import { createHeadForm } from './headForm'
import type { HeadShape } from './headForm'
import { createLips } from './lipShape'
import type { MouthShape } from './lipShape'
import { createNose } from './noseShape'
import type { NoseShape } from './noseShape'
import { createRelief } from './relief'
import type { ReliefMap } from './relief'

export interface JawShape {
  narrowing: number
  startHeight: number
  endHeight: number
}

export interface CheekShape {
  fullness: number
  side: number
  height: number
  halfWidth: number
  halfHeight: number
}

export interface FaceShape {
  head: HeadShape
  mouthRelief: ReliefMap
  socketRelief: ReliefMap
  eye: EyeShape
  mouth: MouthShape
  nose: NoseShape
  jaw: JawShape
  cheek: CheekShape
  folds?: readonly SkinFold[]
}

const INNER_CORNER_SLOPE = { upper: 2.4, lower: 2 }

function createEyeOpening(eye: EyeShape, { lidAcross, lidMiddle, upperLidEdge, lowerLidEdge, creaseElevation }: Lids) {
  const { centreX, centreY, centreZ, radius, lidThickness, creaseDepth, creaseWidth, hoodFullness, shellBlend, lidTuck = 0 } = eye
  const shellRadius = radius + lidThickness
  const zone = { outer: centreX + 0.295, low: centreY - 0.35, high: centreY + 0.42 }

  function cutLids(surface: number, across: number, elevation: number, reach: number, offsetZ: number) {
    const upperEdge = upperLidEdge(across)
    const lowerEdge = lowerLidEdge(across)
    const pastInnerCorner = Math.max(-1 - across, 0)
    const rim = Math.max(
      elevation - upperEdge + INNER_CORNER_SLOPE.upper * pastInnerCorner,
      lowerEdge - elevation + INNER_CORNER_SLOPE.lower * pastInnerCorner,
    )
    const pastOuterCorner = (across - 1) * 0.9
    const opening = Math.max(rim, pastOuterCorner) * shellRadius * 0.8
    const cutter = Math.max(opening, -offsetZ, reach - shellRadius - 0.12)
    return Math.max(softCarve(surface, cutter, 0.013), radius + 0.002 - reach)
  }

  function lidRetreatAt(across: number, elevation: number, crease: number, reach: number) {
    if (lidTuck === 0 || reach > 0.38) return 0
    const beneathBrow = smoothstep(crease + 0.4, crease - 0.1, elevation) * smoothstep(-0.05, 0.22, elevation - lidMiddle(across))
    const betweenCorners = smoothstep(-0.95, 0.05, across) * smoothstep(1.15, 0.2, across)
    return lidTuck * beneathBrow * betweenCorners * smoothstep(0.38, 0.27, reach)
  }

  return function openEye(face: number, side: number, y: number, z: number) {
    if (side >= zone.outer || y <= zone.low || y >= zone.high) return face
    const offsetX = side - centreX
    const offsetY = y - centreY
    const offsetZ = z - centreZ
    const reach = Math.sqrt(offsetX * offsetX + offsetY * offsetY + offsetZ * offsetZ) + 1e-6
    if (reach > 0.4 || offsetZ < -0.12) return face
    const azimuth = Math.atan2(offsetX, offsetZ)
    const elevation = Math.asin(offsetY / reach)
    const across = lidAcross(azimuth)
    const crease = creaseElevation(across)
    const aboveMiddle = smoothstep(0, 0.1, elevation - lidMiddle(across))
    const creaseCut =
      creaseDepth * bump(elevation, crease, creaseWidth) * smoothstep(1.25, 0.7, across) * smoothstep(-1.0, -0.2, across) * aboveMiddle
    const hood = hoodFullness * bump(elevation, crease + 0.24, 0.16) * smoothstep(1.4, 0.4, Math.abs(across - 0.15))
    const tucked = face + lidRetreatAt(across, elevation, crease, reach)
    let surface = softUnion(tucked, (reach - shellRadius) * 0.95, shellBlend)
    surface += (creaseCut - hood) * smoothstep(0.38, 0.24, reach) * smoothstep(-0.11, 0.03, offsetZ)
    const ontoShell = Math.sqrt(Math.max(shellRadius * shellRadius - offsetX * offsetX - offsetY * offsetY, 1e-5))
    const isOutsideShell = reach > shellRadius
    const seenAcross = isOutsideShell ? lidAcross(Math.atan2(offsetX, ontoShell)) : across
    const seenElevation = isOutsideShell ? Math.asin(Math.min(Math.max(offsetY / shellRadius, -1), 1)) : elevation
    return cutLids(surface, seenAcross, seenElevation, reach, offsetZ)
  }
}

export function createFace({ head, mouthRelief: mouthReliefMap, socketRelief: socketReliefMap, eye, mouth, nose, jaw, cheek, folds = [] }: FaceShape) {
  const headForm = createHeadForm(head)
  const socketRelief = createRelief(socketReliefMap)
  const lids = createLids(eye)
  const openEye = createEyeOpening(eye, lids)
  const { mouthRelief, ...lips } = createLips(mouth, mouthReliefMap)
  const addNose = createNose(nose)
  const foldDepthAt = createSkinFolds(folds)

  const faceField: DistanceField = (side, y, z) => {
    const jawSide = side * (1 + jaw.narrowing * smoothstep(jaw.startHeight, jaw.endHeight, y))
    const face = headForm(jawSide, y, z)
    if (z < 0.35 || face > 0.5 || y < -1.3 || y > 0.5) return face
    const cheekFullness = cheek.fullness * bump(side, cheek.side, cheek.halfWidth) * bump(y, cheek.height, cheek.halfHeight)
    const relief = z > 0.4 ? mouthRelief(side, y) + (socketRelief(side, y) + cheekFullness) * smoothstep(0.4, 0.55, z) : 0
    const relieved = relief !== 0 ? headForm(jawSide, y, z - relief) : face
    return openEye(addNose(relieved, side, y, z) + (z > 0.45 ? foldDepthAt(side, y) : 0), side, y, z)
  }

  return { faceField, lids, lips }
}
