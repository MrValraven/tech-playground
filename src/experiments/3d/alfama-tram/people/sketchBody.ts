import type { FigureCanvas, Influence, Ring } from './figureMesh'
import type { Look } from './look'
import { JOINT } from './physique'
import type { Physique } from './physique'

const smooth = (value: number, low: number, high: number) => {
  const share = Math.min(1, Math.max(0, (value - low) / (high - low)))
  return share * share * (3 - 2 * share)
}

const SIDES = [
  { sign: 1, upperArm: JOINT.leftUpperArm, forearm: JOINT.leftForearm, thigh: JOINT.leftThigh, shin: JOINT.leftShin, foot: JOINT.leftFoot },
  { sign: -1, upperArm: JOINT.rightUpperArm, forearm: JOINT.rightForearm, thigh: JOINT.rightThigh, shin: JOINT.rightShin, foot: JOINT.rightFoot },
] as const

export function torsoInfluence(physique: Physique) {
  return (_x: number, y: number): Influence => {
    const chestShare = smooth(y, physique.hip + 0.02 * physique.scale, physique.waist + 0.1 * physique.scale)
    return [
      [JOINT.hips, 1 - chestShare],
      [JOINT.chest, chestShare],
    ]
  }
}

function skirtInfluence(physique: Physique) {
  const { hip, knee, scale } = physique
  return (x: number, y: number): Influence => {
    const legShare = smooth(hip + 0.07 * scale - y, 0, 0.24 * scale)
    const leftShare = smooth(x, -0.12 * scale, 0.12 * scale)
    if (y > knee + 0.12 * scale) {
      return [
        [JOINT.hips, 1 - legShare],
        [JOINT.leftThigh, legShare * leftShare],
        [JOINT.rightThigh, legShare * (1 - leftShare)],
      ]
    }
    const shinShare = smooth(knee + 0.1 * scale - y, 0, 0.2 * scale) * 0.85
    return [
      [JOINT.leftThigh, leftShare * (1 - shinShare)],
      [JOINT.rightThigh, (1 - leftShare) * (1 - shinShare)],
      [JOINT.leftShin, leftShare * shinShare],
      [JOINT.rightShin, (1 - leftShare) * shinShare],
    ]
  }
}

function legInfluence(physique: Physique, thigh: number, shin: number) {
  const { hip, knee, scale } = physique
  return (_x: number, y: number): Influence => {
    if (y > knee + 0.1 * scale) {
      const thighShare = 1 - smooth(y, hip - 0.12 * scale, hip + 0.03 * scale) * 0.6
      return [
        [JOINT.hips, 1 - thighShare],
        [thigh, thighShare],
      ]
    }
    const shinShare = smooth(knee + 0.055 * scale - y, 0, 0.11 * scale)
    return [
      [thigh, 1 - shinShare],
      [shin, shinShare],
    ]
  }
}

function torsoRings(physique: Physique, padding: number, isLoose: boolean): Ring[] {
  const { scale, girth, belly, shoulderSpread, isCurvy } = physique
  const waistSide = isCurvy ? 0.12 : 0.136
  const hipSide = isCurvy ? 0.168 : 0.152
  const bust = isCurvy ? 0.026 : 0.004
  const level = (height: number, side: number, front: number, back: number, depth = 0): Ring => ({
    at: [0, height * scale, depth * scale],
    side: side + padding,
    front: front + padding,
    back: back + padding,
  })
  const settle = isLoose ? 0.014 : 0
  return [
    level(0.865, (hipSide + settle) * girth, 0.1 * girth + belly * 0.05, 0.112 * girth),
    level(0.95, hipSide * girth, 0.106 * girth + belly * 0.09, 0.116 * girth),
    level(1.05, (waistSide + settle * 1.6) * girth, 0.1 * girth + belly * 0.12, 0.09 * girth),
    level(1.16, (waistSide + 0.018 + settle) * girth, 0.104 * girth + belly * 0.07, 0.102 * girth),
    level(1.265, shoulderSpread * 1.02, (0.108 + bust) * girth, 0.112 * girth),
    level(1.345, shoulderSpread * 1.06, (0.092 + bust * 0.3) * girth, 0.108 * girth),
    level(1.4, shoulderSpread * 0.92, 0.068 * girth, 0.082 * girth, -0.008),
    level(1.437, shoulderSpread * 0.6, 0.05 * scale, 0.062 * scale, -0.012),
    level(1.458, 0.058 * scale, 0.045 * scale, 0.05 * scale, -0.012),
  ]
}

