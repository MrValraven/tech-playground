import { BufferAttribute, BufferGeometry, Color, MathUtils, Vector3 } from 'three'
import type { District } from './district'
import { block } from './geometryKit'
import { loftSections, sampleRange } from './loft'
import { BACK_RISE, HILLSIDE_FROM, HOUSE_DEPTH, PAVEMENT_EDGE, PLINTH, UPPER_STREET, hillHeight, hillsideHeight, stairwayNamed, trackZ, upperStreetHeight } from './terrain'

const HILL_HOUSE_BACK = -17.25

function layHillLane({ parts }: District) {
  const alongs = sampleRange(PLINTH.left, PLINTH.right, 0.5)
  const backEdge = (x: number) => trackZ(x) - PAVEMENT_EDGE - HOUSE_DEPTH + 0.15
  const surface = alongs.map(x => [new Vector3(x, hillHeight(x), HILL_HOUSE_BACK), new Vector3(x, hillHeight(x), backEdge(x))])
  parts.add('border', loftSections(surface, (section, point) => [surface[section][point].x, surface[section][point].z]), { hasOwnUvs: true })
  parts.add(
    'plaster',
    loftSections(alongs.map(x => [new Vector3(x, hillHeight(x), backEdge(x)), new Vector3(x, hillHeight(x) - BACK_RISE - 0.3, backEdge(x))])),
    { color: '#e9dcc4' }
  )
}

function layUpperStreet({ parts }: District) {
  const alongs = sampleRange(PLINTH.left, PLINTH.right, 0.5)
  const strip = (finish: 'cobbleGround' | 'border' | 'stone', back: number, front: number, lift: number) => {
    const surface = alongs.map(x => [back, front].map(z => new Vector3(x, upperStreetHeight(x) + lift, z)))
    parts.add(finish, loftSections(surface, (section, point) => [surface[section][point].x, surface[section][point].z]), { hasOwnUvs: true })
  }
  strip('cobbleGround', HILLSIDE_FROM - 0.2, HILL_HOUSE_BACK, 0)
  strip('border', UPPER_STREET.from, UPPER_STREET.from + 0.95, 0.015)
  strip('border', UPPER_STREET.to - 0.85, UPPER_STREET.to, 0.015)
  strip('stone', UPPER_STREET.from + 0.95, UPPER_STREET.from + 1.1, 0.03)
  strip('stone', UPPER_STREET.to - 1, UPPER_STREET.to - 0.85, 0.03)
  const embankment = alongs.map(x => [
    new Vector3(x, upperStreetHeight(x), HILL_HOUSE_BACK),
    new Vector3(x, hillHeight(x) - 0.3, HILL_HOUSE_BACK),
  ])
  parts.add('plaster', loftSections(embankment), { color: '#ead9ba' })
}

const GRASS = ['#7d8f45', '#8f9a50', '#6b8040', '#a3a45c'].map(value => new Color(value))
const ROCK = ['#b59a72', '#a58a66', '#c4ab82'].map(value => new Color(value))

function layHillside({ parts }: District) {
  const alongs = sampleRange(PLINTH.left, PLINTH.right, 0.7)
  const depths = sampleRange(PLINTH.back, HILLSIDE_FROM + 0.1, 0.55)
  const climbSide = stairwayNamed('castleClimb').across
  const positions: number[] = []
  const colors: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const paint = new Color()
  for (const z of depths) {
    for (const x of alongs) {
      const isBesideClimb = x > climbSide[0] - 0.5 && x < climbSide[1] + 0.5
      const height = hillsideHeight(x, z)
      const slope = Math.abs(hillsideHeight(x, z + 0.4) - hillsideHeight(x, z - 0.4)) / 0.8
      const mottle = Math.sin(x * 2.3 + z * 1.7) * 0.5 + 0.5
      const grass = GRASS[Math.floor(MathUtils.euclideanModulo(x * 1.7 + z * 2.9, GRASS.length))]
      const rock = ROCK[Math.floor(MathUtils.euclideanModulo(x * 2.1 - z, ROCK.length))]
      paint.copy(grass).lerp(rock, MathUtils.clamp((slope - 0.75) * 0.9 + mottle * 0.3, 0, 1))
      positions.push(x, isBesideClimb ? height - 1.6 : height, z)
      colors.push(paint.r, paint.g, paint.b)
      uvs.push(x, z)
    }
  }
  for (let row = 0; row < depths.length - 1; row++) {
    for (let column = 0; column < alongs.length - 1; column++) {
      const corner = row * alongs.length + column
      indices.push(corner, corner + alongs.length, corner + 1, corner + 1, corner + alongs.length, corner + alongs.length + 1)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3))
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  parts.add('hillside', geometry, { hasOwnUvs: true, hasOwnColors: true })
}

function wallCastleClimb({ parts }: District) {
  const { low, high, across } = stairwayNamed('castleClimb')
  for (const x of [across[0] - 0.3, across[1] + 0.3]) {
    const outer = sampleRange(0, 1, 0.04).map(share => {
      const z = MathUtils.lerp(low.at - 5.2, high.at, share)
      return { z, top: MathUtils.lerp(low.level, high.level, (z - low.at) / (high.at - low.at)) + 0.75 }
    })
    parts.add(
      'plaster',
      loftSections(outer.map(({ z, top }) => [new Vector3(x + 0.18, top - 3.4, z), new Vector3(x + 0.18, top, z), new Vector3(x - 0.18, top, z), new Vector3(x - 0.18, top - 3.4, z)].toReversed())),
      { color: '#e8d6b4' }
    )
    parts.add('stone', loftSections(outer.map(({ z, top }) => [new Vector3(x + 0.26, top, z), new Vector3(x + 0.26, top + 0.1, z), new Vector3(x - 0.26, top + 0.1, z), new Vector3(x - 0.26, top, z)].toReversed())))
  }
  parts.add('stone', block(3.4, 0.2, 1.6, (across[0] + across[1]) / 2, high.level - 0.08, high.at - 0.7))
}

export function buildUpperTown(district: District) {
  layHillLane(district)
  layUpperStreet(district)
  layHillside(district)
  wallCastleClimb(district)
}
