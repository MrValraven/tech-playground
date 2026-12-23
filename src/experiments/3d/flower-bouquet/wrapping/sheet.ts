import { Vector3 } from 'three'
import type { BufferGeometry } from 'three'
import type { Random } from '../engine/random'
import type { PaperCone } from './cone'
import { createCrumple, wrapAngle } from './folds'
import type { FoldField } from './folds'
import { blend, clampShare, easeBetween, gridGeometry } from './surfaceGrid'

const HALF_SHEET = Math.PI / 2
const DEGREE = Math.PI / 180

export interface FlatLine {
  heading: number
  distance: number
}

export interface SheetPlan {
  centre: number
  spread: number
  layer: number
  topEdges: FlatLine[]
  turnedBack: FlatLine[]
  skirtEdges: FlatLine[]
  isTissue: boolean
  isHoldingCard: boolean
  columns: number
  rowsAbove: number
  rowsBelow: number
  startsAt: number
}

function reachWithin(lines: FlatLine[], heading: number) {
  return lines.reduce((nearest, line) => {
    const facing = Math.cos(heading - line.heading)
    return facing > 0.04 ? Math.min(nearest, line.distance / facing) : nearest
  }, 3)
}

function cornerHeadings(lines: FlatLine[]) {
  const corners: number[] = []
  const steps = 720
  let previous = -1
  for (let step = 0; step <= steps; step++) {
    const heading = -HALF_SHEET + (step / steps) * HALF_SHEET * 2
    const reaches = lines.map((line) => reachWithin([line], heading))
    const nearest = reaches.indexOf(Math.min(...reaches))
    if (previous >= 0 && nearest !== previous) corners.push(heading)
    previous = nearest
  }
  return corners
}

const REACH_SAMPLES = 90
const LONGEST_FLAP = 0.3

function clearReach(isCovering: (heading: number, distance: number) => boolean, longest: (heading: number) => number) {
  const found = Array.from({ length: REACH_SAMPLES + 1 }, (_, index) => {
    const heading = -HALF_SHEET + (index / REACH_SAMPLES) * HALF_SHEET * 2
    const end = longest(heading)
    for (let distance = 0.6; distance < end; distance += 0.04) {
      if (isCovering(heading, distance)) return distance - 0.04
    }
    return end + 0.1
  })
  const nearby = (values: number[], index: number, reach: number) =>
    values.slice(Math.max(index - reach, 0), index + reach + 1)
  const lowest = found.map((_, index) => Math.min(...nearby(found, index, 2)))
  const smooth = lowest.map((_, index) => {
    const values = nearby(lowest, index, 2)
    return values.reduce((sum, value) => sum + value, 0) / values.length
  })
  return (heading: number) => {
    const place = clampShare((heading + HALF_SHEET) / (HALF_SHEET * 2)) * REACH_SAMPLES
    const index = Math.min(Math.floor(place), REACH_SAMPLES - 1)
    return blend(smooth[index], smooth[index + 1], place - index)
  }
}

function placeColumns(plan: SheetPlan, folds: FoldField, corners: number[]) {
  const headings = Array.from(
    { length: plan.columns + 1 },
    (_, index) => -HALF_SHEET + (index / plan.columns) * HALF_SHEET * 2,
  )
  const pinned = [...corners]
  for (const crease of folds.creases) {
    const away = wrapAngle(crease - plan.centre + Math.PI) - Math.PI
    for (const turn of [-1, 0, 1]) {
      const heading = (away + turn * Math.PI * 2) / plan.spread
      if (Math.abs(heading) < HALF_SHEET - 0.03) pinned.push(heading - 1.1 * DEGREE, heading, heading + 1.1 * DEGREE)
    }
  }
  const free = headings.filter(
    (heading, index) =>
      index === 0 || index === plan.columns || pinned.every((other) => Math.abs(other - heading) > 0.8 * DEGREE),
  )
  return [...free, ...pinned]
    .sort((first, second) => first - second)
    .filter((heading, index, all) => index === 0 || heading - all[index - 1] > 0.12 * DEGREE)
}