function sketchTorso(canvas: FigureCanvas, physique: Physique, look: Look) {
  const { scale, girth } = physique
  const joints = torsoInfluence(physique)
  canvas.solid.loft(torsoRings(physique, 0, look.top.isLoose), {
    segments: 12,
    joints,
    color: look.top.color,
    trim: look.top.trim,
    fabric: look.top.fabric,
    end: 'round',
  })
  if (look.coat) {
    const { coat } = look
    canvas.solid.loft(torsoRings(physique, 0.02 * scale, true).slice(0, 8), {
      segments: 14,
      joints,
      color: coat.color,
      trim: coat.trim,
      fabric: coat.fabric,
      arc: [0.24, Math.PI * 2 - 0.24],
    })
    const hem = coat.hem * scale
    canvas.solid.loft(
      [
        { at: [0, hem, 0], side: 0.215 * girth, front: 0.16 * girth, back: 0.18 * girth },
        { at: [0, (hem + 0.86 * scale) / 2, 0], side: 0.2 * girth, front: 0.145 * girth, back: 0.16 * girth },
        { at: [0, 0.875 * scale, 0], side: 0.185 * girth, front: 0.128 * girth, back: 0.14 * girth },
        { at: [0, 0.96 * scale, 0], side: 0.176 * girth, front: 0.124 * girth, back: 0.134 * girth },
      ],
      {
        segments: 14,
        joints: skirtInfluence(physique),
        color: coat.color,
        trim: coat.trim,
        fabric: coat.fabric,
        arc: [0.2, Math.PI * 2 - 0.2],
      }
    )
  }
  canvas.solid.loft(
    [
      { at: [0, 0.785 * scale, 0], side: 0.07 * girth, front: 0.05 * girth, back: 0.06 * girth },
      { at: [0, 0.815 * scale, 0], side: 0.135 * girth, front: 0.085 * girth, back: 0.105 * girth },
      { at: [0, 0.9 * scale, 0], side: 0.156 * girth, front: 0.098 * girth, back: 0.112 * girth },
    ],
    { segments: 10, joints: [[JOINT.hips, 1]], color: look.lower.color, trim: look.lower.trim, fabric: look.lower.fabric, start: 'round' }
  )
}

function sketchCollar(canvas: FigureCanvas, physique: Physique, look: Look) {
  const { scale } = physique
  const joints: Influence = [[JOINT.chest, 1]]
  canvas.detail.loft(
    [
      { at: [0, 1.4 * scale, 0.008 * scale], side: 0.052 * scale, front: 0.048 * scale, back: 0.05 * scale },
      { at: [0, 1.452 * scale, -0.004 * scale], side: 0.049 * scale, front: 0.047 * scale, back: 0.045 * scale },
      { at: [0, physique.chin + physique.headHeight * 0.2, 0.004 * scale], side: 0.046 * scale, front: 0.03 * scale, back: 0.05 * scale },
    ],
    {
      segments: 8,
      joints: (_x, y) => {
        const headShare = smooth(y, 1.42 * scale, physique.chin + 0.03 * scale)
        return [
          [JOINT.chest, 1 - headShare],
          [JOINT.head, headShare],
        ]
      },
      color: look.skin,
    }
  )
  if (!look.scarf) return
  const wrap = Array.from({ length: 10 }, (_, index) => {
    const angle = (index / 10) * Math.PI * 2
    return [Math.sin(angle) * 0.075 * scale, (1.462 - Math.cos(angle) * 0.014) * scale, Math.cos(angle) * 0.072 * scale] as const
  })
  canvas.detail.tube(wrap, 0.034 * scale, { joints, ...look.scarf }, 6, true)
  canvas.detail.loft(
    [
      { at: [0.05 * scale, 1.16 * scale, 0.142 * scale + physique.belly * 0.05], side: 0.04 * scale, front: 0.01 * scale },
      { at: [0.045 * scale, 1.32 * scale, 0.132 * scale], side: 0.034 * scale, front: 0.012 * scale },
      { at: [0.03 * scale, 1.45 * scale, 0.085 * scale], side: 0.024 * scale, front: 0.014 * scale },
    ],
    { segments: 6, joints, ...look.scarf, start: 'round' }
  )
}

