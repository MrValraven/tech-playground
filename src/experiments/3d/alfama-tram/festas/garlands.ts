import { CylinderGeometry, SphereGeometry, Vector3 } from 'three'
import type { BufferGeometry } from 'three'
import { latheProfile, placeAt } from '../geometryKit'
import { pickFrom, randomBetween } from '../random'
import type { Dressing } from './dressing'
import type { Swing } from './paper'

const FESTIVE = ['#e5352b', '#f8bd22', '#2fa05c', '#2b7fd0', '#f0689f', '#f57f22', '#fdf6e6', '#8d55b8'] as const
const LANTERN_COLORS = ['#ff5a3c', '#ffc02e', '#4fc46f', '#4aa3ee', '#ff7fb0', '#ff8f33'] as const

export type GarlandStyle = 'fringes' | 'pennants' | 'bulbs' | 'lanterns'

interface HangingString {
  length: number
  swing: Swing
  pointAt: (share: number, target?: Vector3) => Vector3
  sagAt: (share: number) => number
  along: Vector3
}

function measureString({ random }: Dressing, start: Vector3, end: Vector3, slack: number): HangingString {
  const length = start.distanceTo(end)
  const along = end.clone().sub(start).normalize()
  const direction = new Vector3(-along.z, 0, along.x).normalize()
  if (direction.z + direction.x * 0.5 < 0) direction.negate()
  const depth = length * slack
  const sagAt = (share: number) => 4 * depth * share * (1 - share)
  return {
    length,
    along,
    swing: { direction, phase: random() * Math.PI * 2 },
    sagAt,
    pointAt: (share, target = new Vector3()) => {
      target.copy(start).lerp(end, share)
      target.y -= sagAt(share)
      return target
    },
  }
}

function layCord(paper: Dressing['paper'], { length, pointAt, sagAt, swing }: HangingString, radius: number, color: string) {
  const upward = new Vector3(0, 1, 0)
  const { direction } = swing
  paper.addSheet({
    columns: Math.max(8, Math.ceil(length * 1.4)),
    rows: 3,
    swing,
    colorAt: () => color,
    reachAt: sagAt,
    pointAt: (share, around, target) =>
      pointAt(share, target)
        .addScaledVector(direction, Math.cos(around * Math.PI * 2) * radius)
        .addScaledVector(upward, Math.sin(around * Math.PI * 2) * radius),
  })
}

function hangFringes(dressing: Dressing, line: HangingString, isSparse: boolean) {
  const { paper, random } = dressing
  const { length, pointAt, sagAt, swing, along } = line
  const { direction } = swing
  const palette = [pickFrom(random, FESTIVE), pickFrom(random, FESTIVE), pickFrom(random, FESTIVE)]
  const bunch = isSparse ? 0.34 : 0.62
  const spacing = 0.058
  const count = Math.floor(length / spacing)
  const spot = new Vector3()
  for (let strip = 0; strip < count; strip++) {
    const share = (strip + 0.5) / count
    const bunchIndex = Math.floor((share * length) / bunch)
    const withinBunch = ((share * length) / bunch) % 1
    if (isSparse && bunchIndex % 3 === 2) continue
    const color = palette[bunchIndex % palette.length]
    const drop = (0.17 + Math.sin(withinBunch * Math.PI) * 0.19) * randomBetween(random, 0.86, 1.1)
    const twist = randomBetween(random, -0.75, 0.75)
    const halfWidth = 0.025
    pointAt(share, spot)
    const base = spot.clone()
    const curl = randomBetween(random, -0.05, 0.05)
    paper.addSheet({
      columns: 1,
      rows: 2,
      swing,
      colorAt: () => color,
      reachAt: (_, down) => sagAt(share) + down * drop,
      hangAt: (_, down) => down * drop,
      pointAt: (across, down, target) =>
        target
          .copy(base)
          .addScaledVector(along, (across - 0.5) * 2 * halfWidth * (1 - down * 0.35) * Math.cos(twist * down + 0.2))
          .addScaledVector(direction, (across - 0.5) * 2 * halfWidth * Math.sin(twist * down + 0.2) + curl * down * down)
          .setY(base.y + 0.012 - down * drop),
    })
  }
  layCord(paper, line, 0.02, palette[0])
}