export function buildSheet(plan: SheetPlan, cone: PaperCone, folds: FoldField, random: Random): BufferGeometry[] {
  const crumple = createCrumple(random, plan.isTissue ? 5.2 : 2.6)
  const crumpleDepth = plan.isTissue ? 0.06 : 0.036
  const wobblePhase = random.between(0, 6)
  const ripple = random.between(9, 13)

  const wobble = (heading: number) =>
    (Math.sin(heading * 7.3 + wobblePhase) * 0.6 + Math.sin(heading * 17.9 + wobblePhase * 2.1) * 0.4) *
    (plan.isTissue ? 0.022 : 0.009)

  const surfacePoint = (heading: number, distance: number, extraLift: number, belowRim: number) => {
    const opening = cone.openingAt(distance)
    const flatX = Math.sin(heading) * distance
    const flatY = Math.cos(heading) * distance
    const wrinkle = crumple.heightAt(flatX, flatY) * crumpleDepth * easeBetween(0.05, 0.7, Math.abs(distance))
    const gathers = easeBetween(0.16, 0.34, Math.abs(distance)) * (1 - easeBetween(0.25, 0.75, Math.abs(distance)))
    const gatherPhase = (heading * plan.spread * 6.5 + Math.sin(heading * 5 + wobblePhase) * 0.6 + 20) % 1
    const gathering = Math.abs(gatherPhase - 0.5) * gathers * 0.05
    const nearSide = easeBetween(HALF_SHEET * 0.72, HALF_SHEET, Math.abs(heading))
    const looseEdge = nearSide * plan.layer * 0.018 * opening
    const flutter = plan.isTissue
      ? Math.sin(heading * ripple + wobblePhase) * 0.02 * easeBetween(0.8, 1.7, distance)
      : 0
    const clearance = plan.isTissue ? -0.03 * opening : 0
    const lift = plan.layer * (0.011 + opening * 0.034) + clearance + wrinkle + gathering + looseEdge + flutter + extraLift
    const around = plan.centre + heading * plan.spread
    const point = cone.pointAt({ around, distance, lift, layer: plan.layer + extraLift * 14 })
    return plan.isHoldingCard ? cone.raiseToPerch(point, around, belowRim) : cone.keepBehindPerch(point, plan.layer)
  }

  const clearOfBlooms = clearReach(
    (heading, distance) => cone.isOverFace(surfacePoint(heading, distance, 0, 0.5)),
    (heading) => reachWithin(plan.topEdges, heading),
  )
  const turnedBack = plan.turnedBack.map((foldLine) => {
    let distance = foldLine.distance
    for (let step = -20; step <= 20; step++) {
      const heading = foldLine.heading + step * DEGREE
      distance = Math.min(distance, clearOfBlooms(heading) * Math.cos(step * DEGREE))
    }
    return { heading: foldLine.heading, distance }
  })
  const visibleTop = [...plan.topEdges, ...turnedBack]
  const headings = placeColumns(plan, folds, [...cornerHeadings(visibleTop), ...cornerHeadings(plan.skirtEdges)])
  const rows = plan.rowsAbove + plan.rowsBelow
  const creaseSet = folds.creases
  const creaseMark = (heading: number) => {
    const around = plan.centre + heading * plan.spread
    return creaseSet.some((crease) => Math.abs(wrapAngle(crease - around + Math.PI) - Math.PI) < 0.003) ? 1 : 0
  }
  const sheet = gridGeometry(headings.length - 1, rows, (column, row) => {
    const heading = headings[column]
    const top = Math.min(reachWithin(visibleTop, heading), clearOfBlooms(heading)) + wobble(heading)
    const bottom = reachWithin(plan.skirtEdges, heading) + wobble(heading + 2)
    const distance =
      row < plan.rowsBelow
        ? -bottom * Math.pow(1 - row / plan.rowsBelow, 1.25)
        : blend(plan.startsAt, top, Math.pow((row - plan.rowsBelow) / plan.rowsAbove, 1.12))
    return { point: surfacePoint(heading, distance, 0, top - distance), u: creaseMark(heading), v: distance / (distance < 0 ? bottom : top) }
  })

  const flaps = turnedBack.map((foldLine) => {
    const covered: number[] = []
    const others = turnedBack.filter((line) => line !== foldLine)
    for (let step = 0; step <= 900; step++) {
      const heading = -HALF_SHEET + (step / 900) * HALF_SHEET * 2
      const fold = reachWithin([foldLine], heading)
      const isShortEnough = fold <= clearOfBlooms(heading) + 0.005 && Math.abs(heading - foldLine.heading) < 0.42
      if (isShortEnough && fold < reachWithin([...plan.topEdges, ...others], heading)) covered.push(heading)
    }
    if (covered.length < 3) return null
    const first = covered[0]
    const last = covered[covered.length - 1]
    const crossing = new Vector3(Math.sin(foldLine.heading), Math.cos(foldLine.heading), 0)
    const openness = random.between(0.1, 0.24)
    return gridGeometry(22, 9, (column, row) => {
      const heading = blend(first, last, column / 22)
      const fold = reachWithin([foldLine], heading) + wobble(heading)
      const fullEdge = Math.max(Math.min(reachWithin(plan.topEdges, heading) + wobble(heading + 1), fold + LONGEST_FLAP), fold)
      const nearestEnd = Math.min(column, 22 - column) / 22
      const edge = blend(fold, fullEdge, Math.sqrt(easeBetween(0, 0.3, nearestEnd)))
      const share = row / 9
      const distance = blend(fold, edge, Math.pow(share, 1.4))
      const flat = new Vector3(Math.sin(heading) * distance, Math.cos(heading) * distance, 0)
      const beyond = Math.max(flat.dot(crossing) - foldLine.distance, 0)
      flat.addScaledVector(crossing, -2 * beyond)
      const lift = 0.024 * (1 - Math.exp(-beyond / 0.012)) + beyond * openness
      return {
        point: surfacePoint(Math.atan2(flat.x, flat.y), Math.hypot(flat.x, flat.y), lift, 2 * beyond),
        u: row === 0 ? 1 : 0,
        v: 1 - share * 0.4,
      }
    })
  })
  return [sheet, ...flaps.filter((flap) => flap !== null)]
}
