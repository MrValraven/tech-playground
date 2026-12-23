import { Matrix4 } from 'three'
import type { FigureCanvas, Finish, Influence, Triple } from './figureMesh'
import type { Cloth, Look } from './look'
import { JOINT } from './physique'
import type { Physique } from './physique'
import { torsoInfluence } from './sketchBody'

const CHEST: Influence = [[JOINT.chest, 1]]
const HELD: Influence = [[JOINT.held, 1]]
const SPARE: Influence = [[JOINT.spare, 1]]
const CANOPY: Influence = [[JOINT.canopy, 1]]

export const UMBRELLA_REACH = 0.56
export const CANE_LENGTH = 0.86
export const ROD_LENGTH = 2.7
export const WHEELCHAIR = { seat: 0.5, wheelRadius: 0.3, wheelSpread: 0.29, wheelDepth: -0.06 }

const circle = (count: number, place: (cosine: number, sine: number) => Triple) =>
  Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * Math.PI * 2
    return place(Math.cos(angle), Math.sin(angle))
  })

export function sketchUmbrella(canvas: FigureCanvas, cloth: Cloth, size: number) {
  const reach = UMBRELLA_REACH * size
  const top = 0.86 * size
  canvas.solid.loft(
    [
      { at: [0, top - 0.235 * size, 0], side: reach, front: reach },
      { at: [0, top - 0.12 * size, 0], side: reach * 0.83, front: reach * 0.83 },
      { at: [0, top - 0.035 * size, 0], side: reach * 0.48, front: reach * 0.48 },
      { at: [0, top, 0], side: reach * 0.06, front: reach * 0.06 },
    ],
    {
      segments: 16,
      joints: CANOPY,
      color: cloth.trim ? (_x, _y, _z, angle) => (Math.floor((angle / (Math.PI * 2)) * 8 + 0.01) % 2 === 0 ? cloth.color : cloth.trim!) : cloth.color,
      end: 'round',
      swell: (angle, share) => 1 - Math.abs(Math.sin(angle * 4)) * 0.075 * (1 - share),
    }
  )
  canvas.detail.tube([[0, -0.1, 0], [0, 0.4, 0], [0, top + 0.05, 0]], 0.009, { joints: CANOPY, color: '#3a2c24' }, 5)
}

