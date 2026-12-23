import { BufferAttribute, Vector3 } from 'three'
import { BASKET, basketRing, roundedReach } from './basketShape'
import { between, mix, sheet, smooth } from './shapeTools'

const COLUMNS = 288
const ROWS = 84
const NEST_EDGE = 0.36
const RIM = 0.62
const RIM_TOP = BASKET.height + 0.0145
const FULL_TURN = Math.PI * 2
const LINEN = '#f4f0e6'
const THREAD = '#6c8fb5'

const wall = new Vector3()

const pleats = (angle: number) => Math.abs(Math.sin(angle * 9 + Math.sin(angle * 3) * 0.9)) ** 2.4

const waves = (angle: number) => Math.sin(angle * 7 + 0.5) * 0.5 + Math.sin(angle * 11 + 2.1) * 0.32 + Math.sin(angle * 19 + 4) * 0.18

function lieInside(angle: number, down: number, target: Vector3) {
  const nestReach = roundedReach(angle, 0.187, 0.132)
  if (down <= NEST_EDGE) {
    const share = Math.max(0, down) / NEST_EDGE
    const crease = (Math.sin(angle * 5 + share * 4) * 0.0014 + Math.sin(angle * 13 - share * 7) * 0.001) * share ** 2
    return target.set(Math.cos(angle) * nestReach * share, BASKET.nest + crease, Math.sin(angle) * nestReach * share)
  }
  const share = (down - NEST_EDGE) / (RIM - NEST_EDGE)
  const height = mix(BASKET.nest, RIM_TOP, smooth(share, 0, 1) * 0.5 + share * 0.5)
  basketRing(angle, height, -0.0125 - (pleats(angle) * 0.007 + Math.max(0, waves(angle)) * 0.004) * Math.sin(share * Math.PI * 0.9), wall)
  const settle = smooth(share, 0, 0.45)
  return target.set(mix(Math.cos(angle) * nestReach, wall.x, settle), height, mix(Math.sin(angle) * nestReach, wall.z, settle))
}

function hangOpen(angle: number, down: number, target: Vector3) {
  if (down <= RIM) return lieInside(angle, down, target)
  const share = (down - RIM) / (1 - RIM)
  const over = smooth(share, 0, 0.16)
  const corner = Math.abs(Math.sin(angle * 2)) ** 3
  const drop = Math.max(0, share - 0.1) * (0.088 + corner * 0.034 + waves(angle + 1) * 0.006)
  const flare = over * 0.029 + share * 0.01 + (pleats(angle + 0.2) * 0.02 + waves(angle) * 0.006) * smooth(share, 0.08, 1)
  return basketRing(angle, RIM_TOP + Math.sin(over * Math.PI) * 0.003 - drop, -0.0125 + flare, target)
}

function foldOver(angle: number, down: number, target: Vector3) {
  if (down <= RIM) return lieInside(angle, down, target)
  const share = (down - RIM) / (1 - RIM)
  const rimReach = roundedReach(angle, BASKET.top.x, BASKET.top.z) - 0.0125
  const inward = between(share, [[0, 0], [0.12, 0.004], [1, 1]]) * (0.07 + waves(angle) * 0.008)
  const height = RIM_TOP + Math.sin(Math.min(1, share * 1.5) * Math.PI) * 0.006 - share * 0.014 - pleats(angle) * 0.004 * share
  const reach = rimReach - inward
  return target.set(Math.cos(angle) * reach, height, Math.sin(angle) * reach)
}

const crumples = (angle: number, down: number) => Math.sin(angle * 23 + down * 9) * Math.sin(angle * 5 + 1) * 0.6 + Math.sin(angle * 41 - down * 13) * Math.sin(angle * 7 + 3) * 0.4

function crumpled(surface: (angle: number, down: number, target: Vector3) => Vector3) {
  return (across: number, down: number, target: Vector3) => {
    const angle = across * FULL_TURN
    surface(angle, down, target)
    const strength = crumples(angle, down) * smooth(down, 0.3, 0.55)
    target.x += Math.cos(angle) * strength * 0.0022
    target.z += Math.sin(angle) * strength * 0.0022
    target.y += strength * 0.0019
    return target
  }
}

function threadColor(_: number, down: number) {
  const isStitched = (down > 0.885 && down < 0.9) || (down > 0.916 && down < 0.95) || (down > 0.962 && down < 0.976)
  return isStitched ? THREAD : LINEN
}

export function drapeLining() {
  const options = { color: threadColor, uvAcross: 24, uvDown: 9 }
  const open = sheet(COLUMNS, ROWS, crumpled(hangOpen), options)
  const folded = sheet(COLUMNS, ROWS, crumpled(foldOver), options)
  const shift = (name: 'position' | 'normal') => {
    const from = open.attributes[name].array
    const to = folded.attributes[name].array
    return new BufferAttribute(Float32Array.from(to, (value, index) => value - from[index]), 3)
  }
  open.morphTargetsRelative = true
  open.morphAttributes.position = [shift('position')]
  open.morphAttributes.normal = [shift('normal')]
  folded.dispose()
  return open
}
