import type { Figure } from './figure'
import { POSE } from './figure'

const wander = (time: number, seed: number) => Math.sin(time * 0.71 + seed) * 0.6 + Math.sin(time * 0.37 + seed * 2.3) * 0.4

export function rest(figure: Figure, time: number, seed: number) {
  figure.relax()
  figure.poseRate = 6
  const { aim, physique } = figure
  const settle = Math.sin(time * 0.23 + seed) > 0 ? 1 : -1
  aim[POSE.lean] += Math.sin(time * 1.5 + seed) * 0.012
  aim[POSE.sideShift] = settle * 0.028 * physique.scale
  aim[POSE.hipRoll] = settle * -0.06
  aim[POSE.sway] = settle * 0.05
  aim[POSE.headYaw] = wander(time * 0.8, seed) * 0.42
  aim[POSE.headPitch] += wander(time * 0.6, seed + 4) * 0.08
}

export function lookTowards(figure: Figure, x: number, z: number, height = 0) {
  const { physique, heading } = figure
  const angle = Math.atan2(x - figure.x, z - figure.z)
  let turn = (angle - heading) % (Math.PI * 2)
  if (turn > Math.PI) turn -= Math.PI * 2
  if (turn < -Math.PI) turn += Math.PI * 2
  const limited = Math.min(1.1, Math.max(-1.1, turn))
  figure.aim[POSE.headYaw] = limited * 0.75
  figure.aim[POSE.twist] = limited * 0.25
  const gap = Math.max(0.6, Math.hypot(x - figure.x, z - figure.z))
  const eyes = figure.y + physique.chin + physique.headHeight * 0.5
  if (height !== 0) figure.aim[POSE.headPitch] = Math.min(0.7, Math.max(-0.5, Math.atan2(eyes - height, gap)))
}

export function talk(figure: Figure, time: number, seed: number) {
  const { scale, shoulderSpread } = figure.physique
  const beat = time * 2.6 + seed
  const style = Math.floor(seed + time * 0.19) % 4
  const pulse = Math.sin(beat) * 0.5 + Math.sin(beat * 1.7) * 0.5
  if (style === 0 || style === 2) {
    figure.holdHand('left', shoulderSpread + 0.05 + pulse * 0.05, (1.12 + pulse * 0.07) * scale, (0.3 + pulse * 0.04) * scale)
  }
  if (style === 1 || style === 2) {
    figure.holdHand('right', -shoulderSpread - 0.05 + pulse * 0.05, (1.14 - pulse * 0.08) * scale, (0.31 - pulse * 0.04) * scale)
  }
  if (style === 3) figure.holdHand('right', -shoulderSpread * 0.4, 1.3 * scale, 0.24 * scale)
  figure.aim[POSE.headPitch] += Math.sin(beat * 0.9) * 0.07
  figure.aim[POSE.lean] += 0.03
}

export function listen(figure: Figure, time: number, seed: number) {
  const { scale } = figure.physique
  const stance = Math.floor(seed * 7) % 4
  if (stance === 0) {
    figure.holdHand('left', 0.02 * scale, 1.1 * scale, 0.2 * scale)
    figure.holdHand('right', -0.03 * scale, 1.13 * scale, 0.23 * scale)
  }
  if (stance === 1) {
    figure.holdHand('left', 0.17 * scale, 0.98 * scale, 0.05 * scale)
  }
  figure.aim[POSE.headPitch] += Math.max(0, Math.sin(time * 0.9 + seed)) * Math.sin(time * 6) * 0.09
}

export function clap(figure: Figure, time: number, seed: number) {
  const { scale } = figure.physique
  const gap = (0.035 + Math.abs(Math.sin(time * 5.2 + seed * 0.1)) * 0.12) * scale
  figure.poseRate = 18
  figure.holdHand('left', gap, 1.2 * scale, 0.32 * scale)
  figure.holdHand('right', -gap, 1.2 * scale, 0.32 * scale)
}

export function lookAtPhone(figure: Figure) {
  const { scale } = figure.physique
  figure.holdHand('right', -0.05 * scale, 1.17 * scale, 0.3 * scale)
  figure.aim[POSE.headPitch] = 0.42
  figure.aim[POSE.headYaw] = -0.06
}

export function sitDown(figure: Figure, seat: number, time: number, seed: number) {
  figure.relax()
  figure.poseRate = 6
  figure.footing = 'seated'
  const { physique, aim } = figure
  aim[POSE.hipHeight] = seat + 0.085 * physique.girth ** 0.5
  figure.seatedReach = Math.min(0.4, 0.4 * physique.scale)
  figure.stagger = Math.sin(seed) * 0.05
  aim[POSE.lean] = 0.04 + physique.stoop + Math.sin(time * 1.4 + seed) * 0.012 + Math.sin(time * 0.17 + seed) * 0.06
  aim[POSE.headYaw] = wander(time * 0.7, seed) * 0.4
  aim[POSE.headPitch] = -0.02
  figure.holdHand('left', 0.11 * physique.scale, seat + 0.17 * physique.scale, 0.26 * physique.scale)
  figure.holdHand('right', -0.11 * physique.scale, seat + 0.17 * physique.scale, 0.25 * physique.scale)
}

export function sip(figure: Figure, time: number, seed: number) {
  const { scale } = figure.physique
  const cycle = (time * 0.09 + seed) % 1
  if (cycle < 0.16) {
    figure.holdHand('right', -0.03 * scale, figure.aim[POSE.hipHeight] + figure.physique.chin - figure.physique.hip - 0.03 * scale, 0.2 * scale)
    figure.aim[POSE.headPitch] = -0.12
    return true
  }
  return false
}
