import { Color } from 'three'
import type { Random } from './random'

export type Rgb = readonly [number, number, number]

export function rgb(hex: string): Rgb {
  const colour = new Color(hex)
  return [colour.r, colour.g, colour.b]
}

export function mixRgb(from: Rgb, to: Rgb, share: number): Rgb {
  return [
    from[0] + (to[0] - from[0]) * share,
    from[1] + (to[1] - from[1]) * share,
    from[2] + (to[2] - from[2]) * share,
  ]
}

export function varyRgb(colour: Rgb, random: Random, spread: number): Rgb {
  const lightness = 1 + random.around(0, spread)
  return [
    colour[0] * lightness * (1 + random.around(0, spread * 0.35)),
    colour[1] * lightness * (1 + random.around(0, spread * 0.35)),
    colour[2] * lightness * (1 + random.around(0, spread * 0.35)),
  ]
}
