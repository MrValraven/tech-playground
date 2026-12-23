import { CatmullRomCurve3, SphereGeometry, TubeGeometry, Vector3 } from 'three'
import { GREEN_FOLIAGE, growFoliage } from './district'
import type { District } from './district'
import { framedPanel, latheProfile, placeAt } from './geometryKit'
import { randomBetween } from './random'

const TREE_GREENS = ['#4c7a35', '#5f8f3f', '#3c6a30', '#7aa64a', '#8ab356'] as const
export const JACARANDA_VIOLETS = ['#8d6fc4', '#a488d6', '#7a5cb3', '#b8a0e2', '#6d8a44'] as const
const PINE_GREENS = ['#3f5f2c', '#4f7136', '#35522a', '#5f8040'] as const
const CYPRESS_GREENS = ['#274a2c', '#315a34', '#1f3f27', '#3b6539'] as const

export function growBranch({ parts }: District, points: Vector3[], radius: number) {
  parts.add('bark', new TubeGeometry(new CatmullRomCurve3(points), 12, radius, 8))
}

function frameTreePit({ parts }: District, x: number, ground: number, z: number) {
  parts.add('stone', framedPanel(1.5, 1.5, 0.16, 0.14).rotateX(-Math.PI / 2), { frame: placeAt(x, ground + 0.06, z + 0.75) })
}

export function plantTree(district: District, x: number, ground: number, z: number, colors: readonly string[] = TREE_GREENS) {
  const { random } = district
  const crownBase = new Vector3(x + 0.15, ground + 2, z)
  growBranch(district, [new Vector3(x, ground - 0.1, z), new Vector3(x - 0.08, ground + 0.9, z + 0.06), crownBase], 0.15)
  const clusters = 9
  for (let cluster = 0; cluster < clusters; cluster++) {
    const angle = (cluster / clusters) * Math.PI * 2 * 1.6
    const reach = cluster === 0 ? 0 : randomBetween(random, 0.75, 1.25)
    const center = new Vector3(
      crownBase.x + Math.cos(angle) * reach,
      crownBase.y + randomBetween(random, 0.75, 1.75) + (cluster === 0 ? 0.6 : 0),
      crownBase.z + Math.sin(angle) * reach
    )
    growBranch(district, [crownBase, crownBase.clone().lerp(center, 0.55).add(new Vector3(0, 0.1, 0)), center], 0.055)
    growFoliage(district, {
      center,
      reach: new Vector3(0.85, 0.62, 0.85),
      count: 340,
      colors,
      leafSize: 0.165,
      hollowness: 0.45,
    })
  }
  frameTreePit(district, x, ground, z)
}

export function plantOrangeTree(district: District, x: number, ground: number, z: number) {
  const { parts, random } = district
  parts.add('stone', latheProfile([[0.26, 0], [0.36, 0.08], [0.42, 0.5], [0.47, 0.56], [0.47, 0.64], [0.38, 0.64], [0.36, 0.56], [0, 0.56]], 20), {
    frame: placeAt(x, ground, z),
  })
  growBranch(district, [new Vector3(x, ground + 0.5, z), new Vector3(x + 0.02, ground + 1.1, z), new Vector3(x, ground + 1.6, z)], 0.05)
  const center = new Vector3(x, ground + 1.95, z)
  growFoliage(district, { center, reach: new Vector3(0.62, 0.6, 0.62), count: 420, colors: GREEN_FOLIAGE, leafSize: 0.15, hollowness: 0.4 })
  for (let orange = 0; orange < 14; orange++) {
    const angle = random() * Math.PI * 2
    const height = randomBetween(random, -0.6, 0.6)
    const ring = Math.sqrt(1 - height * height) * 0.62
    parts.add('wood', new SphereGeometry(0.065, 10, 8), {
      frame: placeAt(x + Math.cos(angle) * ring, center.y + height * 0.6, z + Math.sin(angle) * ring),
      color: '#ef8a1d',
    })
  }
}

export function plantCypress(district: District, x: number, ground: number, z: number, height: number) {
  growBranch(district, [new Vector3(x, ground, z), new Vector3(x, ground + 0.6, z), new Vector3(x, ground + 1.2, z)], 0.1)
  const layers = 9
  for (let layer = 0; layer < layers; layer++) {
    const share = layer / (layers - 1)
    const spread = 0.72 * Math.sin(Math.PI * (0.2 + share * 0.76)) + 0.06
    growFoliage(district, {
      center: new Vector3(x, ground + 0.9 + share * (height - 1.2), z),
      reach: new Vector3(spread, height / layers, spread),
      count: 190,
      colors: CYPRESS_GREENS,
      leafSize: 0.17,
      hollowness: 0.6,
    })
  }
}

export function plantUmbrellaPine(district: District, x: number, ground: number, z: number, height: number) {
  const { random } = district
  const lean = randomBetween(random, -0.5, 0.5)
  const crown = new Vector3(x + lean, ground + height, z)
  growBranch(district, [new Vector3(x, ground - 0.4, z), new Vector3(x + lean * 0.2, ground + height * 0.45, z), crown.clone().add(new Vector3(0, -0.5, 0))], 0.13)
  const clusters = 5
  for (let cluster = 0; cluster < clusters; cluster++) {
    const angle = (cluster / clusters) * Math.PI * 2 + lean
    const spread = cluster === 0 ? 0 : height * 0.24
    const center = crown.clone().add(new Vector3(Math.cos(angle) * spread, randomBetween(random, -0.15, 0.25), Math.sin(angle) * spread))
    growFoliage(district, {
      center,
      reach: new Vector3(height * 0.27, height * 0.09, height * 0.27),
      count: 210,
      colors: PINE_GREENS,
      leafSize: 0.23,
      hollowness: 0.35,
    })
  }
}