export function sketchBag(canvas: FigureCanvas, physique: Physique, look: Look) {
  if (!look.bag) return
  const { kind, ...cloth } = look.bag
  const { scale, girth, shoulderSpread } = physique
  const strap: Finish = { joints: torsoInfluence(physique), color: cloth.trim ?? cloth.color }
  if (kind === 'backpack') {
    canvas.solid.loft(
      [
        { at: [0, 1.0 * scale, -0.185 * scale], side: 0.12 * scale, front: 0.07 * scale, back: 0.075 * scale },
        { at: [0, 1.06 * scale, -0.19 * scale], side: 0.148 * scale, front: 0.085 * scale, back: 0.1 * scale },
        { at: [0, 1.25 * scale, -0.185 * scale], side: 0.145 * scale, front: 0.085 * scale, back: 0.085 * scale },
        { at: [0, 1.4 * scale, -0.165 * scale], side: 0.1 * scale, front: 0.06 * scale, back: 0.05 * scale },
      ],
      { ...cloth, joints: CHEST, segments: 10, start: 'round', end: 'round' }
    )
    canvas.solid.loft(
      [
        { at: [0, 1.05 * scale, -0.27 * scale], side: 0.095 * scale, front: 0.04 * scale },
        { at: [0, 1.17 * scale, -0.265 * scale], side: 0.09 * scale, front: 0.035 * scale },
      ],
      { joints: CHEST, color: cloth.trim ?? cloth.color, segments: 8, start: 'round', end: 'round' }
    )
    for (const sign of [1, -1]) {
      const x = sign * shoulderSpread * 0.62
      canvas.detail.tube(
        [[x, 1.08 * scale, 0.1 * girth], [x, 1.24 * scale, 0.128 * girth], [x, 1.38 * scale, 0.085 * scale], [x, 1.425 * scale, 0], [x, 1.38 * scale, -0.11 * scale]],
        0.017 * scale,
        strap,
        5
      )
    }
    return
  }
  const side = shoulderSpread + 0.055 * scale
  const height = kind === 'crossbody' ? 0.86 * scale : 0.74 * scale
  const hangs: Influence = [
    [JOINT.hips, 0.65],
    [JOINT.chest, 0.35],
  ]
  if (kind === 'basket') {
    canvas.solid.loft(
      [
        { at: [side + 0.05 * scale, 0.72 * scale, 0.02], side: 0.075 * scale, front: 0.13 * scale },
        { at: [side + 0.05 * scale, 0.86 * scale, 0.02], side: 0.1 * scale, front: 0.17 * scale },
      ],
      { joints: hangs, color: '#b98a4e', trim: '#8b6231', fabric: 'knit', segments: 10, start: 'round' }
    )
    for (const [x, z, color] of [[0.02, 0.08, '#d8452e'], [0.07, 0, '#6f9a3c'], [0.03, -0.07, '#efc14a']] as const) {
      canvas.detail.blob([side + x * scale, 0.87 * scale, 0.02 + z * scale], [0.05 * scale, 0.045 * scale, 0.05 * scale], { joints: hangs, color }, 6, 3)
    }
    canvas.detail.tube(
      [[side + 0.05 * scale, 0.86 * scale, 0.17 * scale], [side + 0.03 * scale, 1.08 * scale, 0.07 * scale], [side + 0.03 * scale, 1.08 * scale, -0.05 * scale], [side + 0.05 * scale, 0.86 * scale, -0.13 * scale]],
      0.012 * scale,
      { joints: hangs, color: '#8b6231' },
      5
    )
    return
  }
  const depth = kind === 'tote' ? 0.15 : 0.11
  canvas.solid.loft(
    [
      { at: [side, height - 0.02 * scale, 0], side: 0.036 * scale, front: depth * scale },
      { at: [side, height + 0.12 * scale, 0], side: 0.045 * scale, front: depth * scale },
      { at: [side, height + (kind === 'tote' ? 0.3 : 0.2) * scale, 0], side: 0.022 * scale, front: depth * 0.98 * scale },
    ],
    { ...cloth, joints: hangs, segments: 8, start: 'round', end: 'round' }
  )
  const torsoWidth = Math.max(shoulderSpread * 1.06, 0.15 * girth)
  const coatRoom = (look.coat ? 0.03 : 0.012) * scale
  const againstTorso = (x: number, y: number, facing: 1 | -1): Triple => {
    const share = Math.min(1, Math.abs(x) / (torsoWidth + 0.02 * scale))
    const depth = (facing > 0 ? 0.108 * girth + (physique.isCurvy ? 0.022 * girth : 0) + physique.belly * 0.1 : 0.112 * girth) + coatRoom
    const taper = y > 1.32 * scale ? 1 - ((y - 1.32 * scale) / (0.13 * scale)) * 0.55 : 1
    return [x, y, facing * depth * Math.sqrt(1 - share * share * 0.94) * taper]
  }
  const bagTop = height + 0.18 * scale
  const acrossTorso = (facing: 1 | -1) =>
    [0, 0.2, 0.4, 0.6, 0.8, 0.95].map(share => {
      const x = side * 0.86 - share * (side * 0.86 + shoulderSpread * 0.5)
      return againstTorso(x, bagTop + 0.03 * scale + share * (1.415 * scale - bagTop), facing)
    })
  const strapTop: Triple[] =
    kind === 'tote'
      ? [[side, height + 0.29 * scale, 0.08 * scale], [side - 0.03 * scale, 1.3 * scale, 0.085 * scale], [shoulderSpread * 0.8, 1.455 * scale, 0], [side - 0.03 * scale, 1.3 * scale, -0.095 * scale], [side, height + 0.29 * scale, -0.08 * scale]]
      : [[side, bagTop, 0.08 * scale], ...acrossTorso(1), [-shoulderSpread * 0.52, 1.465 * scale, 0], ...acrossTorso(-1).reverse(), [side, bagTop, -0.08 * scale]]
  canvas.detail.tube(strapTop, 0.013 * scale, strap, 5)
}

