import { MathUtils, Vector3 } from 'three'
import { loftSections } from '../loft'
import { softened } from './paintKit'
import type { PaintCollector } from './paintKit'
import { stationsBetween } from './shapeKit'

export interface HullShape {
  length: number
  beam: number
  freeboard: number
  draft: number
  bowRise: number
  sternRise: number
  bowRake: number
  bowFullness: number
  sternFullness: number
  sternWidth: number
}

export interface HullStripe {
  upTo: number
  color: string
  isLivery?: boolean
}

const STATIONS = 22

const stripeUnder = (stripes: HullStripe[], share: number) =>
  stripes.find(({ upTo }) => share <= upTo + 0.0001) ?? stripes[stripes.length - 1]

export function createHull(shape: HullShape) {
  const { length, beam, freeboard, draft, bowRise, sternRise, bowRake, bowFullness, sternFullness, sternWidth } = shape

  const halfBeam = (along: number) => {
    if (along >= 0) return (beam / 2) * Math.max(0, 1 - along ** bowFullness)
    return (beam / 2) * MathUtils.lerp(1, sternWidth, (-along) ** sternFullness)
  }
  const gunwale = (along: number) => freeboard + (along >= 0 ? bowRise : sternRise) * Math.abs(along) ** 2.2
  const keel = (along: number) => -draft * (1 - Math.abs(along) ** 5 * 0.75)
  const fullness = (along: number, share: number) => share ** MathUtils.lerp(0.34, 0.85, Math.max(0, along) ** 3)

  const pointAt = (along: number, share: number, side: number, inset = 0) => {
    const y = MathUtils.lerp(keel(along), gunwale(along), share)
    const width = Math.max(0, halfBeam(along) * fullness(along, share) - inset)
    const rake = bowRake * share * Math.max(0, along) ** 2
    const pull = inset * Math.sign(along) * Math.abs(along) ** 3 * 1.4
    return new Vector3(along * (length / 2) + rake - pull, y, side * width)
  }

  const shareOfHeight = (along: number, height: number) =>
    MathUtils.clamp((height - keel(along)) / (gunwale(along) - keel(along)), 0, 1)

  const alongs = stationsBetween(-1, 1, STATIONS).map(value => Math.sin((value * Math.PI) / 2) * 0.35 + value * 0.65)

  function addOutside(paint: PaintCollector, stripes: HullStripe[], roughness = 0.42) {
    const shares = [0, 0.12, 0.26, ...stripes.map(({ upTo }) => upTo)]
    for (const side of [-1, 1]) {
      const ordered = side === -1 ? shares : shares.toReversed()
      const sections = alongs.map(along => ordered.map(share => pointAt(along, share, side)))
      const stripeOf = (triangle: number) => {
        const row = Math.floor(triangle / 2) % (ordered.length - 1)
        return stripeUnder(stripes, Math.max(ordered[row], ordered[row + 1]))
      }
      paint.add(softened(loftSections(sections), 1.1), {
        colorOfTriangle: triangle => stripeOf(triangle).color,
        isLivery: triangle => Boolean(stripeOf(triangle).isLivery),
        roughness,
      })
    }
    if (sternWidth > 0) {
      const transom = [-1, 1].map(side => shares.map(share => pointAt(-1, share, side)))
      const stripeOf = (triangle: number) => stripeUnder(stripes, shares[Math.floor(triangle / 2) + 1])
      paint.add(loftSections([transom[1], transom[0]]), {
        colorOfTriangle: triangle => stripeOf(triangle).color,
        isLivery: triangle => Boolean(stripeOf(triangle).isLivery),
        roughness,
      })
    }
  }

  function addInside(paint: PaintCollector, floorHeight: number, wallColor: string, floorColor: string, thickness = 0.055) {
    const inner = alongs.map(along => Math.min(along, 0.94))
    for (const side of [-1, 1]) {
      const sections = inner.map(along => {
        const low = shareOfHeight(along, floorHeight)
        const ladder = [low, (low + 1) / 2, 1].map(share => pointAt(along, share, side, thickness))
        return side === -1 ? ladder.toReversed() : ladder
      })
      paint.add(softened(loftSections(sections), 1.1), { color: wallColor, roughness: 0.7 })
    }
    const floor = inner.map(along =>
      [-1, 1].map(side => pointAt(along, shareOfHeight(along, floorHeight), side, thickness).setY(floorHeight))
    )
    paint.add(loftSections(floor), { color: floorColor, roughness: 0.85 })
    const well = [-1, 1].map(side => [shareOfHeight(-1, floorHeight), 1].map(share => pointAt(-1, share, side, thickness)))
    if (sternWidth > 0) paint.add(loftSections(well), { color: wallColor, roughness: 0.7 })
  }

  function addRail(paint: PaintCollector, color: string, width = 0.075, height = 0.05, share = 1) {
    for (const side of [-1, 1]) {
      const sections = alongs.map(along => {
        const outer = pointAt(along, share, side, -width * 0.35)
        const inner = pointAt(along, share, side, width)
        const ring = [
          outer.clone().setY(outer.y - height * 0.5),
          outer.clone().setY(outer.y + height * 0.5),
          inner.clone().setY(inner.y + height * 0.5),
          inner.clone().setY(inner.y - height * 0.5),
        ]
        return side === -1 ? ring : ring.toReversed()
      })
      paint.add(softened(loftSections(sections), 0.5), { color, roughness: 0.5 })
    }
    if (sternWidth > 0) {
      const from = pointAt(-1, share, -1)
      const to = pointAt(-1, share, 1)
      const lift = [-0.5, 0.5]
      const ring = (z: number) => [
        new Vector3(from.x + width, from.y + height * lift[1], z),
        new Vector3(from.x - width * 0.35, from.y + height * lift[1], z),
        new Vector3(from.x - width * 0.35, from.y + height * lift[0], z),
      ]
      paint.add(loftSections([ring(to.z), ring(from.z)]), { color, roughness: 0.5 })
    }
  }

  function addDeck(paint: PaintCollector, share: number, color: string, inset = 0.05) {
    const sections = alongs.map(along => [-1, 1].map(side => pointAt(along, share, side, inset)))
    paint.add(softened(loftSections(sections), 1), { color, roughness: 0.8 })
  }

  return { shape, halfBeam, gunwale, pointAt, addOutside, addInside, addRail, addDeck }
}

export type Hull = ReturnType<typeof createHull>
