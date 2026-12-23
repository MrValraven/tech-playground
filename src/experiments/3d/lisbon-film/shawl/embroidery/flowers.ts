import { randomBetween } from '../../../alfama-tram/random'
import type { Needle, Spot } from './needle'
import { spotBeside } from './needle'
import type { Silks } from './petals'
import { sewKnots, sewLeaf, sewPetal, sewStem } from './petals'

export const silks = {
  blush: ['#d9657c', '#f0a3a6', '#fbdccb'],
  rose: ['#b83a5c', '#dd6d84', '#f3a9ad'],
  cream: ['#e3b98a', '#f6e2c0', '#fff5e0'],
  gold: ['#b9781f', '#e2a83a', '#f8d57c'],
  leaf: ['#3e5a34', '#64804a', '#9aa863'],
  sage: ['#4c6b50', '#7d9a6c', '#b9c08a'],
} as const satisfies Record<string, Silks>

const FULL_TURN = Math.PI * 2

export function sewRose(needle: Needle, center: Spot, radius: number, turn: number, outer: Silks = silks.blush, inner: Silks = silks.rose) {
  const rings = [
    { count: 7, from: 0.34, reach: 0.68, width: 0.4, palette: outer, height: 0.6 },
    { count: 6, from: 0.2, reach: 0.56, width: 0.34, palette: outer, height: 0.75 },
    { count: 5, from: 0.1, reach: 0.42, width: 0.27, palette: inner, height: 0.88 },
    { count: 4, from: 0.02, reach: 0.28, width: 0.18, palette: inner, height: 1 },
  ]
  rings.forEach(({ count, from, reach, width, palette, height }, ring) => {
    for (let index = 0; index < count; index++) {
      const angle = turn + ((index + ring * 0.5) / count) * FULL_TURN + randomBetween(needle.random, -0.05, 0.05)
      sewPetal(needle, {
        base: spotBeside(center, angle, radius * from),
        angle,
        length: radius * reach,
        width: radius * width,
        silks: palette,
        waist: 0.45,
        notch: ring < 2 ? 0.07 : 0,
        height,
        curl: 0.1,
      })
    }
  })
  sewKnots(needle, center, radius * 0.1, [silks.gold[2], silks.gold[1]], radius * 0.028)
}

export function sewDaisy(needle: Needle, center: Spot, radius: number, turn: number, petals: Silks = silks.cream, petalCount = 13) {
  for (let index = 0; index < petalCount; index++) {
    const angle = turn + (index / petalCount) * FULL_TURN
    sewPetal(needle, {
      base: spotBeside(center, angle, radius * 0.24),
      angle,
      length: radius * 0.76 * randomBetween(needle.random, 0.93, 1.04),
      width: (radius * 2.1) / petalCount,
      silks: petals,
      waist: 0.4,
      height: 0.75,
    })
  }
  sewKnots(needle, center, radius * 0.27, [silks.gold[2], silks.gold[1], silks.gold[0]], radius * 0.05)
}

export function sewCarnation(needle: Needle, center: Spot, radius: number, facing: number, palette: Silks = silks.rose) {
  sewLeaf(needle, { base: spotBeside(center, facing + Math.PI, radius * 0.75), angle: facing, length: radius * 0.9, width: radius * 0.22, silks: silks.leaf })
  const layers = [
    { count: 7, opening: 1.18, reach: 1.08, palette: palette, height: 0.6 },
    { count: 6, opening: 0.92, reach: 0.84, palette: silks.blush, height: 0.78 },
    { count: 4, opening: 0.55, reach: 0.6, palette: palette, height: 0.95 },
  ]
  for (const { count, opening, reach, palette: petalSilks, height } of layers) {
    for (let index = 0; index < count; index++) {
      const share = count === 1 ? 0 : (index / (count - 1)) * 2 - 1
      sewPetal(needle, {
        base: spotBeside(center, facing + Math.PI, radius * 0.16),
        angle: facing + share * opening,
        length: radius * reach * (1 - Math.abs(share) * 0.12),
        width: radius * 0.27,
        silks: petalSilks,
        waist: 0.2,
        frill: 0.07,
        height,
      })
    }
  }
}

export function sewBud(needle: Needle, base: Spot, angle: number, length: number, palette: Silks) {
  for (const lean of [-0.42, 0.42, 0]) {
    sewPetal(needle, { base, angle: angle + lean, length: length * (lean === 0 ? 1 : 0.86), width: length * 0.24, silks: palette, waist: 0.35, height: lean === 0 ? 0.9 : 0.7 })
  }
  for (const lean of [-0.6, 0.6]) sewLeaf(needle, { base: spotBeside(base, angle + Math.PI, length * 0.12), angle: angle + lean, length: length * 0.52, width: length * 0.09, silks: silks.leaf })
}

export function sewStarflower(needle: Needle, center: Spot, radius: number, turn: number, palette: Silks) {
  for (let index = 0; index < 5; index++) {
    const angle = turn + (index / 5) * FULL_TURN
    sewPetal(needle, { base: spotBeside(center, angle, radius * 0.12), angle, length: radius * 0.88, width: radius * 0.38, silks: palette, waist: 0.3, notch: 0.12, height: 0.72 })
  }
  sewKnots(needle, center, radius * 0.2, palette === silks.gold ? [silks.cream[2]] : [silks.gold[1], silks.gold[2]], Math.max(0.0009, radius * 0.08))
}

export function sewSpray(needle: Needle, base: Spot, angle: number, length: number, color: string, berry: string, curl = 0.3) {
  const tip = spotBeside(spotBeside(base, angle, length), angle + Math.PI / 2, length * curl)
  const bend = spotBeside(base, angle, length * 0.6)
  sewStem(needle, [base, bend, tip], color, 0.0009)
  for (let index = 1; index <= 6; index++) {
    const share = index / 6.3
    const x = (1 - share) ** 2 * base[0] + 2 * share * (1 - share) * bend[0] + share * share * tip[0]
    const y = (1 - share) ** 2 * base[1] + 2 * share * (1 - share) * bend[1] + share * share * tip[1]
    for (const sign of [-1, 1]) {
      const end = spotBeside([x, y], angle + sign * 0.85 + curl * share, length * 0.17 * (1.15 - share * 0.7))
      needle.stitch([x, y], end, color, 0.6, 0.0007)
      needle.knot(end, 0.00175 * (1.15 - share * 0.4), berry)
    }
  }
  needle.knot(tip, 0.0019, berry)
}
