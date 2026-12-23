import { Color, Vector3 } from 'three'
import { createRandom, randomBetween } from '../../../../alfama-tram/random'
import type { FacePlan } from '../plans/facePlan'
import { bell, mix, smooth } from '../sculpt/forms'
import { GATHERED, HairCanvas } from './hairCanvas'
import type { Scalp } from './scalp'

const COLUMNS = 150
const ROWS = 16
const LOCKS = 30

const lockPhase = (angle: number, share: number) => (angle / (Math.PI * 2)) * LOCKS + 0.42 * Math.sin(share * 3.4 + angle * 2) + 0.35 * Math.sin(angle * 5 + 1.2)

function liftAt(angle: number, share: number) {
  const turn = Math.abs(angle)
  const volume = 0.028 + 0.022 * bell(turn, 0, 0.9) + 0.012 * bell(turn, Math.PI, 0.9)
  const swell = Math.pow(Math.sin(Math.min(1, share * 1.12) * Math.PI * 0.5), 0.8)
  const phase = lockPhase(angle, share)
  const inLock = Math.abs((phase - Math.floor(phase)) * 2 - 1)
  const groove = 1 - Math.pow(inLock, 5)
  return -0.007 + volume * swell * (1 - 0.25 * smooth(0.75, 1, share)) + 0.0115 * groove * smooth(0, 0.16, share) * mix(1, 0.6, share)
}

function addCap(canvas: HairCanvas, scalp: Scalp, plan: FacePlan) {
  const base = new Color(plan.tones.hair)
  const shade = new Color(plan.tones.hairShade)
  const rootTone = new Color(plan.tones.skin).lerp(shade, 0.45)
  const place = new Vector3()
  const normal = new Vector3()
  const spots: Vector3[] = []
  for (let row = 0; row <= ROWS; row++) {
    const share = Math.pow(row / ROWS, 1.35)
    for (let column = 0; column <= COLUMNS; column++) {
      const angle = (column / COLUMNS) * Math.PI * 2 - Math.PI
      const root = scalp.rootAt(angle)
      const level = mix(root, 0.985, share)
      scalp.pointAt(angle, level, place)
      scalp.normalAt(angle, level, normal)
      spots.push(place.clone().addScaledVector(normal, liftAt(angle, share)))
    }
  }
  const width = COLUMNS + 1
  const alongRow = new Vector3()
  const alongColumn = new Vector3()
  const tone = new Color()
  spots.forEach((spot, index) => {
    const row = Math.floor(index / width)
    const column = index % width
    const left = row * width + ((column - 1 + COLUMNS) % COLUMNS)
    const right = row * width + ((column + 1) % COLUMNS)
    alongRow.subVectors(spots[right], spots[left])
    alongColumn.subVectors(spots[Math.min(ROWS, row + 1) * width + column], spots[Math.max(0, row - 1) * width + column])
    normal.crossVectors(alongRow, alongColumn).normalize()
    const phase = lockPhase((column / COLUMNS) * Math.PI * 2 - Math.PI, Math.pow(row / ROWS, 1.35))
    tone.copy(base).lerp(shade, 0.1 + 0.1 * Math.sin(phase * 1.7))
    tone.lerp(rootTone, 0.75 * (1 - smooth(0, 0.11, Math.pow(row / ROWS, 1.35) + 0.03 * Math.sin(phase * 21))))
    canvas.addVertex(spot, normal, alongColumn.normalize(), tone, phase, row / ROWS, GATHERED)
  })
  canvas.addSheet(0, ROWS, COLUMNS, 1, canvas.faces)
  canvas.addSheet(0, ROWS, COLUMNS, 2, canvas.shadowFaces)
}

function addLooseStrands(canvas: HairCanvas, scalp: Scalp, plan: FacePlan) {
  const random = createRandom(plan.seed)
  const base = new Color(plan.tones.hair)
  const light = new Color(plan.tones.hairLight)
  const rootTone = new Color(plan.tones.skin).lerp(base, 0.55)
  const point = new Vector3()
  const normal = new Vector3()
  for (let index = 0; index < 160; index++) {
    const angle = randomBetween(random, -Math.PI, Math.PI)
    const root = scalp.rootAt(angle)
    const isBaby = index % 5 !== 0
    const from = isBaby ? -0.03 * random() : random() * 0.5
    const reach = isBaby ? randomBetween(random, 0.1, 0.24) : randomBetween(random, 0.3, 0.6)
    const drift = randomBetween(random, -0.1, 0.1)
    const lift = isBaby ? randomBetween(random, 0.001, 0.007) : randomBetween(random, 0.004, 0.016)
    const path = Array.from({ length: 5 }, (_, step) => {
      const share = step / 4
      const along = from + reach * share
      const level = mix(root, 0.985, Math.min(1, along))
      const turned = angle + drift * share * share
      scalp.pointAt(turned, level, point)
      scalp.normalAt(turned, level, normal)
      return point.clone().addScaledVector(normal, Math.max(0.002, liftAt(turned, Math.max(0, along))) + lift * Math.sin(Math.PI * Math.min(1, share * 0.9 + 0.1)))
    })
    canvas.addLock({ path, girth: along => (isBaby ? 0.0016 : 0.0014) * Math.sin(Math.PI * (along * 0.9 + 0.08)), sides: 3, color: isBaby ? rootTone : base, tip: random() < 0.4 ? light : base, outward: normal, isFine: true })
  }
}