function sketchArms(canvas: FigureCanvas, physique: Physique, look: Look) {
  const { scale, shoulder, shoulderSpread } = physique
  const thickness = scale * (0.72 + 0.28 * (physique.girth / scale)) * (physique.isCurvy ? 0.92 : 1)
  const elbow = shoulder - physique.upperArm
  const wrist = elbow - physique.forearm
  const sleeve = look.coat ?? look.top
  const hasLongSleeves = look.coat !== undefined || look.top.sleeves === 'long'
  const cuff = hasLongSleeves ? wrist + 0.012 * scale : elbow + (look.top.sleeves === 'none' ? 0.2 : 0.08) * scale
  const padding = look.coat ? 0.012 * scale : 0

  for (const { sign, upperArm, forearm } of SIDES) {
    const x = sign * shoulderSpread
    const joints = (_x: number, y: number): Influence => {
      if (y > shoulder - 0.05 * scale) {
        const armShare = 1 - smooth(y, shoulder - 0.05 * scale, shoulder + 0.05 * scale) * 0.75
        return [
          [JOINT.chest, 1 - armShare],
          [upperArm, armShare],
        ]
      }
      const forearmShare = smooth(elbow + 0.045 * scale - y, 0, 0.09 * scale)
      return [
        [upperArm, 1 - forearmShare],
        [forearm, forearmShare],
      ]
    }
    const limb = (height: number, radius: number, pad: number, inward = 0): Ring => ({
      at: [x - sign * inward * scale, height, 0],
      side: radius * thickness + pad,
      front: radius * thickness * 1.06 + pad,
    })
    const cap = [
      limb(shoulder - 0.05 * scale, 0.054, padding),
      limb(shoulder + 0.006 * scale, 0.05, padding * 0.8, 0.014),
      limb(shoulder + 0.036 * scale, 0.031, padding * 0.5, 0.042),
    ]
    const sleeveRings = hasLongSleeves
      ? [
          limb(cuff, 0.034, padding),
          limb(elbow - 0.03 * scale, 0.043, padding),
          limb(elbow + 0.035 * scale, 0.045, padding),
          ...cap,
        ]
      : look.top.sleeves === 'short'
        ? [limb(cuff, 0.058, 0.004 * scale), limb(cuff + 0.08 * scale, 0.055, 0.003 * scale), ...cap]
        : [limb(shoulder - 0.05 * scale, 0.04, 0, 0.02), limb(shoulder + 0.02 * scale, 0.038, 0, 0.026)]
    canvas.solid.loft(sleeveRings, {
      segments: 7,
      joints,
      color: look.top.sleeves === 'none' && !look.coat ? look.skin : sleeve.color,
      trim: sleeve.trim,
      fabric: look.top.sleeves === 'none' && !look.coat ? 'plain' : sleeve.fabric,
      end: 'round',
    })
    if (!hasLongSleeves) {
      canvas.solid.loft(
        [
          limb(wrist, 0.025, 0),
          limb(elbow - 0.07 * scale, 0.036, 0),
          limb(elbow - 0.02 * scale, 0.036, 0),
          limb(elbow + 0.04 * scale, 0.037, 0),
          limb(elbow + 0.15 * scale, 0.044, 0),
          ...(look.top.sleeves === 'none' ? [limb(shoulder + 0.012 * scale, 0.045, 0, 0.012)] : []),
        ],
        { segments: 7, joints, color: look.skin }
      )
    }
    const palm = (drop: number, side: number, front: number, curl: number): Ring => ({
      at: [x - sign * curl * scale, wrist - drop * scale, 0.004 * scale],
      side: side * scale,
      front: front * scale,
    })
    const hand: Influence = [[forearm, 1]]
    canvas.detail.loft(
      [palm(0.158, 0.008, 0.015, 0.03), palm(0.128, 0.013, 0.03, 0.02), palm(0.088, 0.017, 0.037, 0.006), palm(0.045, 0.019, 0.034, 0), palm(-0.012, 0.021, 0.022, 0)],
      { segments: 6, joints: hand, color: look.skin, start: 'round' }
    )
    canvas.detail.loft(
      [
        { at: [x - sign * 0.022 * scale, wrist - 0.092 * scale, 0.045 * scale], side: 0.008 * scale, front: 0.009 * scale },
        { at: [x - sign * 0.012 * scale, wrist - 0.06 * scale, 0.043 * scale], side: 0.011 * scale, front: 0.012 * scale },
        { at: [x, wrist - 0.026 * scale, 0.02 * scale], side: 0.012 * scale, front: 0.013 * scale },
      ],
      { segments: 4, joints: hand, color: look.skin, start: 'round' }
    )
  }
}