export function sketchHeldItem(canvas: FigureCanvas, physique: Physique, look: Look) {
  if (!look.held) return
  const { scale, shoulder, upperArm, forearm, shoulderSpread } = physique
  const palmHeight = shoulder - upperArm - forearm - 0.09 * scale
  const x = -shoulderSpread + 0.012
  const inHand: Influence = [[JOINT.rightForearm, 1]]
  const upright = new Matrix4().makeRotationX(Math.PI / 2).setPosition(x, palmHeight, 0.02)
  const { detail } = canvas
  if (look.held === 'cup') {
    detail.loft(
      [
        { at: [0, -0.03, 0], side: 0.022, front: 0.022 },
        { at: [0, 0.045, 0], side: 0.036, front: 0.036 },
      ],
      { joints: inHand, color: '#f6f1e6', frame: upright, segments: 9, start: 'round' }
    )
    detail.loft(
      [
        { at: [0, 0.034, 0], side: 0.033, front: 0.033 },
        { at: [0, 0.035, 0], side: 0.004, front: 0.004 },
      ],
      { joints: inHand, color: '#3b2114', frame: upright, segments: 8, end: 'round' }
    )
  }
  if (look.held === 'phone' || look.held === 'camera') {
    const isPhone = look.held === 'phone'
    detail.box([0, 0.05, 0], isPhone ? [0.078, 0.155, 0.012] : [0.13, 0.085, 0.05], { joints: inHand, color: '#22262b', frame: upright })
    if (!isPhone) detail.loft([{ at: [0, 0.05, 0.02], side: 0.035, front: 0.035 }, { at: [0, 0.05, 0.08], side: 0.035, front: 0.035 }], { axis: 'z', joints: inHand, color: '#3a3f45', frame: upright, segments: 9, end: 'flat' })
  }
  if (look.held === 'tongs') detail.tube([[0, -0.06, 0], [0, 0.02, 0.1], [0, 0.03, 0.34]], 0.012, { joints: inHand, color: '#a9abad', frame: new Matrix4().makeRotationX(Math.PI / 2).setPosition(x, palmHeight, 0) }, 5)
  if (look.held === 'iceCream') {
    detail.loft([{ at: [0, -0.07, 0], side: 0.006, front: 0.006 }, { at: [0, 0.05, 0], side: 0.03, front: 0.03 }], { joints: inHand, color: '#d79a55', frame: upright, segments: 7, start: 'round' })
    detail.blob([0, 0.075, 0], [0.038, 0.04, 0.038], { joints: inHand, color: '#f6c9cf', frame: upright }, 7, 4)
  }
  if (look.held === 'flowers') {
    detail.loft([{ at: [0, -0.14, 0], side: 0.02, front: 0.02 }, { at: [0, 0.12, 0], side: 0.075, front: 0.075 }], { joints: inHand, color: '#e9e2cf', frame: upright, segments: 8, start: 'round' })
    const petals = ['#e0483e', '#f2b134', '#f4e9dc', '#d9628b', '#e0483e', '#f2b134']
    petals.forEach((color, index) => {
      const angle = (index / petals.length) * Math.PI * 2
      detail.blob([Math.cos(angle) * 0.05, 0.14 + (index % 2) * 0.02, Math.sin(angle) * 0.05], [0.036, 0.03, 0.036], { joints: inHand, color, frame: upright }, 6, 3)
    })
  }
}