function addTempleWisps(canvas: HairCanvas, scalp: Scalp, plan: FacePlan) {
  const random = createRandom(plan.seed + 5)
  const base = new Color(plan.tones.hair)
  const light = new Color(plan.tones.hairLight)
  const start = new Vector3()
  const normal = new Vector3()
  for (const sign of [1, -1]) {
    for (let index = 0; index < 4; index++) {
      const angle = sign * randomBetween(random, 1.2, 1.5)
      scalp.pointAt(angle, scalp.rootAt(angle) + 0.02, start)
      scalp.normalAt(angle, scalp.rootAt(angle), normal)
      const length = randomBetween(random, 0.045, 0.085)
      const curl = randomBetween(random, 0.008, 0.016)
      const phase = random() * 2
      const path = Array.from({ length: 11 }, (_, step) => {
        const share = step / 10
        return start.clone().addScaledVector(normal, 0.004 + 0.022 * share).add(new Vector3(0, -length * share, curl * 1.6 * Math.sin(share * 5 + phase) * share + 0.012 * share))
      })
      canvas.addLock({ path, girth: along => 0.0011 * (1 - along * 0.85), sides: 3, color: base, tip: light, outward: normal, isFine: true })
    }
  }
}

function addBun(canvas: HairCanvas, plan: FacePlan) {
  const base = new Color(plan.tones.hair)
  const shade = new Color(plan.tones.hairShade)
  const light = new Color(plan.tones.hairLight)
  const centre = new Vector3(0, 1.035, -0.185)
  const axis = new Vector3(0, 0.86, -0.51).normalize()
  const right = new Vector3(1, 0, 0)
  const forward = new Vector3().crossVectors(right, axis).normalize()
  const spiral = (share: number, strand: number) => {
    const turn = share * Math.PI * 4.6 + 0.6
    const twist = share * 26 + (strand * Math.PI * 2) / 3
    const reach = mix(0.118, 0.012, Math.pow(share, 1.25)) + Math.cos(twist) * 0.024
    const height = mix(-0.045, 0.092, smooth(0, 1, share)) + Math.sin(twist) * 0.024
    return centre.clone().addScaledVector(right, Math.cos(turn) * reach).addScaledVector(forward, Math.sin(turn) * reach).addScaledVector(axis, height)
  }
  for (let strand = 0; strand < 3; strand++) {
    const path = Array.from({ length: 58 }, (_, step) => spiral(step / 57, strand))
    canvas.addLock({ path, girth: along => 0.041 * mix(1, 0.62, along) * smooth(0, 0.05, along) + 0.002, sides: 8, castsShadow: true, color: base.clone().lerp(shade, strand * 0.12), tip: base })
  }
  const random = createRandom(plan.seed + 11)
  for (let index = 0; index < 26; index++) {
    const from = random() * 0.7
    const strand = Math.floor(random() * 3)
    const lift = randomBetween(random, 1.12, 1.32)
    const path = Array.from({ length: 8 }, (_, step) => {
      const share = step / 7
      const spot = spiral(from + share * 0.09, strand)
      return spot.sub(centre).multiplyScalar(1 + (lift - 1) * Math.sin(Math.PI * share) + 0.18).add(centre)
    })
    canvas.addLock({ path, girth: along => 0.0018 * Math.sin(Math.PI * (along * 0.9 + 0.05)), sides: 3, color: base, tip: light, outward: axis, isFine: true })
  }
}

export function growGatheredHair(plan: FacePlan, scalp: Scalp) {
  const canvas = new HairCanvas()
  addCap(canvas, scalp, plan)
  addLooseStrands(canvas, scalp, plan)
  addTempleWisps(canvas, scalp, plan)
  addBun(canvas, plan)
  return { always: canvas.build(), bareheaded: null }
}
