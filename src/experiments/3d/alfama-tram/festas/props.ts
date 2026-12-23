import {
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  IcosahedronGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three'
import type { Vector3Tuple } from 'three'
import { block, latheProfile, roundedOutline } from '../geometryKit'
import { createRandom, randomBetween } from '../random'
import { bentTube, fuse, rod, shape, stretched } from './workshop'

function fromTriangles(points: number[]) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(points), 3))
  geometry.computeVertexNormals()
  return geometry
}

function createChair() {
  const outline = roundedOutline(
    [new Vector2(-0.21, -0.2), new Vector2(0.21, -0.2), new Vector2(0.23, 0.22), new Vector2(-0.23, 0.22)],
    0.08
  )
  const seat = new ExtrudeGeometry(outline, { depth: 0.014, bevelEnabled: false, curveSegments: 3 })
    .rotateX(-Math.PI / 2)
    .translate(0, 0.44, 0)
  const rightHalf: Vector3Tuple[] = [
    [0.22, 0, 0.23],
    [0.235, 0.34, 0.225],
    [0.25, 0.62, 0.2],
    [0.255, 0.68, 0.1],
    [0.25, 0.7, -0.08],
    [0.17, 0.74, -0.235],
  ]
  const leftHalf = rightHalf.map(([x, y, z]): Vector3Tuple => [-x, y, z]).reverse()
  const arms = bentTube([...rightHalf, [0, 0.755, -0.28], ...leftHalf], 0.012, 34, 5)
  const backArc = { start: Math.PI - 0.85, length: 1.7 }
  const back = new CylinderGeometry(0.29, 0.275, 0.17, 10, 1, true, backArc.start, backArc.length).translate(0, 0.655, 0.005)
  return fuse([
    shape('paint', '#ffffff', [
      seat,
      back,
      arms,
      ...[-1, 1].map(side => rod([side * 0.2, 0, -0.27], [side * 0.215, 0.72, -0.15], 0.012, 5)),
      ...[-1, 1].map(side => rod([side * 0.232, 0.43, 0.22], [side * 0.21, 0.43, -0.2], 0.01, 4)),
    ]),
  ])
}

function createFruit() {
  return shape('skin', '#ffffff', new IcosahedronGeometry(1, 1), (position, _, color) => {
    color.multiplyScalar(0.8 + position.y * 0.2)
  })
}

function createCoffee() {
  return fuse([
    shape('ceramic', '#f7f3ea', [
      latheProfile([[0.001, 0.006], [0.04, 0.004], [0.068, 0.014]], 12),
      latheProfile([[0.018, 0.012], [0.03, 0.022], [0.037, 0.06], [0.034, 0.06], [0.03, 0.046]], 12),
      new TorusGeometry(0.014, 0.004, 4, 8).translate(0.047, 0.04, 0),
    ]),
    shape('enamel', '#3a2012', new CircleGeometry(0.033, 12).rotateX(-Math.PI / 2).translate(0, 0.05, 0)),
  ])
}

function createTumbler() {
  return fuse([
    shape('ceramic', '#ffffff', latheProfile([[0.022, 0.002], [0.026, 0.004], [0.034, 0.1], [0.032, 0.1], [0.026, 0.012]], 10)),
    shape('ceramic', '#e9a24a', latheProfile([[0.001, 0.072], [0.0305, 0.072], [0.025, 0.01]], 10)),
  ])
}

function createBottle() {
  return fuse([
    shape(
      'enamel',
      '#ffffff',
      latheProfile([[0.001, 0], [0.036, 0.002], [0.038, 0.02], [0.038, 0.17], [0.03, 0.205], [0.014, 0.235], [0.0125, 0.29], [0.0155, 0.292], [0.0155, 0.306], [0.001, 0.308]], 10),
      (position, _, color) => {
        const isLabel = position.y > 0.05 && position.y < 0.06
        color.multiplyScalar(isLabel ? 1.4 : 1)
      }
    ),
  ])
}

