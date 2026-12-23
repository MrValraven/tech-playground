import { Color, Vector3 } from 'three'
import { createRandom, randomBetween } from '../../../../alfama-tram/random'
import type { FacePlan } from '../plans/facePlan'
import { createCurve, mix, smooth } from '../sculpt/forms'
import { capEdgeAt } from '../wear/cap'
import { HairCanvas } from './hairCanvas'

const RINGLETS = 238
const RINGLET_STEPS = 9
const REACH = 1.6
const WISPS = 36
const TEMPLE_CURLS = 14
const WISP_STEPS = 8
const FILL_CURLS = 56
const CAP_EDGE_CURLS = 15
const TEMPLE_FILLS = 11
const FILL_STEPS = 6
const TOP = 1.12
const LOWEST = 0.13
const HALO = { y: 0.55, side: 0.462, rise: 0.57, front: 0.45, back: 0.49, z: -0.06 }
const UNDERGROWTH = 0.021
const GOLDEN_ANGLE = 2.399963

interface Nesting {
  buried: number
  spill: number
}

const hemAt = createCurve([
  [0, 0.81],
  [0.45, 0.805],
  [0.8, 0.745],
  [1.05, 0.64],
  [1.25, 0.51],
  [1.42, 0.44],
  [1.62, 0.41],
  [1.9, 0.25],
  [2.3, 0.165],
  [3.15, LOWEST],
])

function haloAt(angle: number, y: number, target: Vector3) {
  const climb = Math.min(1, (y - HALO.y) / HALO.rise)
  const reach = Math.sqrt(1 - climb * climb)
  const forward = Math.cos(angle)
  return target.set(Math.sin(angle) * HALO.side * reach, y, HALO.z + forward * reach * (forward > 0 ? HALO.front : HALO.back))
}

const outwardFrom = ({ x, y, z }: Vector3, target: Vector3) => target.set(x / HALO.side ** 2, (y - HALO.y) / HALO.rise ** 2, (z - HALO.z) / HALO.front ** 2).normalize()

function addUndergrowth(canvas: HairCanvas, color: Color, isUnderCap: boolean) {
  const columns = 44
  const rows = 9
  const start = canvas.count
  const place = new Vector3()
  const normal = new Vector3()
  const flow = new Vector3(0, 1, 0)
  const shadow = color.clone().multiplyScalar(0.22)
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      const angle = (column / columns) * Math.PI * 2 - Math.PI
      const hem = hemAt(Math.abs(angle)) + 0.04 + 0.045 * smooth(0.6, 0.85, Math.abs(angle)) * smooth(1.6, 1.2, Math.abs(angle))
      const edge = Math.max(hem + 0.01, capEdgeAt(Math.cos(angle) * 0.4) + (isUnderCap ? 0 : -0.05))
      const share = Math.max(0, (row - 1) / (rows - 1))
      const y = isUnderCap ? mix(hem, edge, share) : mix(edge, TOP, Math.sin(share * Math.PI * 0.5))
      haloAt(angle, y, place)
      outwardFrom(place, normal)
      const isTucked = isUnderCap && (row === 0 || row === rows)
      const tuck = isTucked ? 0.74 : 0.93 + 0.025 * Math.sin(angle * 9 + y * 31) * Math.sin(y * 24 - angle * 4)
      place.set(place.x * tuck, isUnderCap && row === 0 ? y + 0.05 : HALO.y + (y - HALO.y) * (isTucked ? 1 : 0.94), HALO.z + (place.z - HALO.z) * tuck)
      const isShaded = isUnderCap && (row < (Math.abs(angle) < 1.8 ? 6 : 2) || row === rows)
      canvas.addVertex(place, normal, flow, isShaded ? shadow : color, column, row / rows, UNDERGROWTH)
    }
  }
  canvas.addSheet(start, rows, columns, 1, canvas.faces)
  canvas.addSheet(start, rows, columns, 2, canvas.shadowFaces)
}

