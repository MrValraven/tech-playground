import type { Vector3 } from 'three'
import { mixRgb, rgb, varyRgb } from '../engine/colour'
import type { Rgb } from '../engine/colour'
import type { SolidPart } from '../engine/flowerModel'
import type { Random } from '../engine/random'
import { createPaperCone } from './cone'
import { createFoldField } from './folds'
import { buildSheet } from './sheet'
import type { SheetPlan } from './sheet'
import type { StemHead } from './wrapping'

const IVORY = rgb('#fbf1e6')
const IVORY_WORN = rgb('#fffaf3')
const BLUSH = rgb('#f5d2cb')
const BLUSH_PALE = rgb('#fbe6e0')
const DEGREE = Math.PI / 180

const line = (heading: number, distance: number) => ({ heading: heading * DEGREE, distance })

const SKIRT = [line(-8, 0.66), line(48, 0.72), line(-62, 0.68), line(98, 0.6), line(-100, 0.58)]

const OUTER_SHEETS: SheetPlan[] = [
  {
    centre: 184 * DEGREE,
    spread: 1.16,
    layer: 1,
    topEdges: [line(-31, 1.58), line(38, 1.52), line(100, 1.3), line(-104, 1.25)],
    turnedBack: [line(2, 1.62)],
    skirtEdges: SKIRT,
    isTissue: false,
    isHoldingCard: false,
    columns: 62,
    rowsAbove: 17,
    rowsBelow: 7,
    startsAt: 0,
  },
  {
    centre: -58 * DEGREE,
    spread: 1.12,
    layer: 2,
    topEdges: [line(-24, 1.5), line(44, 1.2), line(98, 0.95), line(-95, 1.1)],
    turnedBack: [line(4, 1.34)],
    skirtEdges: [line(12, 0.7), line(-50, 0.68), line(75, 0.6), line(-98, 0.6)],
    isTissue: false,
    isHoldingCard: false,
    columns: 62,
    rowsAbove: 17,
    rowsBelow: 7,
    startsAt: 0,
  },
  {
    centre: 44 * DEGREE,
    spread: 1.14,
    layer: 3,
    topEdges: [line(24, 1.5), line(2, 1.38), line(-36, 1.24), line(-94, 0.74), line(96, 1.1)],
    turnedBack: [line(36, 1.38)],
    skirtEdges: [line(-20, 0.64), line(40, 0.7), line(-80, 0.55), line(98, 0.58)],
    isTissue: false,
    isHoldingCard: true,
    columns: 62,
    rowsAbove: 17,
    rowsBelow: 7,
    startsAt: 0,
  },
]

const TISSUE_SHEETS: SheetPlan[] = [
  {
    centre: 150 * DEGREE,
    spread: 1.25,
    layer: 0,
    topEdges: [line(-52, 1.54), line(-8, 1.7), line(40, 1.6), line(92, 1.4), line(-96, 1.28)],
    turnedBack: [],
    skirtEdges: SKIRT,
    isTissue: true,
    isHoldingCard: false,
    columns: 66,
    rowsAbove: 13,
    rowsBelow: 0,
    startsAt: 0.3,
  },
  {
    centre: -20 * DEGREE,
    spread: 1.2,
    layer: -0.6,
    topEdges: [line(-58, 1.5), line(-14, 1.38), line(30, 1.42), line(64, 1.36)],
    turnedBack: [],
    skirtEdges: SKIRT,
    isTissue: true,
    isHoldingCard: false,
    columns: 66,
    rowsAbove: 13,
    rowsBelow: 0,
    startsAt: 0.3,
  },
]

function paperPart(geometry: SolidPart['geometry'], isTissue: boolean, random: Random): SolidPart {
  const body = varyRgb(isTissue ? BLUSH : IVORY, random, 0.03)
  const worn = isTissue ? BLUSH_PALE : IVORY_WORN
  const colour = (_position: unknown, _normal: unknown, crease: number, along: number): Rgb =>
    mixRgb(body, worn, Math.max(crease * (isTissue ? 0.2 : 0.4), Math.pow(Math.max(along, 0), 14) * 0.6))
  return {
    geometry,
    colour,
    finish: 'paper',
    translucency: isTissue ? 0.6 : 0.4,
    gloss: isTissue ? 0.02 : 0.02,
    sheen: isTissue ? 0.35 : 0.15,
  }
}

export function buildPaper(random: Random, heads: StemHead[]): { parts: SolidPart[]; cardPerch: Vector3 } {
  const folds = createFoldField(random, 17 * DEGREE)
  const cone = createPaperCone(random, heads, folds)
  const parts = [...TISSUE_SHEETS, ...OUTER_SHEETS].flatMap((plan) =>
    buildSheet(plan, cone, folds, random).map((geometry) => paperPart(geometry, plan.isTissue, random)),
  )
  return { parts, cardPerch: cone.perch }
}
