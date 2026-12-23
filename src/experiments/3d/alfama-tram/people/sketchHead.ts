import type { FigureCanvas, Finish, Influence, Ring } from './figureMesh'
import type { HairStyle, Look } from './look'
import { JOINT } from './physique'
import type { Physique } from './physique'

const PROFILE: readonly (readonly [height: number, side: number, front: number, back: number])[] = [
  [0, 0.12, 0.27, 0.04],
  [0.05, 0.2, 0.345, 0.12],
  [0.15, 0.265, 0.365, 0.24],
  [0.3, 0.308, 0.37, 0.35],
  [0.45, 0.328, 0.372, 0.41],
  [0.6, 0.33, 0.385, 0.435],
  [0.75, 0.315, 0.37, 0.425],
  [0.88, 0.25, 0.29, 0.34],
  [0.96, 0.15, 0.17, 0.215],
  [1, 0.05, 0.06, 0.07],
]

function headReach(height: number, angle: number) {
  const clamped = Math.min(Math.max(height, PROFILE[0][0]), 1)
  let upper = 1
  while (PROFILE[upper][0] < clamped) upper++
  const lower = PROFILE[upper - 1]
  const higher = PROFILE[upper]
  const share = (clamped - lower[0]) / (higher[0] - lower[0])
  const mix = (slot: 1 | 2 | 3) => lower[slot] + (higher[slot] - lower[slot]) * share
  const forward = Math.cos(angle)
  return { sideways: Math.sin(angle) * mix(1), outward: forward * mix(forward > 0 ? 2 : 3) }
}

const blend = (value: number, low: number, high: number) => {
  const share = Math.min(1, Math.max(0, (value - low) / (high - low)))
  return share * share * (3 - 2 * share)
}

interface ShellShape {
  edge: (turn: number) => number
  crown: number
  volume: (turn: number, share: number) => number
  levels: number
  segments: number
  tuck?: number
}

const hairline = (temple: number, nape: number, brow = 0.8) => (turn: number) =>
  brow + (temple - brow) * blend(turn, 0.55, 1.05) + (nape - temple) * blend(turn, 1.35, 2.1)

const HAIR: Record<HairStyle, ShellShape> = {
  cropped: { edge: hairline(0.55, 0.2), crown: 1.03, volume: () => 0.045, levels: 6, segments: 14 },
  short: { edge: hairline(0.42, 0.12, 0.78), crown: 1.075, volume: (turn, share) => 0.09 + 0.09 * share * (turn < 1 ? 1 : 0.5), levels: 6, segments: 14 },
  swept: { edge: hairline(0.46, 0.1, 0.84), crown: 1.1, volume: (turn, share) => 0.08 + 0.2 * share * (1 - blend(turn, 0.2, 1.8)), levels: 6, segments: 14 },
  bob: { edge: hairline(0.02, -0.08, 0.74), crown: 1.08, volume: (turn, share) => 0.13 + (1 - share) * 0.16 * blend(turn, 0.7, 1.4), levels: 7, segments: 16 },
  long: { edge: hairline(-0.35, -0.95, 0.8), crown: 1.07, volume: (turn, share) => 0.1 + (1 - share) * 0.1 * blend(turn, 0.7, 1.4), levels: 9, segments: 16 },
  bun: { edge: hairline(0.5, 0.14, 0.82), crown: 1.05, volume: () => 0.06, levels: 6, segments: 14 },
  ponytail: { edge: hairline(0.48, 0.12, 0.8), crown: 1.05, volume: () => 0.065, levels: 6, segments: 14 },
  pigtails: { edge: hairline(0.46, 0.12, 0.74), crown: 1.05, volume: () => 0.075, levels: 6, segments: 14 },
  curls: { edge: hairline(0.24, 0.02, 0.8), crown: 1.13, volume: (turn, share) => 0.2 + Math.sin(turn * 7 + share * 19) * 0.055, levels: 8, segments: 18 },
  afro: { edge: hairline(0.34, 0.1, 0.8), crown: 1.24, volume: (turn, share) => 0.42 + Math.sin(turn * 6 + share * 14) * 0.025, levels: 8, segments: 16 },
  receding: { edge: hairline(0.5, 0.16, 1.02), crown: 0.99, volume: (_turn, share) => 0.05 - share * 0.055, levels: 5, segments: 14 },
  shaved: { edge: hairline(0.6, 0.24, 0.84), crown: 1.008, volume: () => 0.014, levels: 5, segments: 14 },
}

