import { smoothOutline } from './printCanvas'
import type { Spot } from './printCanvas'

type Chance = () => number

export function frondOutline(chance: Chance, lobes: number, breadth: number) {
  const spots: Spot[] = []
  const bend = (chance() - 0.5) * 0.7
  const stemAt = (share: number): Spot => [bend * (share * share - 0.3), 1 - share * 2]
  const lobeSpots = (side: number, index: number): Spot[] => {
    const share = 0.14 + (0.78 * (index + 0.5)) / lobes
    const [stemX, stemY] = stemAt(share)
    const length = breadth * (0.55 + 0.6 * Math.sin(Math.PI * (0.18 + share * 0.74))) * (0.86 + chance() * 0.3)
    const rise = 0.2 + 0.34 * share
    const thick = (0.78 / lobes) * (0.62 + chance() * 0.14)
    const tipX = stemX + side * length
    const tipY = stemY - rise * length
    const neck = stemX + side * 0.075
    return [
      [neck, stemY + thick * 0.9],
      [stemX + side * length * 0.55, stemY - rise * length * 0.4 + thick],
      [tipX, tipY + thick * 0.75],
      [tipX + side * thick * 0.55, tipY - thick * 0.25],
      [tipX - side * thick * 0.3, tipY - thick * 0.95],
      [stemX + side * length * 0.45, stemY - rise * length * 0.5 - thick * 0.8],
      [neck, stemY - thick * 0.72],
    ]
  }
  const [footX, footY] = stemAt(0)
  spots.push([footX - 0.05, footY])
  for (let index = 0; index < lobes; index++) spots.push(...lobeSpots(-1, index))
  const [headX, headY] = stemAt(1)
  spots.push([headX - 0.1, headY + 0.1], [headX, headY - 0.12], [headX + 0.1, headY + 0.1])
  for (let index = lobes - 1; index >= 0; index--) spots.push(...lobeSpots(1, index).reverse())
  spots.push([footX + 0.05, footY])
  return smoothOutline(spots, 0.95)
}

export function leafOutline(chance: Chance, breadth: number) {
  const lean = (chance() - 0.5) * 0.3
  return smoothOutline(
    [
      [0, 1],
      [-breadth * 0.62, 0.55],
      [-breadth, 0],
      [-breadth * 0.66 + lean * 0.6, -0.55],
      [lean, -1.02],
      [breadth * 0.58 + lean * 0.6, -0.5],
      [breadth * 1.06, 0.06],
      [breadth * 0.6, 0.6],
    ],
    0.9,
  )
}

export function waveOutline(chance: Chance, crests: number, thickness: number) {
  const upper: Spot[] = []
  const lower: Spot[] = []
  const steps = crests * 4
  for (let step = 0; step <= steps; step++) {
    const x = -1.15 + (2.3 * step) / steps
    const swell = Math.sin((step / 4) * Math.PI * 2) * 0.2
    const taper = 0.45 + 0.55 * Math.sin((Math.PI * step) / steps)
    upper.push([x, swell - thickness * taper * (0.9 + chance() * 0.2)])
    lower.push([x + 0.06, swell + thickness * taper * (0.9 + chance() * 0.2)])
  }
  return smoothOutline([...upper, ...lower.reverse()], 1)
}

export function archOutline(chance: Chance, inner: number) {
  const foot = 0.55 + chance() * 0.3
  const smooth = new Path2D()
  smooth.moveTo(-0.99, foot)
  smooth.bezierCurveTo(-1.08, -0.72, -0.64, -1.03, 0.02, -1)
  smooth.bezierCurveTo(0.7, -0.98, 1.05, -0.6, 1, foot + 0.05)
  smooth.lineTo(inner, foot)
  smooth.bezierCurveTo(inner * 1.06, -inner * 0.7, inner * 0.62, -inner * 1.02, 0, -inner)
  smooth.bezierCurveTo(-inner * 0.66, -inner * 1, -inner * 1.05, -inner * 0.62, -inner, foot - 0.04)
  smooth.closePath()
  return smooth
}

export function pebbleOutline(chance: Chance) {
  const spots: Spot[] = []
  for (let step = 0; step < 7; step++) {
    const turn = (step / 7) * Math.PI * 2
    const reach = 0.72 + chance() * 0.36
    spots.push([Math.cos(turn) * reach, Math.sin(turn) * reach * 0.8])
  }
  return smoothOutline(spots, 1)
}

export function sunOutline(chance: Chance, rays: number) {
  const spots: Spot[] = []
  for (let ray = 0; ray < rays; ray++) {
    const turn = (ray / rays) * Math.PI * 2
    const step = Math.PI / rays
    const reach = 0.88 + chance() * 0.2
    spots.push(
      [Math.cos(turn - step * 0.42) * reach * 0.86, Math.sin(turn - step * 0.42) * reach * 0.86],
      [Math.cos(turn) * reach, Math.sin(turn) * reach],
      [Math.cos(turn + step * 0.42) * reach * 0.86, Math.sin(turn + step * 0.42) * reach * 0.86],
      [Math.cos(turn + step) * 0.4, Math.sin(turn + step) * 0.4],
    )
  }
  return smoothOutline(spots, 0.9)
}

export function coralOutline(chance: Chance) {
  const fingers = 5
  const spots: Spot[] = [[-0.13, 1]]
  for (let finger = 0; finger < fingers; finger++) {
    const turn = -Math.PI / 2 + (finger - (fingers - 1) / 2) * 0.52
    const reach = 0.95 + chance() * 0.25
    const across = 0.13
    const baseY = 0.22
    const point = (along: number, side: number): Spot => [
      Math.cos(turn) * along - Math.sin(turn) * side,
      baseY + Math.sin(turn) * along + Math.cos(turn) * side,
    ]
    spots.push(point(0.42, -across * 0.8), point(reach * 0.8, -across * 1.2), point(reach, 0), point(reach * 0.8, across * 1.2), point(0.42, across * 0.8))
  }
  spots.push([0.13, 1])
  return smoothOutline(spots, 0.9)
}
