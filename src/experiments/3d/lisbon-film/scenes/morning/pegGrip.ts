import { Vector3 } from 'three'
import { eased, mix } from '../../screenplay/easing'
import type { FilmWorld } from '../../stage/filmWorld'

const JERKS = [
  { at: 0.55, slippedAfter: 0.2, gust: 1.4 },
  { at: 1.2, slippedAfter: 0.6, gust: 2.6 },
  { at: 1.85, slippedAfter: 0.99, gust: 4 },
]
const JERK_SECONDS = 0.11

const pinched = new Vector3()

function slippedAt(seconds: number) {
  let slipped = 0
  for (const { at, slippedAfter } of JERKS) slipped = mix(slipped, slippedAfter, eased(seconds, at, at + JERK_SECONDS))
  return slipped
}

function gustAt(seconds: number) {
  let gust = 0
  for (const { at, gust: strength } of JERKS) gust += strength * (eased(seconds, at - 0.3, at) - eased(seconds, at + 0.08, at + 0.5))
  return gust
}

export function strainThePeg({ terrace, shawl }: FilmWorld, seconds: number, popsAt: number) {
  const isLoose = seconds > popsAt
  const slipped = isLoose ? 1 : slippedAt(seconds)
  terrace.slipPeg('right', 0)
  terrace.pegSpot('right', pinched)
  pinched.y += slipped * 0.003
  pinched.x -= slipped * 0.003
  terrace.slipPeg('right', slipped)
  if (isLoose) shawl.release('right')
  else shawl.holdCorner('right', pinched)
  const rising = eased(seconds, -0.2, 2.2)
  shawl.setWind(mix(-0.25, -3.6, rising) - gustAt(seconds), mix(0, 0.6, rising), mix(-0.12, -1.2, rising))
}