function sketchShell(canvas: FigureCanvas, physique: Physique, shape: ShellShape, finish: Finish) {
  const { headHeight, chin } = physique
  const { edge, crown, volume, levels, segments, tuck = 0.96 } = shape
  const turnOf = (angle: number) => (angle > Math.PI ? Math.PI * 2 - angle : angle)
  canvas.solid.sculpt(levels + 1, segments, finish, (angle, level) => {
    const share = level / levels
    const turn = turnOf(angle)
    const from = edge(turn)
    const eased = Math.sin((share * Math.PI) / 2)
    const height = from + (crown - from) * eased
    const curtainHeight = Math.max(height / Math.max(1, crown), 0.36 * blend(turn, 0.7, 1.3))
    const { sideways, outward } = headReach(curtainHeight, angle)
    const isCrown = level === levels && crown > 0.9
    const swell = level === 0 ? tuck : isCrown ? 0.06 : 1 + volume(turn, share)
    return [sideways * swell * headHeight, chin + height * headHeight, outward * swell * headHeight]
  })
}

function tuckUnderHat(shape: ShellShape): ShellShape {
  return { ...shape, crown: 0.74, edge: turn => Math.min(shape.edge(turn), 0.72), volume: (turn, share) => shape.volume(turn, share) * (1 - share * 0.8), levels: 4 }
}

function sketchHair(canvas: FigureCanvas, physique: Physique, look: Look, joints: Finish['joints']) {
  const { style, color } = look.hair
  const { headHeight: unit, chin } = physique
  const finish: Finish = { joints, color }
  const isCovered = look.headwear?.kind === 'hijab' || look.headwear?.kind === 'turban' || look.headwear?.kind === 'headscarf'
  if (isCovered) return
  const flattened = look.headwear && (style === 'afro' || style === 'curls') ? HAIR.bob : HAIR[style]
  sketchShell(canvas, physique, look.headwear ? tuckUnderHat(flattened) : flattened, finish)
  if (style === 'bun') {
    const isHigh = !look.headwear && unit / physique.scale > 0.23
    canvas.solid.blob([0, chin + unit * (isHigh ? 1.04 : 0.62), -unit * (isHigh ? 0.2 : 0.56)], [unit * 0.19, unit * 0.17, unit * 0.18], finish, 8, 4)
  }
  if (style === 'ponytail') {
    canvas.solid.tube(
      [[0, chin + unit * 0.72, -unit * 0.42], [0, chin + unit * 0.7, -unit * 0.6], [0, chin + unit * 0.4, -unit * 0.7], [0, chin + unit * 0.05, -unit * 0.64], [0, chin - unit * 0.2, -unit * 0.6]],
      share => unit * (0.06 + Math.sin(Math.min(1, share * 1.15) * Math.PI) * 0.09),
      finish,
      7
    )
  }
  if (style === 'pigtails') {
    for (const sign of [1, -1]) {
      canvas.solid.tube(
        [[sign * unit * 0.32, chin + unit * 0.52, -unit * 0.12], [sign * unit * 0.48, chin + unit * 0.5, -unit * 0.14], [sign * unit * 0.52, chin + unit * 0.2, -unit * 0.12], [sign * unit * 0.48, chin - unit * 0.12, -unit * 0.1]],
        share => unit * (0.05 + Math.sin(Math.min(1, share * 1.1) * Math.PI) * 0.075),
        finish,
        6
      )
    }
  }
}