function hangPennants(dressing: Dressing, line: HangingString) {
  const { paper, random } = dressing
  const { length, pointAt, sagAt, swing, along } = line
  const spacing = 0.29
  const count = Math.floor(length / spacing)
  const firstColor = Math.floor(random() * FESTIVE.length)
  for (let flag = 0; flag < count; flag++) {
    const share = (flag + 0.5) / count
    const base = pointAt(share)
    const color = FESTIVE[(firstColor + flag) % FESTIVE.length]
    const height = 0.31
    paper.addSheet({
      columns: 2,
      rows: 3,
      swing,
      colorAt: () => color,
      reachAt: (_, down) => sagAt(share) + down * height,
      hangAt: (_, down) => down * height * 0.8,
      pointAt: (across, down, target) => {
        const isMiddle = Math.abs(across - 0.5) < 0.25
        const notch = isMiddle ? 0.72 : 1
        const lineHeight = pointAt(share + ((across - 0.5) * 0.22) / length, target).y
        return target
          .copy(base)
          .addScaledVector(along, (across - 0.5) * 0.22)
          .setY(lineHeight + 0.004 - down * height * notch)
      },
    })
  }
  layCord(paper, line, 0.007, '#f3ead6')
}

function hangBulbs(dressing: Dressing, line: HangingString) {
  const { lightStrings, addGlow } = dressing
  const { length, pointAt, sagAt, swing } = line
  const spacing = 0.58
  const count = Math.floor(length / spacing)
  const bulb = new SphereGeometry(0.038, 6, 4).scale(1, 1.25, 1).translate(0, -0.085, 0)
  const socket = new CylinderGeometry(0.016, 0.02, 0.05, 5).translate(0, -0.03, 0)
  for (let index = 0; index < count; index++) {
    const share = (index + 0.5) / count
    const spot = pointAt(share)
    const frame = placeAt(spot.x, spot.y, spot.z)
    const reachAt = (height: number) => sagAt(share) - height
    lightStrings.addForm(bulb, { color: '#ffcf85', frame, swing, reachAt, shine: 1 })
    lightStrings.addForm(socket, { color: '#23282a', frame, swing, reachAt })
    addGlow(spot.clone().setY(spot.y - 0.085), 0.62, { swing, reach: sagAt(share) + 0.085 })
  }
  layCord(lightStrings, line, 0.008, '#23282a')
}

const pleat = (radiusAt: (share: number) => number, height: number, folds: number): BufferGeometry =>
  latheProfile(
    Array.from({ length: folds * 2 + 1 }, (_, step): [number, number] => {
      const share = step / (folds * 2)
      return [radiusAt(share) * (step % 2 === 0 ? 0.92 : 1), -height * share]
    }).reverse(),
    11
  )

const roundLantern = pleat(share => 0.055 + Math.sin(share * Math.PI) ** 0.7 * 0.115, 0.3, 4)
const drumLantern = pleat(share => 0.1 + Math.sin(share * Math.PI) * 0.018, 0.27, 4)
const lanternRim = [0, -0.29].map(height => new CylinderGeometry(0.058, 0.058, 0.018, 10).translate(0, height, 0))
const lanternTassel = new CylinderGeometry(0.004, 0.024, 0.13, 5, 1, true).translate(0, -0.37, 0)
const lanternHook = new CylinderGeometry(0.003, 0.003, 0.09, 3).translate(0, 0.045, 0)

function hangLanterns(dressing: Dressing, line: HangingString, spacing: number) {
  const { paper, random, addGlow } = dressing
  const { length, pointAt, sagAt, swing } = line
  const count = Math.max(1, Math.floor(length / spacing))
  for (let index = 0; index < count; index++) {
    const share = (index + 0.5) / count
    const spot = pointAt(share)
    const hangingFrom = 0.09
    const frame = placeAt(spot.x, spot.y - hangingFrom, spot.z)
    const reachAt = (height: number) => sagAt(share) + hangingFrom - height
    const color = pickFrom(random, LANTERN_COLORS)
    paper.addForm(random() > 0.35 ? roundLantern : drumLantern, { color, frame, swing, reachAt, shine: 0.34 })
    for (const rim of lanternRim) paper.addForm(rim, { color: '#3a2a20', frame, swing, reachAt })
    paper.addForm(lanternTassel, { color: pickFrom(random, FESTIVE), frame, swing, reachAt })
    paper.addForm(lanternHook, { color: '#3a2a20', frame, swing, reachAt })
    addGlow(new Vector3(spot.x, spot.y - hangingFrom - 0.15, spot.z), 1.25, {
      color,
      swing,
      reach: sagAt(share) + hangingFrom + 0.15,
    })
  }
}

export function hangGarland(dressing: Dressing, start: Vector3, end: Vector3, style: GarlandStyle) {
  const { random, addLamp } = dressing
  const line = measureString(dressing, start, end, randomBetween(random, 0.07, 0.1))
  if (style === 'bulbs') {
    hangBulbs(dressing, line)
    for (const share of [0.2, 0.5, 0.8]) addLamp(line.pointAt(share), 0.55, 5.5)
  }
  if (style === 'fringes') {
    hangFringes(dressing, line, false)
    hangLanterns(dressing, line, 2.3)
  }
  if (style === 'pennants') hangPennants(dressing, line)
  if (style === 'lanterns') {
    hangFringes(dressing, line, true)
    hangLanterns(dressing, line, 1.15)
  }
}