export function sketchTray(canvas: FigureCanvas) {
  canvas.solid.loft([{ at: [0, 0, 0], side: 0.18, front: 0.18 }, { at: [0, 0.012, 0], side: 0.19, front: 0.19 }], { joints: HELD, color: '#8d8f90', segments: 14, start: 'round', end: 'flat' })
  for (const [x, z, color] of [[0.07, 0.04, '#f6f1e6'], [-0.06, 0.07, '#c8892f'], [-0.02, -0.08, '#f6f1e6']] as const) {
    canvas.detail.loft([{ at: [x, 0.012, z], side: 0.026, front: 0.026 }, { at: [x, 0.1, z], side: 0.034, front: 0.034 }], { joints: HELD, color, segments: 7, end: 'flat' })
  }
}

export function sketchCane(canvas: FigureCanvas) {
  const wood: Finish = { joints: HELD, color: '#5a3a24' }
  canvas.solid.tube([[0, -CANE_LENGTH, 0], [0, -0.4, 0], [0, 0, 0]], 0.014, wood, 5)
  canvas.detail.tube([[0, 0, -0.055], [0, 0.018, -0.02], [0, 0.018, 0.03], [0, 0, 0.07]], 0.016, wood, 5)
}

export function sketchFishingRod(canvas: FigureCanvas, waterDrop: number) {
  canvas.solid.tube([[0, 0, -0.35], [0, 0, 0.5], [0, 0.02, 1.5], [0, -0.06, ROD_LENGTH]], share => 0.016 - share * 0.011, { joints: HELD, color: '#31424a' }, 5)
  canvas.detail.blob([0, -0.05, 0.05], [0.03, 0.045, 0.045], { joints: HELD, color: '#8a2f24' }, 7, 3)
  canvas.detail.tube([[0, 0, 0], [0, -waterDrop, 0]], 0.0045, { joints: SPARE, color: '#e8edf0' }, 3)
  canvas.detail.blob([0, -waterDrop, 0], [0.05, 0.07, 0.05], { joints: SPARE, color: '#e0432f' }, 7, 4)
}

export function sketchGuitar(canvas: FigureCanvas, physique: Physique) {
  const { scale } = physique
  const frame = new Matrix4()
    .makeRotationZ(0.3)
    .premultiply(new Matrix4().makeRotationY(-0.18))
    .setPosition(-0.1 * scale, 1.13 * scale, 0.19 * scale + physique.belly * 0.12)
  const wood: Finish = { joints: CHEST, frame, color: '#c98238' }
  const outline = (angle: number) => {
    const taper = Math.max(0, Math.cos(angle)) ** 3
    return [Math.cos(angle) * 0.19 + taper * 0.06, Math.sin(angle) * 0.185] as const
  }
  const slices: [number, number][] = [
    [0.02, -0.045],
    [0.95, -0.045],
    [1, -0.03],
    [1, 0.03],
    [0.95, 0.045],
    [0.02, 0.046],
  ]
  canvas.solid.sculpt(slices.length, 18, { ...wood, color: (_x, _y, z) => (z > 0.19 * scale + physique.belly * 0.12 + 0.03 ? '#dda253' : '#8c4a20') }, (angle, level) => {
    const [reach, depth] = slices[level]
    const [x, y] = outline(angle)
    return [x * reach, y * reach, depth]
  })
  canvas.detail.sculpt(2, 12, { ...wood, color: '#2a1a12' }, (angle, level) => [Math.cos(angle) * 0.045 * (1 - level * 0.98) + 0.06, Math.sin(angle) * 0.045 * (1 - level * 0.98), 0.05])
  canvas.solid.box([0.42, 0, 0.036], [0.4, 0.046, 0.026], { ...wood, color: '#3c2417' })
  canvas.solid.box([0.66, 0, 0.03], [0.11, 0.11, 0.022], { ...wood, color: '#8c4a20' })
  canvas.detail.box([0.27, 0, 0.056], [0.76, 0.02, 0.003], { ...wood, color: '#e9dcc0' })
  canvas.detail.box([-0.09, 0, 0.054], [0.016, 0.09, 0.016], { ...wood, color: '#3c2417' })
}

