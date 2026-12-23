import { BufferAttribute, BufferGeometry, MathUtils, Vector3 } from 'three'
import { acrossStreet } from './terrain'

export function sampleRange(from: number, to: number, step: number) {
  const count = Math.max(1, Math.ceil((to - from) / step))
  return Array.from({ length: count + 1 }, (_, index) => MathUtils.lerp(from, to, index / count))
}

export function loftSections(sections: Vector3[][], uvOf?: (section: number, point: number) => [number, number]) {
  const positions: number[] = []
  const uvs: number[] = []
  const push = (section: number, point: number) => {
    const spot = sections[section][point]
    positions.push(spot.x, spot.y, spot.z)
    if (uvOf) uvs.push(...uvOf(section, point))
  }
  for (let section = 0; section < sections.length - 1; section++) {
    for (let point = 0; point < sections[section].length - 1; point++) {
      push(section, point)
      push(section, point + 1)
      push(section + 1, point)
      push(section + 1, point)
      push(section, point + 1)
      push(section + 1, point + 1)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  if (uvOf) geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
  geometry.computeVertexNormals()
  return geometry
}

export function sweepAlongStreet(from: number, to: number, profile: [number, number][], step = 0.3) {
  const alongs = sampleRange(from, to, step)
  const firstLateral = profile[0][0]
  return loftSections(
    alongs.map(x => profile.map(([lateral, lift]) => acrossStreet(x, lateral, lift))),
    (section, point) => [alongs[section], profile[point][0] - firstLateral]
  )
}
