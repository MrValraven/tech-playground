import { Matrix4, SphereGeometry, Vector3 } from 'three'
import type { PieceTray } from './pieceTray'
import { between, cord, mix, sheet, tinted } from './shapeTools'
import type { SurfacePoint } from './shapeTools'

const NAVY = '#31456d'
const BAND = '#161d30'
const PIPING = '#c8ced8'
const PATENT = '#0e0f13'
const FULL_TURN = Math.PI * 2

const PROFILE: [number, number, number][] = [
  [0, 0.086, -0.078],
  [0.24, 0.0865, -0.036],
  [0.5, 0.122, 0.002],
  [0.58, 0.123, 0.009],
  [0.66, 0.116, 0.0145],
  [0.84, 0.066, 0.013],
  [1, 0.0001, 0.011],
]

const alongProfile = (index: 1 | 2) => PROFILE.map(stop => [stop[0], stop[index]] as [number, number])
const REACH = alongProfile(1)
const HEIGHT = alongProfile(2)

const crownPoint: SurfacePoint = (across, down, target) => {
  const angle = across * FULL_TURN
  const front = Math.cos(angle)
  const level = Math.max(0, Math.min(1, down))
  const reach = between(level, REACH)
  const wide = Math.max(0, (level - 0.24) / 0.76)
  const rise = Math.min(1, wide * 3) * (0.017 * Math.max(0, front) ** 1.4 - 0.004 * Math.max(0, -front))
  const pucker = Math.sin(angle * 9 + 1) * 0.0011 * Math.sin(Math.min(1, wide * 2.4) * Math.PI)
  return target.set(Math.sin(angle) * (reach + pucker), between(level, HEIGHT) + rise * Math.min(1, reach / 0.1), front * (reach * 1.1 + pucker))
}

const ringAt = (down: number, outward = 0) =>
  Array.from({ length: 48 }, (_, step) => {
    const point = crownPoint(step / 48, down, new Vector3())
    const length = Math.hypot(point.x, point.z)
    return point.multiply(new Vector3(1 + outward / length, 1, 1 + outward / length))
  })

export function sewCap(tray: PieceTray, frame: Matrix4) {
  tray.add('cloth', sheet(72, 48, crownPoint, { color: (_, down) => (down < 0.235 ? BAND : NAVY), uvAcross: 5, uvDown: 1.6 }), frame)
  tray.add('cloth', cord(ringAt(0.56), 0.0021, { isClosed: true, sides: 8, steps: 140, color: PIPING }), frame)
  tray.add('cloth', cord(ringAt(0.245), 0.0017, { isClosed: true, sides: 8, steps: 140, color: PIPING }), frame)
  const spread = 1.08
  const peak = (drop: number): SurfacePoint => (across, down, target) => {
    const angle = mix(-spread, spread, across)
    const bow = Math.max(0, Math.cos((across - 0.5) * Math.PI)) ** 0.62
    const reach = down * 0.053 * bow
    return target.set(Math.sin(angle) * (0.0875 + reach * 0.72), -0.073 - drop - reach * (0.44 + 0.3 * down) - Math.abs(across - 0.5) * 0.008, Math.cos(angle) * (0.0955 + reach * 1.02))
  }
  tray.add('polish', sheet(40, 12, peak(0), { color: PATENT, isFlipped: false }), frame)
  tray.add('polish', sheet(40, 12, peak(0.0024), { color: '#23211f', isFlipped: true }), frame)
  tray.add('polish', cord(Array.from({ length: 25 }, (_, step) => peak(0.0012)(step / 24, 1, new Vector3())), 0.0019, { sides: 8, steps: 60, color: PATENT }), frame)
  const strap = Array.from({ length: 21 }, (_, step) => crownPoint(mix(-0.21, 0.21, step / 20), 0.045 + Math.abs(step / 10 - 1) * 0.055, new Vector3()).multiply(new Vector3(1.028, 1, 1.028)))
  tray.add('polish', cord(strap, 0.0032, { sides: 8, steps: 60, color: PATENT }), frame)
  tray.add('polish', cord(strap.map(point => point.clone().add(new Vector3(0, 0.0052, 0))), 0.0032, { sides: 8, steps: 60, color: PATENT }), frame)
  for (const end of [strap[0], strap[20]]) {
    tray.add('gilt', tinted(new SphereGeometry(0.0072, 16, 12), '#ffffff').translate(end.x * 1.02, end.y + 0.0026, end.z * 1.02), frame)
  }
  const badgeFoot = crownPoint(0, 0.27, new Vector3())
  const badgeHead = crownPoint(0, 0.42, new Vector3())
  const badge = frame.clone().multiply(new Matrix4().makeRotationX(Math.atan2(badgeHead.z - badgeFoot.z, badgeHead.y - badgeFoot.y)).setPosition(badgeFoot.clone().lerp(badgeHead, 0.42)))
  tray.add('gilt', tinted(new SphereGeometry(1, 28, 16).scale(0.0125, 0.0155, 0.0042), '#ffffff'), badge)
  const wreath = Array.from({ length: 48 }, (_, step) => {
    const angle = (step / 48) * FULL_TURN
    const reach = 1 + 0.045 * Math.cos(angle * 12)
    return new Vector3(Math.sin(angle) * 0.0155 * reach, Math.cos(angle) * 0.0188 * reach, 0.0014)
  })
  tray.add('gilt', cord(wreath, 0.0022, { isClosed: true, sides: 8, steps: 144, color: '#ffffff' }), badge)
}