export function sketchWheelchair(canvas: FigureCanvas, color: string) {
  const { seat, wheelRadius, wheelSpread } = WHEELCHAIR
  const metal: Finish = { joints: HELD, color }
  const dark: Finish = { joints: HELD, color: '#23272b' }
  canvas.solid.box([0, seat - 0.09, 0.02], [0.44, 0.045, 0.42], dark)
  canvas.solid.box([0, seat + 0.16, -0.2], [0.42, 0.4, 0.035], dark)
  for (const sign of [1, -1]) {
    const x = sign * 0.225
    canvas.detail.tube([[x, seat + 0.42, -0.3], [x, seat + 0.4, -0.22], [x, 0.3, -0.19], [x, 0.24, 0.1]], 0.014, metal, 5)
    canvas.detail.tube([[x, seat + 0.13, -0.19], [x, seat + 0.13, 0.12], [x, seat - 0.08, 0.24], [x * 0.7, 0.12, 0.4]], 0.014, metal, 5)
    canvas.detail.box([x * 0.55, 0.11, 0.44], [0.13, 0.018, 0.14], dark)
    canvas.detail.tube(circle(8, (cosine, sine) => [x, 0.075 + sine * 0.06, 0.25 + cosine * 0.06]), 0.016, dark, 4, true)
    const wheel: Finish = { joints: SPARE, color: '#23272b' }
    const place = (radius: number, offset: number) => (cosine: number, sine: number): Triple => [sign * (wheelSpread + offset), sine * radius, cosine * radius]
    canvas.solid.tube(circle(18, place(wheelRadius - 0.014, 0)), 0.016, wheel, 5, true)
    canvas.detail.tube(circle(14, place(wheelRadius - 0.05, 0.03)), 0.008, { joints: SPARE, color: '#c9ced2' }, 4, true)
    for (let spoke = 0; spoke < 8; spoke++) {
      const angle = (spoke / 8) * Math.PI * 2
      canvas.detail.tube([[sign * (wheelSpread + 0.02), 0, 0], place(wheelRadius - 0.02, 0)(Math.cos(angle), Math.sin(angle))], 0.004, { joints: SPARE, color: '#c9ced2' }, 3)
    }
  }
}

export function sketchLeash(canvas: FigureCanvas, color: string) {
  const steps = 7
  const path = Array.from({ length: steps }, (_, step): Triple => {
    const share = step / (steps - 1)
    return [share * 0.0001, -Math.sin(share * Math.PI) * 0.16, 0]
  })
  let vertex = 0
  canvas.detail.tube(
    path,
    0.009,
    {
      color,
      joints: () => {
        const share = Math.floor(vertex++ / 4) / (steps - 1)
        return [
          [JOINT.held, 1 - share],
          [JOINT.spare, share],
        ]
      },
    },
    4
  )
}

export function sketchBall(canvas: FigureCanvas) {
  const patches: Triple[] = [[0, 1, 0], [0, -1, 0]]
  for (let index = 0; index < 10; index++) {
    const angle = (index / 5) * Math.PI * 2 + (index >= 5 ? Math.PI / 5 : 0)
    patches.push([Math.cos(angle) * 0.894, index >= 5 ? -0.447 : 0.447, Math.sin(angle) * 0.894])
  }
  canvas.solid.blob([0, 0, 0], [0.13, 0.13, 0.13], {
    joints: [[JOINT.hips, 1]],
    color: (x, y, z) => {
      const length = Math.hypot(x, y, z) || 1
      return patches.some(patch => (patch[0] * x + patch[1] * y + patch[2] * z) / length > 0.9) ? '#1f2326' : '#f7f4ec'
    },
  }, 16, 10)
}