function createCustardTart() {
  const random = createRandom(12)
  const crust = latheProfile([[0.022, 0], [0.034, 0.018], [0.036, 0.02], [0.031, 0.018]], 14)
  const custard = new CircleGeometry(0.031, 12).rotateX(-Math.PI / 2).translate(0, 0.019, 0)
  return fuse([
    shape('crust', '#d99a4a', crust),
    shape('skin', '#f4bf45', custard, (_, __, color) => {
      if (random() > 0.66) color.multiplyScalar(0.35)
    }),
  ])
}

function createLoaf() {
  const loaf = stretched(new IcosahedronGeometry(1, 2), 0.1, 0.05, 0.058)
  return shape('crust', '#d08a43', loaf, (position, _, color) => {
    const slash = Math.abs(Math.sin(position.x * 62 + position.z * 20))
    const isTop = position.y > 0.02
    if (isTop && slash < 0.35) color.lerp(new Color('#f3dcaa'), 0.75)
    else color.multiplyScalar(0.75 + position.y * 5)
  })
}

const SARDINE_RINGS: [number, number, number][] = [
  [-0.09, 0.002, 0.002],
  [-0.078, 0.011, 0.008],
  [-0.05, 0.019, 0.012],
  [-0.01, 0.0215, 0.013],
  [0.035, 0.016, 0.01],
  [0.066, 0.007, 0.0045],
]

function createSardine() {
  const sides = 7
  const points: number[] = []
  const pointOn = (ring: number, side: number) => {
    const [along, tall, wide] = SARDINE_RINGS[ring]
    const angle = (side / sides) * Math.PI * 2
    return [along, Math.cos(angle) * wide, Math.sin(angle) * tall]
  }
  for (let ring = 0; ring < SARDINE_RINGS.length - 1; ring++) {
    for (let side = 0; side < sides; side++) {
      points.push(...pointOn(ring, side), ...pointOn(ring + 1, side + 1), ...pointOn(ring + 1, side))
      points.push(...pointOn(ring, side), ...pointOn(ring, side + 1), ...pointOn(ring + 1, side + 1))
    }
  }
  const body = fromTriangles(points)
  const tail = fromTriangles([
    0.06, 0.002, 0, 0.098, 0.002, -0.024, 0.08, 0.002, 0,
    0.06, 0.002, 0, 0.08, 0.002, 0, 0.098, 0.002, 0.024,
    -0.005, 0.004, 0.019, 0.02, 0.004, 0.027, 0.022, 0.004, 0.016,
  ])
  const eye = new IcosahedronGeometry(0.0034, 0).translate(-0.074, 0.007, -0.002)
  return fuse([
    shape('scales', '#dfe5e8', body, (position, _, color) => {
      const back = Math.min(1, Math.max(0, (position.z + 0.004) * 60))
      color.lerp(new Color('#3f5b72'), back)
    }),
    shape('scales', '#7f8f98', tail),
    shape('enamel', '#14161a', eye),
  ])
}

function createLeafyHead() {
  const random = createRandom(87)
  const points: number[] = []
  const heart = new Vector3(0, 0.03, 0)
  const leafRings = [
    { count: 7, reach: 0.15, rise: 0.05 },
    { count: 6, reach: 0.115, rise: 0.105 },
    { count: 5, reach: 0.07, rise: 0.135 },
  ]
  for (const { count, reach, rise } of leafRings) {
    for (let leaf = 0; leaf < count; leaf++) {
      const angle = ((leaf + random() * 0.4) / count) * Math.PI * 2 + rise * 20
      const spread = Math.PI / count + 0.12
      const at = (turn: number, distance: number, height: number) => [
        heart.x + Math.cos(angle + turn) * distance,
        heart.y + height,
        heart.z + Math.sin(angle + turn) * distance,
      ]
      const ruffle = randomBetween(random, 0.85, 1.12)
      const root = at(0, 0.012, 0)
      const left = at(-spread, reach * 0.72, rise * 0.8 + 0.015)
      const right = at(spread, reach * 0.72, rise * 0.8 - 0.006)
      const tip = at(0, reach * ruffle, rise * ruffle)
      const middle = at(0, reach * 0.66, rise * 0.62)
      points.push(...root, ...middle, ...left, ...root, ...right, ...middle, ...middle, ...tip, ...left, ...middle, ...right, ...tip)
    }
  }
  return shape('foliage', '#ffffff', fromTriangles(points), (position, _, color) => {
    const fromHeart = Math.hypot(position.x, position.z)
    color.multiplyScalar(0.62 + fromHeart * 3.6)
  })
}

