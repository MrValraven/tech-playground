import { mix, smoothstep } from '../../../../../components/portrait/sculpt/fieldMath'

export const COLLAR = {
  halfLength: 2.5,
  tipAt: 1.86,
  napeWidth: 0.56,
  tipWidth: 0.86,
  standHeight: 0.2,
  rollHeight: 0.03,
  seamShare: 0.86,
} as const

export function collarWidth(along: number) {
  const reach = Math.abs(along)
  if (reach > COLLAR.tipAt) return (COLLAR.tipWidth * (COLLAR.halfLength - reach)) / (COLLAR.halfLength - COLLAR.tipAt)
  const share = reach / COLLAR.tipAt
  return mix(COLLAR.napeWidth, COLLAR.tipWidth, share * share)
}

export function standHeight(along: number) {
  const napeRise = 0.13 * Math.exp(-((along / 0.5) ** 2))
  return napeRise + COLLAR.rollHeight + (COLLAR.standHeight - COLLAR.rollHeight) * (1 - smoothstep(0.85, 2, Math.abs(along)))
}