export function growCurls(plan: FacePlan) {
  const random = createRandom(plan.seed)
  const always = new HairCanvas()
  const bareheaded = new HairCanvas()
  const base = new Color(plan.tones.hair)
  const shade = new Color(plan.tones.hairShade)
  const light = new Color(plan.tones.hairLight)
  const crease = shade.clone().multiplyScalar(0.62)
  const depth = shade.clone().lerp(base, 0.2)
  addUndergrowth(always, depth, true)
  addUndergrowth(bareheaded, depth, false)
  const fillRandom = createRandom(plan.seed + 11)
  const root = new Vector3()
  const normal = new Vector3()
  const hanging = new Vector3()
  const sideways = new Vector3()
  const crown = new Vector3(0.02, 1, -0.12)

  const addCurl = (angle: number, y: number, size: number, isWisp: boolean) => {
    haloAt(angle, y, root)
    outwardFrom(root, normal)
    const canvas = y < capEdgeAt(root.z) - 0.035 ? always : bareheaded
    sideways.crossVectors(crown, normal).normalize()
    hanging
      .crossVectors(sideways, normal)
      .addScaledVector(sideways, randomBetween(random, -0.75, 0.75))
      .addScaledVector(normal, randomBetween(random, -0.1, 0.45))
      .normalize()
    const across = new Vector3().crossVectors(hanging, normal).normalize()
    const steps = isWisp ? WISP_STEPS : RINGLET_STEPS
    const winding = (isWisp ? randomBetween(random, 1.8, 3.4) : randomBetween(random, 2.6, 4.4)) * (random() < 0.5 ? 1 : -1)
    const tightening = randomBetween(random, 1.25, 1.9)
    const spring = randomBetween(random, 0.012, 0.034)
    const flick = randomBetween(random, -0.03, 0.022)
    const spot = root.clone().addScaledVector(normal, randomBetween(random, -0.03, 0.004)).addScaledVector(hanging, -size * 0.35)
    const path = Array.from({ length: steps + 1 }, (_, step) => {
      const share = step / steps
      const heading = winding * (Math.pow(share, tightening) - 0.3)
      if (step > 0) spot.addScaledVector(hanging, (Math.cos(heading) * size * REACH) / steps).addScaledVector(across, (Math.sin(heading) * size * REACH) / steps)
      return spot.clone().addScaledVector(normal, Math.sin(share * Math.PI) * spring + share * share * flick)
    })
    const girth = size * (isWisp ? 0.085 : randomBetween(random, 0.21, 0.255))
    const tone = base.clone().lerp(random() < 0.4 ? shade : light, random() * 0.4)
    canvas.addLock({
      path,
      girth: share => girth * smooth(-0.22, 0.2, share) * (1 - 0.88 * Math.pow(smooth(0.4, 1, share), 1.3)),
      sides: 3,
      flatness: 1,
      color: tone.clone().lerp(shade, 0.6),
      tip: tone.clone().lerp(light, 0.3),
      outward: normal,
      leaning: normal,
      crease,
    })
  }

  const addSmallCurl = (angle: number, y: number, size: number, { buried, spill }: Nesting) => {
    haloAt(angle, y, root)
    outwardFrom(root, normal)
    const canvas = y < capEdgeAt(root.z) - 0.03 || spill > 0 ? always : bareheaded
    sideways.crossVectors(crown, normal).normalize()
    const swing = spill > 0 ? 0.7 : 1.2
    hanging.crossVectors(sideways, normal).addScaledVector(sideways, randomBetween(fillRandom, -swing, swing)).normalize()
    const across = new Vector3().crossVectors(hanging, normal).normalize()
    const bend = randomBetween(fillRandom, 1.6, 3) * (fillRandom() < 0.5 ? 1 : -1)
    const spot = root.clone().addScaledVector(normal, -buried).addScaledVector(hanging, spill > 0 ? 0 : -size * 0.45)
    const path = Array.from({ length: FILL_STEPS + 1 }, (_, step) => {
      const share = step / FILL_STEPS
      const heading = bend * (share - 0.5)
      if (step > 0) spot.addScaledVector(hanging, (Math.cos(heading) * size) / FILL_STEPS).addScaledVector(across, (Math.sin(heading) * size) / FILL_STEPS)
      return spot.clone().addScaledVector(normal, Math.sin(share * Math.PI) * 0.012 + spill * Math.sin(share * Math.PI * 0.7))
    })
    const girth = size * randomBetween(fillRandom, 0.13, 0.17)
    const tone = base.clone().lerp(shade, randomBetween(fillRandom, 0.1, 0.55))
    canvas.addLock({ path, girth: share => girth * (0.12 + 0.88 * Math.sin(Math.PI * mix(0.12, 1, share))), sides: 3, color: tone, tip: tone, outward: normal, leaning: normal, crease })
  }

  let grown = 0
  for (let index = 0; grown < RINGLETS; index++) {
    const angle = ((index * GOLDEN_ANGLE) % (Math.PI * 2)) - Math.PI
    const y = mix(TOP - 0.004, LOWEST, (index * 0.7548777) % 1)
    const above = y - hemAt(Math.abs(angle))
    if (above < 0.012) continue
    const isLarge = random() < 0.42
    addCurl(angle, y, (isLarge ? randomBetween(random, 0.12, 0.165) : randomBetween(random, 0.075, 0.115)) * mix(0.62, 1, smooth(0, 0.16, above)), false)
    grown++
  }
  for (let index = 0; index < TEMPLE_CURLS; index++) {
    const angle = mix(0.72, 1.45, (Math.floor(index / 2) + random()) / (TEMPLE_CURLS / 2)) * (index % 2 === 0 ? 1 : -1)
    addCurl(angle, hemAt(Math.abs(angle)) + randomBetween(random, 0.02, 0.06), randomBetween(random, 0.085, 0.12), false)
  }
  for (let index = 0; index < WISPS; index++) {
    const angle = ((index + random()) / WISPS) * Math.PI * 2 - Math.PI
    const hem = hemAt(Math.abs(angle))
    addCurl(angle, index % 2 === 0 ? hem + 0.015 : mix(hem, TOP, random()), randomBetween(random, 0.07, 0.12), true)
  }
  let filled = 0
  for (let index = 0; filled < FILL_CURLS; index++) {
    const angle = (((index + 0.5) * GOLDEN_ANGLE) % (Math.PI * 2)) - Math.PI
    const y = mix(TOP - 0.03, LOWEST, (index * 0.5698403) % 1)
    if (y - hemAt(Math.abs(angle)) < 0.03) continue
    addSmallCurl(angle, y, randomBetween(fillRandom, 0.13, 0.19), { buried: 0.027, spill: 0 })
    filled++
  }
  for (const sign of [1, -1]) {
    for (let index = 0; index < CAP_EDGE_CURLS; index++) {
      const angle = sign * mix(0.93, 3.05, (index + fillRandom() * 0.7) / CAP_EDGE_CURLS)
      haloAt(angle, 0.72, root)
      addSmallCurl(angle, capEdgeAt(root.z) - randomBetween(fillRandom, 0.012, 0.03), randomBetween(fillRandom, 0.13, 0.18) * (index === 0 ? 0.7 : 1), { buried: 0.08, spill: 0.085 })
    }
    for (let index = 0; index < TEMPLE_FILLS; index++) {
      const share = (index + fillRandom() * 0.6) / TEMPLE_FILLS
      const angle = sign * mix(0.88, 1.62, share)
      addSmallCurl(angle, hemAt(Math.abs(angle)) + randomBetween(fillRandom, 0.03, 0.13), randomBetween(fillRandom, 0.12, 0.17), { buried: randomBetween(fillRandom, 0.045, 0.085), spill: 0 })
    }
  }
  return { always: always.build(), bareheaded: bareheaded.build() }
}