function createBloom() {
  const points: number[] = []
  for (const { count, reach, rise, offset } of [
    { count: 8, reach: 0.047, rise: 0.012, offset: 0 },
    { count: 7, reach: 0.034, rise: 0.028, offset: 0.4 },
    { count: 5, reach: 0.018, rise: 0.038, offset: 0.2 },
  ]) {
    for (let petal = 0; petal < count; petal++) {
      const angle = (petal / count) * Math.PI * 2 + offset
      const spread = (Math.PI / count) * 0.92
      const at = (turn: number, distance: number, height: number) => [
        Math.cos(angle + turn) * distance,
        height,
        Math.sin(angle + turn) * distance,
      ]
      const root = [0, 0, 0]
      const left = at(-spread * 0.96, reach * 0.93, rise)
      const right = at(spread * 0.96, reach * 0.93, rise)
      const tip = at(0, reach * 1.04, rise + 0.002)
      points.push(...root, ...tip, ...left, ...root, ...right, ...tip)
    }
  }
  return shape('foliage', '#ffffff', fromTriangles(points), (position, _, color) => {
    color.multiplyScalar(0.62 + Math.hypot(position.x, position.z) * 9)
  })
}

function createSprig() {
  const random = createRandom(61)
  const points: number[] = []
  for (let blade = 0; blade < 13; blade++) {
    const angle = (blade / 13) * Math.PI * 2 + random() * 0.4
    const lean = randomBetween(random, 0.04, 0.17)
    const height = randomBetween(random, 0.2, 0.34)
    const side = new Vector3(-Math.sin(angle), 0, Math.cos(angle)).multiplyScalar(0.022)
    const middle = [Math.cos(angle) * lean * 0.5, height * 0.6, Math.sin(angle) * lean * 0.5]
    const tip = [Math.cos(angle) * lean, height, Math.sin(angle) * lean]
    points.push(0, 0, 0, middle[0] + side.x, middle[1], middle[2] + side.z, middle[0] - side.x, middle[1], middle[2] - side.z)
    points.push(middle[0] - side.x, middle[1], middle[2] - side.z, middle[0] + side.x, middle[1], middle[2] + side.z, ...tip)
  }
  return shape('foliage', '#ffffff', fromTriangles(points), (position, _, color) => {
    color.multiplyScalar(0.55 + position.y * 1.7)
  })
}