function sketchHeadwear(canvas: FigureCanvas, physique: Physique, look: Look, joints: Finish['joints']) {
  if (!look.headwear) return
  const { kind, ...cloth } = look.headwear
  const { headHeight: unit, chin, scale } = physique
  const finish: Finish = { joints, ...cloth }
  const band: Finish = { joints, color: cloth.trim ?? cloth.color }
  const ring = (height: number, reach: number, depth = 0): Ring => ({
    at: [0, chin + unit * height, unit * (depth - 0.025)],
    side: unit * reach * 0.86,
    front: unit * reach,
  })

  if (kind === 'strawHat' || kind === 'sunHat') {
    const brim = kind === 'sunHat' ? 0.92 : 0.72
    canvas.solid.loft(
      [ring(kind === 'sunHat' ? 0.6 : 0.7, brim), ring(0.74, brim * 0.8), ring(0.77, 0.45), ring(0.79, 0.44), ring(1.02, 0.41), ring(1.12, 0.36), ring(1.13, 0.2)],
      { ...finish, segments: 16, end: 'round' }
    )
    canvas.detail.loft([ring(0.77, 0.462), ring(0.87, 0.452)], { ...band, segments: 16 })
  }
  if (kind === 'cap' || kind === 'beanie' || kind === 'flatCap') {
    const isFlat = kind === 'flatCap'
    const base = kind === 'beanie' ? 0.62 : 0.72
    canvas.solid.loft(
      isFlat
        ? [ring(base, 0.43), ring(0.84, 0.53, 0.02), ring(0.95, 0.52, 0.04), ring(1.05, 0.34, 0)]
        : [ring(base, 0.445), ring(base + 0.12, 0.455), ring(0.92, 0.43), ring(1.04, 0.32), ring(1.1, 0.14)],
      { ...finish, segments: 14, end: 'round' }
    )
    if (kind === 'beanie') canvas.detail.loft([ring(0.6, 0.47), ring(0.74, 0.475)], { ...band, segments: 14 })
    else {
      const visorReach = isFlat ? 0.6 : 0.78
      canvas.solid.loft([ring(base - 0.03, visorReach), ring(base + 0.03, visorReach), ring(base + 0.07, 0.4)], {
        ...(isFlat ? finish : band),
        segments: 8,
        arc: [-0.95, 0.95],
      })
    }
  }
  if (kind === 'chefHat') {
    canvas.solid.loft([ring(0.74, 0.43), ring(0.98, 0.43), ring(1.08, 0.52), ring(1.24, 0.5), ring(1.32, 0.3)], {
      ...finish,
      segments: 14,
      end: 'round',
    })
  }
  if (kind === 'headscarf' || kind === 'hijab') {
    const isHijab = kind === 'hijab'
    sketchShell(
      canvas,
      physique,
      {
        edge: hairline(isHijab ? -0.02 : 0.1, isHijab ? -0.3 : -0.12, 0.82),
        crown: 1.05,
        volume: (_turn, share) => 0.09 + (1 - share) * 0.06,
        levels: 7,
        segments: 16,
        tuck: 1.04,
      },
      finish
    )
    canvas.solid.loft(
      isHijab
        ? [
            { at: [0, 1.36 * scale, 0], side: 0.15 * scale, front: 0.125 * scale },
            { at: [0, 1.44 * scale, 0.006 * scale], side: 0.095 * scale, front: 0.1 * scale },
            { at: [0, chin + unit * 0.02, 0.012 * scale], side: unit * 0.31, front: unit * 0.38 },
            { at: [0, chin + unit * 0.12, 0], side: unit * 0.35, front: unit * 0.33 },
          ]
        : [
            { at: [0, chin - unit * 0.1, unit * 0.3], side: unit * 0.07, front: unit * 0.06 },
            { at: [0, chin - unit * 0.01, unit * 0.26], side: unit * 0.1, front: unit * 0.12 },
            { at: [0, chin + unit * 0.08, unit * 0.1], side: unit * 0.27, front: unit * 0.18 },
          ],
      { ...finish, segments: 12, start: isHijab ? undefined : 'round' }
    )
  }
  if (kind === 'turban') {
    canvas.solid.loft([ring(0.6, 0.45), ring(0.72, 0.56), ring(0.88, 0.57), ring(1.04, 0.44), ring(1.12, 0.2)], {
      ...finish,
      segments: 16,
      end: 'round',
      swell: (angle, share) => 1 + Math.sin(angle * 3 + share * 9) * 0.05,
    })
  }
}

