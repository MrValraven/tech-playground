import { Color } from 'three'
import type { RandomSource } from '../../../alfama-tram/random'
import { createRandom, randomBetween } from '../../../alfama-tram/random'

export type Spot = readonly [number, number]

const SILK = 0.00062
const TONES = 7

export interface Needle {
  random: RandomSource
  stitch: (from: Spot, to: Spot, color: string, height: number, width?: number) => void
  knot: (at: Spot, radius: number, color: string) => void
  shade: (outline: readonly Spot[], strength: number) => void
}

export const mixSpots = (from: Spot, to: Spot, share: number): Spot => [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share]

export const spotBeside = ([x, y]: Spot, angle: number, distance: number): Spot => [x + Math.cos(angle) * distance, y + Math.sin(angle) * distance]

function createTones() {
  const tones = new Map<string, string[]>()
  const paint = new Color()
  return (color: string, share: number) => {
    let shades = tones.get(color)
    if (!shades) {
      shades = Array.from({ length: TONES }, (_, index) => {
        const tone = 0.76 + (index / (TONES - 1)) * 0.36
        paint.set(color).multiplyScalar(tone)
        return `#${paint.getHexString()}`
      })
      tones.set(color, shades)
    }
    return shades[Math.min(TONES - 1, Math.floor(share * TONES))]
  }
}

export function createNeedle(color: CanvasRenderingContext2D, relief: CanvasRenderingContext2D): Needle {
  const random = createRandom(1896)
  const toneOf = createTones()
  color.lineCap = relief.lineCap = 'round'
  const draw = (context: CanvasRenderingContext2D, from: Spot, to: Spot, style: string, width: number) => {
    context.strokeStyle = style
    context.lineWidth = width
    context.beginPath()
    context.moveTo(from[0], from[1])
    context.lineTo(to[0], to[1])
    context.stroke()
  }
  const reliefOf = (height: number) => {
    const level = Math.round(Math.min(1, height) * 255)
    return `rgb(${level},255,0)`
  }

  return {
    random,
    stitch(from, to, paint, height, width = SILK) {
      const tone = random()
      draw(color, from, to, toneOf(paint, tone * 0.45), width)
      draw(color, from, to, toneOf(paint, 0.4 + tone * 0.6), width * 0.52)
      draw(relief, from, to, reliefOf(height * 0.55), width)
      draw(relief, from, to, reliefOf(height * (0.85 + tone * 0.15)), width * 0.5)
    },
    knot(at, radius, paint) {
      const tone = randomBetween(random, 0.3, 0.9)
      const nudged: Spot = [at[0] + radius * 0.05, at[1]]
      draw(color, at, nudged, toneOf(paint, tone * 0.3), radius * 2)
      draw(color, at, nudged, toneOf(paint, tone), radius * 1.4)
      draw(color, spotBeside(at, 3.8, radius * 0.25), spotBeside(at, 3.8, radius * 0.3), toneOf(paint, 0.95), radius * 0.7)
      for (const [share, height] of [
        [2, 0.45],
        [1.5, 0.7],
        [0.9, 0.95],
      ]) {
        draw(relief, at, nudged, reliefOf(height), radius * share)
      }
    },
    shade(outline, strength) {
      color.fillStyle = `rgba(52,2,8,${strength})`
      color.beginPath()
      outline.forEach(([x, y], index) => (index === 0 ? color.moveTo(x, y) : color.lineTo(x, y)))
      color.closePath()
      color.fill()
    },
  }
}