function sketchLegs(canvas: FigureCanvas, physique: Physique, look: Look) {
  const { scale, knee, ankle, hipSpread, isCurvy } = physique
  const thickness = scale * (0.7 + 0.3 * (physique.girth / scale))
  const isSkirt = look.lower.kind === 'skirt'
  const hem = look.lower.hem * scale
  for (const { sign, thigh, shin, foot } of SIDES) {
    const x = sign * hipSpread
    const joints = legInfluence(physique, thigh, shin)
    const limb = (height: number, side: number, front: number, back: number): Ring => ({
      at: [x, height, 0],
      side: side * thickness,
      front: front * thickness,
      back: back * thickness,
    })
    if (!isSkirt) {
      const flare = look.top.isLoose ? 0.01 : 0
      const upper = [
        limb(0.7 * scale, 0.073 + flare, 0.078 + flare, 0.084),
        limb(0.81 * scale, isCurvy ? 0.086 : 0.08, 0.088, 0.1),
        limb(0.92 * scale, 0.07, 0.086, 0.1),
      ]
      const rings =
        look.lower.kind === 'trousers'
          ? [
              limb(hem, 0.047 + flare, 0.05 + flare, 0.05 + flare),
              limb(0.28 * scale, 0.05 + flare, 0.05 + flare, 0.06 + flare),
              limb(knee - 0.045 * scale, 0.054 + flare, 0.056 + flare, 0.056 + flare),
              limb(knee + 0.045 * scale, 0.058 + flare, 0.062 + flare, 0.058 + flare),
              ...upper,
            ]
          : [limb(hem, 0.079, 0.084, 0.084), ...upper]
      canvas.solid.loft(rings, {
        segments: 8,
        joints,
        color: look.lower.color,
        trim: look.lower.trim,
        fabric: look.lower.fabric,
      })
    }
    if (look.lower.kind !== 'trousers') {
      const bareTop = isSkirt ? Math.min(hem + 0.12 * scale, 0.72 * scale) : hem + 0.04 * scale
      const bare = [
        limb(0.09 * scale, 0.03, 0.032, 0.036),
        limb(0.19 * scale, 0.035, 0.036, 0.044),
        limb(0.33 * scale, 0.045, 0.042, 0.06),
        limb(knee - 0.04 * scale, 0.043, 0.046, 0.05),
        limb(knee + 0.045 * scale, 0.049, 0.054, 0.05),
        limb(0.62 * scale, 0.062, 0.066, 0.066),
      ].filter(({ at }) => at[1] < bareTop)
      if (bare.length > 1) canvas.solid.loft(bare, { segments: 7, joints, color: look.skin })
    }
    const sole = 0.022 * scale
    const step = (z: number, side: number, top: number, bottom: number): Ring => ({
      at: [x + sign * z * 0.09 * scale, 0.04 * scale, z * scale],
      side: side * scale,
      front: top * scale,
      back: bottom * scale,
    })
    canvas.detail.loft(
      [
        step(-0.078, 0.02, 0.026, 0.034),
        step(-0.052, 0.036, 0.055, 0.04),
        step(0.005, 0.04, 0.062, 0.04),
        step(0.07, 0.044, 0.036, 0.04),
        step(0.135, 0.045, 0.02, 0.04),
        step(0.18, 0.03, 0.006, 0.037),
      ],
      {
        axis: 'z',
        segments: 6,
        joints: [[foot, 1]],
        color: (_x, y) => (y < sole ? look.shoes.sole : look.shoes.color),
        start: 'round',
        end: 'round',
      }
    )
    canvas.detail.loft(
      [
        { at: [x, ankle - 0.02 * scale, -0.012 * scale], side: 0.036 * scale, front: 0.04 * scale },
        { at: [x, ankle + 0.075 * scale, -0.002 * scale], side: 0.033 * scale, front: 0.036 * scale },
      ],
      { segments: 6, joints: [[foot, 1]], color: look.lower.kind === 'trousers' ? look.shoes.color : look.skin }
    )
  }
}

