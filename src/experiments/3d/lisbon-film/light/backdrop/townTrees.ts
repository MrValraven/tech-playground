import { Color, IcosahedronGeometry, MathUtils, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from 'three'
import { createRandom, pickFrom, randomBetween } from '../../../alfama-tram/random'
import { greenShareAt } from './townGround'
import { plantInstances, splitIntoBlocks } from './townBlocks'
import type { TownHouse } from './townHouses'
import { settleInTown } from './townMaterial'
import type { TownPaint, TownSettings } from './townMaterial'
import { BACK_EDGE, beyondEdge, shoreZ, townHeight } from './townPlan'

const COUNT = 300
const MOST_IN_ONE_GROVE = 80
const GREENS = ['#4a5f2e', '#3c5529', '#5f7038', '#6e7a40', '#34492a', '#58683a'] as const
const CELL = 12

const treePaint: TownPaint = {
  paintSurface: `
    vec3 paintedGlow = vec3(0.0);
    float paintedRoughness = 0.95;
    float clumps = townNoise(townSpot.xz * 0.9 + townSpot.y * 0.7) * 0.55 + townNoise(townSpot.xy * 2.1 + townSpot.z) * 0.45;
    clumps = clumps * 0.6 + townNoise(townSpot.xz * 3.7 + townSpot.y * 3.1) * 0.4;
    float leaves = townNoise(townSpot.xy * 7.0 + townSpot.z * 5.0);
    diffuseColor.rgb *= 0.18 + 1.35 * smoothstep(0.2, 0.8, clumps * 0.7 + leaves * 0.3);`,
}

export function createTownTrees(settings: TownSettings, houses: TownHouse[]) {
  const random = createRandom(97)
  const occupied = new Map<string, TownHouse[]>()
  const cellOf = (x: number, z: number) => `${Math.floor(x / CELL)} ${Math.floor(z / CELL)}`
  for (const house of houses) {
    const cell = cellOf(house.x, house.z - house.depth / 2)
    const residents = occupied.get(cell)
    if (residents) residents.push(house)
    else occupied.set(cell, [house])
  }
  const isBuiltOn = (x: number, z: number, margin: number) => {
    for (const offsetX of [-CELL, 0, CELL]) {
      for (const offsetZ of [-CELL, 0, CELL]) {
        const residents = occupied.get(cellOf(x + offsetX, z + offsetZ))
        if (residents?.some(house => Math.abs(x - house.x) < house.width / 2 + margin && z < house.z + margin && z > house.z - house.depth - margin)) return true
      }
    }
    return false
  }
  const geometry = new IcosahedronGeometry(1, 1)
  const { position } = geometry.attributes
  const leaf = new Vector3()
  for (let vertex = 0; vertex < position.count; vertex++) {
    leaf.fromBufferAttribute(position, vertex)
    leaf.multiplyScalar(1 + 0.13 * Math.sin(leaf.x * 7.3 + leaf.y * 4.1) + 0.11 * Math.sin(leaf.z * 8.7 - leaf.y * 5.9 + 1.2))
    position.setXYZ(vertex, leaf.x, leaf.y, leaf.z)
  }
  const material = settleInTown(new MeshStandardMaterial({ flatShading: false }), settings, treePaint)
  const planted: { matrix: Matrix4; color: Color }[] = []
  const place = new Vector3()
  const size = new Vector3()
  const turn = new Quaternion()
  const upright = new Vector3(0, 1, 0)

  for (let attempt = 0; attempt < COUNT * 14 && planted.length < COUNT; attempt++) {
    const away = random() ** 1.7
    const x = randomBetween(random, -1, 1) * MathUtils.lerp(110, 620, away)
    const z = shoreZ(x) - randomBetween(random, 57, 74 + away * 420)
    if (beyondEdge(x) < 1.5 && z > BACK_EDGE - 3) continue
    if (random() > 0.18 + greenShareAt(x, z)) continue
    const isCypress = random() < 0.24
    const spread = isCypress ? randomBetween(random, 0.8, 1.2) : randomBetween(random, 1.7, 3.4) * (1 + away * 0.8)
    if (isBuiltOn(x, z, spread * 0.7)) continue
    const tall = isCypress ? randomBetween(random, 3.4, 5.2) : spread * randomBetween(random, 0.72, 1)
    place.set(x, townHeight(x, z) + tall * (isCypress ? 0.85 : 1.05), z)
    size.set(spread, tall, spread * randomBetween(random, 0.8, 1.1))
    turn.setFromAxisAngle(upright, random() * Math.PI)
    planted.push({ matrix: new Matrix4().compose(place, turn, size), color: new Color(pickFrom(random, GREENS)) })
  }
  const groves = splitIntoBlocks(planted, ({ matrix: { elements } }) => [elements[12], elements[14]], MOST_IN_ONE_GROVE)

  return {
    meshes: groves.map(grove =>
      plantInstances(
        geometry,
        material,
        grove.map(({ matrix }) => matrix),
        grove.map(({ color }) => color)
      )
    ),
    dispose() {
      geometry.dispose()
      material.dispose()
    },
  }
}
