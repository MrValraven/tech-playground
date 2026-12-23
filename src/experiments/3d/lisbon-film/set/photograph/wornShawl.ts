import type { FigureMesh, Influence, Triple } from '../../../alfama-tram/people/figureMesh'
import { JOINT } from '../../../alfama-tram/people/physique'
import type { Physique } from '../../../alfama-tram/people/physique'
import { between, mix, smooth } from '../terrace/shapeTools'

export const PRINTED_RED = '#ff0000'

const LEVELS = 116
const COLUMNS = 600
const THREAD = '#ffcdb6'
const ROSES = [
  [0.4, 0.3, 0.112],
  [0.5, 0.36, 0.129],
  [0.6, 0.3, 0.112],
  [0.44, 0.58, 0.112],
  [0.56, 0.58, 0.112],
  [0.5, 0.75, 0.103],
  [0.3, 0.46, 0.129],
  [0.7, 0.46, 0.129],
  [0.19, 0.42, 0.112],
  [0.81, 0.42, 0.112],
  [0.24, 0.7, 0.103],
  [0.76, 0.7, 0.103],
  [0.36, 0.76, 0.086],
  [0.64, 0.76, 0.086],
  [0.1, 0.5, 0.112],
  [0.9, 0.5, 0.112],
] as const
const FRONT_GAP = 0.42
const STRANDS = 132

function embroidered(around: number, share: number) {
  if ((share > 0.9 && share < 0.918) || (share > 0.945 && share < 0.952)) return THREAD
  if (share > 0.868 && share < 0.888 && Math.sin(around * 260) > 0.2) return THREAD
  for (const [centre, level, radius] of ROSES) {
    const x = (around - centre) * 3.2
    const y = share - level
    const reach = Math.hypot(x, y) / radius
    const angle = Math.atan2(y, x)
    const petals = 0.5 + 0.16 * Math.cos(angle * 5)
    if (reach < petals * 0.32) return PRINTED_RED
    if (reach < petals) return Math.cos(angle * 5) > -0.86 ? THREAD : PRINTED_RED
  }
  return PRINTED_RED
}

export function drapeShawl(mesh: FigureMesh, physique: Physique, flight: number) {
  const { scale, girth, shoulder, waist, shoulderSpread } = physique

  const influenceAt = (x: number, y: number): Influence => {
    const aside = smooth(Math.abs(x), shoulderSpread * 0.75, shoulderSpread * 1.5) * (1 - smooth(y, shoulder - 0.02, shoulder + 0.05))
    const arm = aside * 0.8
    const hipShare = (1 - smooth(y, waist - 0.12 * scale, waist + 0.1 * scale)) * (1 - arm)
    return [
      [JOINT.chest, 1 - arm - hipShare],
      [x > 0 ? JOINT.leftUpperArm : JOINT.rightUpperArm, arm],
      [JOINT.hips, hipShare],
    ]
  }

  const lengthAt = (angle: number) => {
    const behind = 0.5 - 0.5 * Math.cos(angle)
    return scale * mix(0.24, 0.66, behind ** 1.9)
  }

  const surface = (angle: number, share: number, lift: number): Triple => {
    const drop = share * lengthAt(angle)
    const level = drop / scale
    const side = between(level, [[0, 0.066], [0.022, 0.13], [0.042, 0.213], [0.085, 0.264], [0.25, 0.27], [0.45, 0.28], [0.66, 0.29]]) * scale
    const deep = between(level, [[0, 0.064], [0.03, 0.106], [0.08, 0.146], [0.2, 0.16], [0.35, 0.178], [0.66, 0.31]]) * girth
    const folds = 1 + smooth(share, 0.15, 0.9) * (0.06 * Math.sin(angle * 11 + 0.6 + share * 1.4) + 0.034 * Math.sin(angle * 19 + share * 3))
    const swing = share ** 2 * 0.1 * scale * flight
    return [Math.sin(angle) * (side * folds + lift) + swing, shoulder + 0.076 * scale - drop, Math.cos(angle) * (deep * folds + lift) - 0.012 * scale - swing * 0.6 * (Math.cos(angle) < 0 ? 1 : 0)]
  }

  const wrapped = (angle: number): [number, number] => {
    const travel = angle / Math.PI
    const isInside = travel > 1
    const share = isInside ? 2 - travel : travel
    return [FRONT_GAP + share * (Math.PI * 2 - FRONT_GAP * 2), isInside ? -0.004 : 0.002]
  }

  let stitch = PRINTED_RED as string
  mesh.sculpt(LEVELS, COLUMNS, { joints: influenceAt, color: () => stitch }, (angle, level) => {
    const [around, lift] = wrapped(angle)
    const share = 1 - level / (LEVELS - 1)
    stitch = embroidered((around - FRONT_GAP) / (Math.PI * 2 - FRONT_GAP * 2), share)
    return surface(around, share, lift)
  })
  for (let strand = 0; strand < STRANDS; strand++) {
    const around = FRONT_GAP + ((strand + 0.5) / STRANDS) * (Math.PI * 2 - FRONT_GAP * 2)
    const root = surface(around, 0.985, 0)
    const length = 0.125 * scale
    const path = [0, 0.35, 0.7, 1].map((share): Triple => [
      root[0] + share * (0.02 + 0.012 * Math.sin(strand * 2.3)) + share ** 2 * 0.045 * flight,
      root[1] - share * length,
      root[2] + Math.cos(around) * share * 0.012 + share * 0.008 * Math.sin(strand * 1.7) - share ** 2 * 0.02,
    ])
    mesh.tube(path, share => 0.0036 - share * 0.0014, { joints: influenceAt(root[0], root[1]), color: PRINTED_RED }, 3)
  }
}