function sketchFace(canvas: FigureCanvas, physique: Physique, look: Look, joints: Influence) {
  const { headHeight: unit, chin } = physique
  const { detail } = canvas
  const at = (x: number, height: number, z: number) => [x * unit, chin + height * unit, z * unit] as const
  const skin: Finish = { joints, color: look.skin }
  detail.loft(
    [
      { at: at(0, 0.29, 0.355), side: 0.035 * unit, front: 0.035 * unit },
      { at: at(0, 0.325, 0.365), side: 0.055 * unit, front: 0.085 * unit },
      { at: at(0, 0.4, 0.355), side: 0.036 * unit, front: 0.062 * unit },
      { at: at(0, 0.52, 0.355), side: 0.022 * unit, front: 0.03 * unit },
    ],
    { ...skin, segments: 5, start: 'round' }
  )
  for (const sign of [1, -1]) {
    detail.blob(at(sign * 0.135, 0.475, 0.335), [0.052 * unit, 0.036 * unit, 0.03 * unit], { joints, color: '#f3ece2' }, 6, 1)
    detail.blob(at(sign * 0.132, 0.475, 0.352), [0.027 * unit, 0.034 * unit, 0.022 * unit], { joints, color: '#241812' }, 5, 1)
    detail.tube([at(sign * 0.07, 0.575, 0.375), at(sign * 0.14, 0.592, 0.36), at(sign * 0.205, 0.565, 0.315)], 0.014 * unit, { joints, color: look.brows }, 4)
    if (!look.headwear || !['hijab', 'headscarf'].includes(look.headwear.kind)) {
      detail.blob(at(sign * 0.335, 0.44, -0.03), [0.03 * unit, 0.085 * unit, 0.052 * unit], skin, 5, 2)
    }
    if (look.hasGlasses) {
      const lens = Array.from({ length: 8 }, (_, index) => {
        const angle = (index / 8) * Math.PI * 2
        return at(sign * 0.14 + Math.cos(angle) * 0.085, 0.475 + Math.sin(angle) * 0.07, 0.395 - Math.abs(Math.cos(angle) * sign > 0 ? Math.cos(angle) : 0) * 0.03)
      })
      detail.tube(lens, 0.011 * unit, { joints, color: '#2a211d' }, 4, true)
      detail.tube([at(sign * 0.22, 0.49, 0.36), at(sign * 0.33, 0.48, 0)], 0.01 * unit, { joints, color: '#2a211d' }, 4)
    }
  }
  if (look.hasGlasses) detail.tube([at(-0.06, 0.48, 0.4), at(0.06, 0.48, 0.4)], 0.01 * unit, { joints, color: '#2a211d' }, 4)
  detail.tube(
    [at(-0.085, 0.205, 0.345), at(-0.04, 0.185, 0.37), at(0.04, 0.185, 0.37), at(0.085, 0.205, 0.345)],
    share => unit * (0.012 + Math.sin(share * Math.PI) * 0.011),
    { joints, color: look.lips },
    5
  )
  if (look.beard) {
    const hair: Finish = { joints, color: look.hair.color }
    detail.tube([at(-0.11, 0.215, 0.345), at(0, 0.258, 0.392), at(0.11, 0.215, 0.345)], 0.028 * unit, hair, 5)
    if (look.beard === 'full') {
      detail.loft(
        [
          { at: at(0, -0.05, 0.06), side: 0.13 * unit, front: 0.22 * unit },
          { at: at(0, 0.03, 0.02), side: 0.225 * unit, front: 0.36 * unit },
          { at: at(0, 0.14, 0), side: 0.292 * unit, front: 0.382 * unit },
          { at: at(0, 0.2, 0), side: 0.31 * unit, front: 0.352 * unit },
          { at: at(0, 0.44, 0), side: 0.334 * unit, front: 0.2 * unit },
        ],
        { ...hair, segments: 12, arc: [-1.65, 1.65], start: 'round' }
      )
    }
  }
}

export function sketchHead(canvas: FigureCanvas, physique: Physique, look: Look) {
  const { headHeight, chin, scale, shoulder } = physique
  const joints: Influence = [[JOINT.head, 1]]
  const hanging = (_x: number, y: number): Influence => {
    const headShare = blend(y, shoulder, chin + 0.04 * scale)
    return [
      [JOINT.head, headShare],
      [JOINT.chest, 1 - headShare],
    ]
  }
  canvas.solid.loft(
    PROFILE.map(([height, side, front, back]) => ({
      at: [0, chin + height * headHeight, 0],
      side: side * headHeight,
      front: front * headHeight,
      back: back * headHeight,
    })),
    { segments: 12, joints, color: look.skin, start: 'round', end: 'round' }
  )
  sketchFace(canvas, physique, look, joints)
  sketchHair(canvas, physique, look, hanging)
  sketchHeadwear(canvas, physique, look, hanging)
}