function sketchSkirt(canvas: FigureCanvas, physique: Physique, look: Look) {
  if (look.lower.kind !== 'skirt') return
  const { scale, girth, belly } = physique
  const hem = look.lower.hem * scale
  const top = 1.06 * scale
  const flare = 0.21 + (0.8 - look.lower.hem) * 0.11
  const between = (share: number) => hem + (0.86 * scale - hem) * share
  const spread = (share: number) => flare + (0.182 - flare) * share
  const drape = (share: number): Ring => ({
    at: [0, between(share), 0],
    side: spread(share) * girth,
    front: spread(share) * girth * 0.84 + belly * 0.05 * share,
    back: spread(share) * girth * 0.9,
  })
  canvas.solid.loft(
    [
      drape(0),
      drape(0.33),
      drape(0.68),
      drape(1),
      { at: [0, 0.96 * scale, 0], side: 0.166 * girth, front: 0.112 * girth + belly * 0.09, back: 0.126 * girth },
      { at: [0, top, 0], side: (physique.isCurvy ? 0.126 : 0.142) * girth, front: 0.104 * girth + belly * 0.12, back: 0.096 * girth },
    ],
    {
      segments: 16,
      joints: skirtInfluence(physique),
      color: look.lower.color,
      trim: look.lower.trim,
      fabric: look.lower.fabric,
      swell: (angle, share) => 1 + Math.cos(angle * 8) * 0.05 * Math.max(0, 1 - share * 1.5),
    }
  )
}

function sketchApron(canvas: FigureCanvas, physique: Physique, look: Look) {
  if (!look.apron) return
  const { scale, girth, belly } = physique
  const isOverSkirt = look.lower.kind === 'skirt'
  const reach = (height: number, side: number, front: number, isSkirtLevel = false): Ring => ({
    at: [0, height * scale, 0],
    side: (side + (isOverSkirt && isSkirtLevel ? 0.034 : 0)) * girth,
    front: (front + (isOverSkirt && isSkirtLevel ? 0.04 : 0)) * girth + belly * 0.12,
  })
  canvas.detail.loft(
    [reach(0.52, 0.215, 0.158, true), reach(0.7, 0.2, 0.15, true), reach(0.86, 0.19, 0.135, true), reach(0.97, 0.18, 0.126), reach(1.06, 0.155, 0.12)],
    { segments: 8, joints: skirtInfluence(physique), color: look.apron, arc: [-1.15, 1.15] }
  )
  canvas.detail.loft([reach(1.05, 0.156, 0.122), reach(1.17, 0.166, 0.13), reach(1.29, 0.172, 0.146), reach(1.36, 0.165, 0.118)], {
    segments: 6,
    joints: torsoInfluence(physique),
    color: look.apron,
    arc: [-0.72, 0.72],
  })
}

export function sketchBody(canvas: FigureCanvas, physique: Physique, look: Look) {
  sketchTorso(canvas, physique, look)
  sketchCollar(canvas, physique, look)
  sketchArms(canvas, physique, look)
  sketchLegs(canvas, physique, look)
  sketchSkirt(canvas, physique, look)
  sketchApron(canvas, physique, look)
}
