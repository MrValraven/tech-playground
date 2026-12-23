import { ExtrudeGeometry, Shape, ShapeGeometry, Vector3 } from 'three'
import { buildRailing } from './district'
import type { District } from './district'
import { block } from './geometryKit'
import { loftSections, sampleRange } from './loft'
import { PAVEMENT_EDGE, RETAINING_WALL_Z, TERRACE_LEFT, TERRACE_LEVEL, TERRACE_RIGHT, acrossStreet } from './terrain'

const STEPS = { count: 4, from: 4.1, to: 6.2 }

function layTerrace({ parts }: District) {
  const edge = sampleRange(TERRACE_LEFT, TERRACE_RIGHT, 0.5).map(x => acrossStreet(x, PAVEMENT_EDGE + 0.2, 0))
  const plan = new Shape()
  plan.moveTo(TERRACE_RIGHT, -RETAINING_WALL_Z)
  edge.toReversed().forEach(({ x, z }) => plan.lineTo(x, -z))
  plan.lineTo(edge[0].x, -RETAINING_WALL_Z)
  plan.closePath()
  const body = new ExtrudeGeometry(plan, { depth: 2, bevelEnabled: false }).rotateX(-Math.PI / 2)
  parts.add('plaster', body.translate(0, TERRACE_LEVEL - 2.02, 0), { color: '#f3ecdf' })
  const surface = new ShapeGeometry(plan).rotateX(-Math.PI / 2)
  parts.add('waves', surface.translate(0, TERRACE_LEVEL, 0))
  parts.add(
    'stone',
    loftSections(
      edge.map(({ x, z }) => [
        new Vector3(x, TERRACE_LEVEL, z + 0.3),
        new Vector3(x, TERRACE_LEVEL + 0.05, z + 0.3),
        new Vector3(x, TERRACE_LEVEL + 0.05, z - 0.06),
        new Vector3(x, TERRACE_LEVEL - 0.12, z - 0.06),
      ].toReversed())
    )
  )
  return edge[0]
}

export function buildTerrace(district: District) {
  const { parts } = district
  const corner = layTerrace(district)
  const railZ = RETAINING_WALL_Z
  const railBase = TERRACE_LEVEL + 0.16
  const posts = [TERRACE_LEFT + 0.2, 12.3, 15.5, 18.7, TERRACE_RIGHT - 0.25]
  posts.forEach((x, index) => {
    parts.add('stone', block(0.36, 1.12, 0.36, x, railBase + 0.56, railZ))
    parts.add('stone', block(0.48, 0.1, 0.48, x, railBase + 1.15, railZ))
    if (index > 0) {
      buildRailing(district, new Vector3(posts[index - 1] + 0.2, railBase, railZ), new Vector3(x - 0.2, railBase, railZ), 0.98)
    }
  })
  for (let step = 0; step < STEPS.count; step++) {
    const top = TERRACE_LEVEL - 0.02 - step * 0.19
    parts.add('stone', block(0.42, 1.2, STEPS.to - STEPS.from, TERRACE_LEFT - 0.1 - step * 0.36, top - 0.6, (STEPS.from + STEPS.to) / 2))
  }
  buildRailing(
    district,
    new Vector3(corner.x + 0.12, TERRACE_LEVEL + 0.04, corner.z + 0.2),
    new Vector3(corner.x + 0.12, TERRACE_LEVEL + 0.04, STEPS.from - 0.05),
    0.98
  )
  const slopedRailTo = 13.5
  sampleRange(TERRACE_LEFT + 0.2, slopedRailTo, 1.5).forEach((x, index, spots) => {
    if (index === 0) return
    const from = acrossStreet(spots[index - 1], PAVEMENT_EDGE + 0.32)
    const to = acrossStreet(x, PAVEMENT_EDGE + 0.32)
    buildRailing(district, from.setY(TERRACE_LEVEL + 0.05), to.setY(TERRACE_LEVEL + 0.05), 0.98)
  })
}
