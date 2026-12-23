import { capsule, mix, smoothUnion } from '../sculpt/fieldMath'
import type { DistanceField, Point } from '../sculpt/fieldMath'

export const BODY_CENTRE_Z = -0.2

function legField(side: number, y: number, z: number) {
  const leg = capsule(side, y, z, [0.56, -6.7, -0.16], [0.68, -10, -0.08], 0.68, 0.56)
  const inseam = capsule(side, y, z, [0, -6.4, -0.12], [0, -10, -0.1], 0.72, 0.34)
  return smoothUnion(leg, inseam, 0.3)
}

interface WaistPlan {
  legs: DistanceField
  legsStart: number
  widestReach: number
}

const WAIST_PLAN: WaistPlan = { legs: legField, legsStart: -5, widestReach: 1.7 }

export function createWaist(neckAndTorsoField: DistanceField, { legs, legsStart, widestReach } = WAIST_PLAN) {
  function hipField(x: number, y: number, z: number) {
    const side = Math.abs(x)
    const torso = neckAndTorsoField(side, y, z)
    return y < legsStart ? smoothUnion(torso, legs(side, y, z), 0.3) : torso
  }

  function waistRadius(turn: number, height: number, offset: number) {
    let reach = widestReach
    for (let step = 0; step < 60; step++) {
      const gap = hipField(Math.sin(turn) * reach, height, BODY_CENTRE_Z + Math.cos(turn) * reach) - offset
      if (gap < 0.002) break
      reach -= gap * 0.7
    }
    return reach
  }

  function createWaistRing(height: number, offset: number) {
    const samples = 180
    const points = Array.from({ length: samples + 1 }, (_, step): Point => {
      const turn = (step / samples) * Math.PI * 2
      const reach = waistRadius(turn, height, offset)
      return [Math.sin(turn) * reach, height, BODY_CENTRE_Z + Math.cos(turn) * reach]
    })
    const lengths = [0]
    for (let step = 1; step <= samples; step++) {
      lengths.push(lengths[step - 1] + Math.hypot(points[step][0] - points[step - 1][0], points[step][2] - points[step - 1][2]))
    }
    const around = lengths[samples]
    const at = (distance: number): Point => {
      const wanted = ((distance % around) + around) % around
      let span = Math.floor((wanted / around) * samples)
      while (span > 0 && lengths[span] > wanted) span--
      while (span < samples - 1 && lengths[span + 1] < wanted) span++
      const share = (wanted - lengths[span]) / (lengths[span + 1] - lengths[span])
      return [mix(points[span][0], points[span + 1][0], share), height, mix(points[span][2], points[span + 1][2], share)]
    }
    return { around, at }
  }

  return { hipField, waistRadius, createWaistRing }
}

export type Waist = ReturnType<typeof createWaist>