function createBasilPot() {
  const random = createRandom(13)
  const bushRadius = 0.115
  const bushHeight = 0.225
  const leaves: number[] = []
  const direction = new Vector3()
  const across = new Vector3()
  const along = new Vector3()
  const leafTotal = 150
  for (let leaf = 0; leaf < leafTotal; leaf++) {
    const height = 1 - ((leaf + 0.5) / leafTotal) * 1.72
    const ring = Math.sqrt(1 - height * height)
    const angle = leaf * 2.39996
    direction.set(Math.cos(angle) * ring, height, Math.sin(angle) * ring)
    along.set(random() - 0.5, random() - 0.5, random() - 0.5).cross(direction).normalize()
    across.crossVectors(direction, along)
    const base = direction.clone().multiplyScalar(bushRadius * randomBetween(random, 0.92, 1.08))
    base.y += bushHeight
    const corner = (alongReach: number, acrossReach: number, lift: number) =>
      base.clone().addScaledVector(along, alongReach).addScaledVector(across, acrossReach).addScaledVector(direction, lift).toArray()
    const back = corner(-0.017, 0, -0.004)
    const left = corner(0, -0.011, 0.005)
    const right = corner(0, 0.011, 0.005)
    const tip = corner(0.018, 0, 0.008)
    leaves.push(...back, ...right, ...left, ...left, ...right, ...tip)
  }
  const carnation: number[] = []
  const carnationSpot = [0.02, 0.4, 0.045]
  for (let ruffle = 0; ruffle < 22; ruffle++) {
    const angle = ruffle * 2.39996
    const reach = 0.012 + (ruffle / 22) * 0.028
    const lift = 0.022 - (ruffle / 22) * 0.022
    const at = (turn: number, distance: number, height: number) => [
      carnationSpot[0] + Math.cos(angle + turn) * distance,
      carnationSpot[1] + height,
      carnationSpot[2] + Math.sin(angle + turn) * distance,
    ]
    carnation.push(...at(0, 0.002, 0), ...at(0.5, reach, lift), ...at(-0.5, reach, lift + 0.006))
  }
  return fuse([
    shape('stone', '#b9633c', [
      new CylinderGeometry(0.082, 0.06, 0.12, 12).translate(0, 0.06, 0),
      new CylinderGeometry(0.092, 0.092, 0.03, 12).translate(0, 0.125, 0),
    ]),
    shape('foliage', '#2c5a24', new IcosahedronGeometry(bushRadius * 0.94, 1).translate(0, bushHeight, 0)),
    shape('foliage', '#5f9a3c', fromTriangles(leaves), (_, normal, color) => {
      color.multiplyScalar(0.78 + normal.y * 0.32)
    }),
    shape('iron', '#4d6b3a', rod([0.01, 0.3, 0.03], [0.02, 0.4, 0.045], 0.0025, 4)),
    shape('chalk', '#ffffff', fromTriangles(carnation), (position, _, color) => {
      color.set('#e23a4e').multiplyScalar(0.7 + (position.y - 0.4) * 16)
    }),
  ])
}

function createCrate() {
  const slats = [0.05, 0.125]
  return shape('wood', '#ffffff', [
    block(0.5, 0.012, 0.34, 0, 0.012, 0),
    ...slats.flatMap(height => [
      block(0.52, 0.052, 0.01, 0, height, 0.175),
      block(0.52, 0.052, 0.01, 0, height, -0.175),
      block(0.01, 0.052, 0.34, 0.255, height, 0),
      block(0.01, 0.052, 0.34, -0.255, height, 0),
    ]),
    ...[-1, 1].flatMap(side => [-1, 1].map(end => block(0.025, 0.165, 0.025, side * 0.237, 0.0825, end * 0.157))),
  ])
}

function createBucket() {
  return fuse([
    shape('zinc', '#ffffff', [
      latheProfile([[0.001, 0.01], [0.095, 0.01], [0.13, 0.3], [0.137, 0.305], [0.13, 0.31], [0.122, 0.3]], 14),
      latheProfile([[0.118, 0.17], [0.124, 0.178], [0.12, 0.186]], 14),
    ]),
    shape('foliage', '#33501f', new CircleGeometry(0.12, 12).rotateX(-Math.PI / 2).translate(0, 0.26, 0)),
  ])
}

export const propDefinitions = {
  chair: { geometry: createChair(), hasShadow: true, isGlass: false },
  fruit: { geometry: createFruit(), hasShadow: false, isGlass: false },
  coffee: { geometry: createCoffee(), hasShadow: false, isGlass: false },
  tumbler: { geometry: createTumbler(), hasShadow: false, isGlass: true },
  bottle: { geometry: createBottle(), hasShadow: false, isGlass: false },
  custardTart: { geometry: createCustardTart(), hasShadow: false, isGlass: false },
  loaf: { geometry: createLoaf(), hasShadow: false, isGlass: false },
  sardine: { geometry: createSardine(), hasShadow: false, isGlass: false },
  leafyHead: { geometry: createLeafyHead(), hasShadow: false, isGlass: false },
  bloom: { geometry: createBloom(), hasShadow: false, isGlass: false },
  sprig: { geometry: createSprig(), hasShadow: false, isGlass: false },
  basilPot: { geometry: createBasilPot(), hasShadow: true, isGlass: false },
  crate: { geometry: createCrate(), hasShadow: true, isGlass: false },
  bucket: { geometry: createBucket(), hasShadow: true, isGlass: false },
}

export type PropName = keyof typeof propDefinitions
