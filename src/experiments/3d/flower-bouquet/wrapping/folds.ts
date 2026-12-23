import type { Random } from '../engine/random'
import { blend } from './surfaceGrid'

const FULL_TURN = Math.PI * 2

interface Crease {
  at: number
  slide: number
  depth: number
}

export interface FoldShift {
  slide: number
  depth: number
}

export interface FoldField {
  creases: number[]
  shiftAt: (around: number, softness: number) => FoldShift
}

export function wrapAngle(angle: number) {
  return ((angle % FULL_TURN) + FULL_TURN) % FULL_TURN
}

function appendTuck(creases: Crease[], start: number, width: number, random: Random) {
  const direction = random.next() < 0.5 ? 1 : -1
  const reach = width * random.between(0.32, 0.5)
  const lift = random.between(0.07, 0.12)
  creases.push(
    { at: start + width * 0.3, slide: direction > 0 ? reach : reach * 0.2, depth: direction > 0 ? lift : -lift * 0.35 },
    { at: start + width * 0.62, slide: direction > 0 ? -reach * 0.2 : -reach, depth: direction > 0 ? -lift * 0.35 : lift },
  )
}

function appendBend(creases: Crease[], start: number, width: number, isRidge: boolean, random: Random) {
  const depth = isRidge ? random.between(0.07, 0.19) : -random.between(0.03, 0.08)
  creases.push({ at: start + width * random.between(0.35, 0.65), slide: random.around(0, width * 0.12), depth })
}

export function createFoldField(random: Random, averageWidth: number): FoldField {
  const creases: Crease[] = []
  let cursor = 0
  let isRidge = true
  while (cursor < FULL_TURN - averageWidth * 0.35) {
    const isWidePanel = random.next() < 0.28
    const proposed = averageWidth * (isWidePanel ? random.between(1.5, 2.3) : random.between(0.45, 1.1))
    const width = Math.min(proposed, FULL_TURN - cursor)
    if (!isWidePanel && random.next() < 0.42) appendTuck(creases, cursor, width, random)
    else appendBend(creases, cursor, width, isRidge, random)
    isRidge = !isRidge
    cursor += width
  }
  creases.sort((first, second) => first.at - second.at)

  const shiftOn = (around: number): FoldShift => {
    const angle = wrapAngle(around)
    let nextIndex = creases.findIndex((crease) => crease.at > angle)
    if (nextIndex < 0) nextIndex = creases.length
    const before = creases[(nextIndex - 1 + creases.length) % creases.length]
    const after = creases[nextIndex % creases.length]
    const start = nextIndex === 0 ? before.at - FULL_TURN : before.at
    const end = nextIndex === creases.length ? after.at + FULL_TURN : after.at
    const share = (angle - start) / Math.max(end - start, 0.0001)
    return { slide: blend(before.slide, after.slide, share), depth: blend(before.depth, after.depth, share) }
  }

  const shiftAt = (around: number, softness: number) => {
    const taps = [-1, -0.5, 0, 0.5, 1]
    const weights = [0.12, 0.23, 0.3, 0.23, 0.12]
    return taps.reduce(
      (sum, tap, index) => {
        const shift = shiftOn(around + tap * softness)
        return {
          slide: sum.slide + shift.slide * weights[index],
          depth: sum.depth + shift.depth * weights[index],
        }
      },
      { slide: 0, depth: 0 },
    )
  }

  return { creases: creases.map((crease) => crease.at), shiftAt }
}

export interface Crumple {
  heightAt: (across: number, along: number) => number
}

export function createCrumple(random: Random, density: number): Crumple {
  const facets = Array.from({ length: 7 }, (_, index) => {
    const heading = random.between(0, Math.PI)
    const pitch = density * Math.pow(1.32, index) * random.between(0.8, 1.2)
    return { x: Math.cos(heading) * pitch, y: Math.sin(heading) * pitch, offset: random.between(0, 4), share: 1 / pitch }
  })
  const bends = Array.from({ length: 3 }, () => ({
    x: random.around(0, density * 0.7),
    y: random.around(0, density * 0.7),
    offset: random.between(0, 6),
  }))
  return {
    heightAt: (across, along) => {
      const warp = bends.reduce((sum, bend) => sum + Math.sin(across * bend.x + along * bend.y + bend.offset), 0) * 0.32
      return facets.reduce((sum, facet) => {
        const phase = across * facet.x + along * facet.y + facet.offset + warp
        return sum + (Math.abs(phase - 2 * Math.round(phase / 2)) - 0.5) * facet.share
      }, 0)
    },
  }
}
