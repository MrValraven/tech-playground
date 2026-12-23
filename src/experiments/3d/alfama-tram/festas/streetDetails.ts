import { CylinderGeometry, IcosahedronGeometry, Vector3 } from 'three'
import type { BufferGeometry, Matrix4 } from 'three'
import { block, latheProfile } from '../geometryKit'
import { standAt } from './canopies'
import type { Dressing } from './dressing'

export function plantPostbox({ addSturdy, addFine, addSign }: Dressing, frame: Matrix4) {
  addSturdy(frame, 'enamel', '#c4231f', [
    latheProfile([[0.24, 0.12], [0.24, 0.16], [0.215, 0.18], [0.215, 1.16], [0.235, 1.18], [0.235, 1.22]], 28),
    latheProfile([[0.265, 1.22], [0.27, 1.26], [0.25, 1.3], [0.19, 1.36], [0.1, 1.41], [0.001, 1.43]], 28),
  ])
  addSturdy(frame, 'iron', '#1f2226', latheProfile([[0.25, 0], [0.25, 0.11], [0.23, 0.12]], 28))
  addFine(frame, 'iron', '#15171a', block(0.22, 0.03, 0.03, 0, 1.08, 0.206))
  addFine(frame, 'enamel', '#a81b18', [block(0.27, 0.025, 0.05, 0, 1.115, 0.21), block(0.25, 0.46, 0.012, 0, 0.62, 0.212)])
  addFine(frame, 'brass', '#dcaa4d', new CylinderGeometry(0.014, 0.014, 0.02, 10).rotateX(Math.PI / 2).translate(0.085, 0.62, 0.222))
  addSign('correio', 0.28, 0.075, standAt(frame, 0, 0.96, 0.222))
}

const pentagonCenters = (() => {
  const { position } = new IcosahedronGeometry(1, 0).attributes
  return Array.from({ length: position.count }, (_, vertex) => new Vector3().fromBufferAttribute(position, vertex))
})()

function findDarkFacets(geometry: BufferGeometry) {
  const { position } = geometry.attributes
  const center = new Vector3()
  const corner = new Vector3()
  return Array.from({ length: position.count / 3 }, (_, facet) => {
    center.set(0, 0, 0)
    for (let vertex = 0; vertex < 3; vertex++) center.add(corner.fromBufferAttribute(position, facet * 3 + vertex))
    center.normalize()
    return pentagonCenters.some(pentagon => pentagon.dot(center) > 0.928)
  })
}

export function restFootball({ addSturdy }: Dressing, frame: Matrix4) {
  const radius = 0.112
  const ball = new IcosahedronGeometry(radius, 5)
  const isDarkFacet = findDarkFacets(ball)
  let paintedVertices = 0
  addSturdy(standAt(frame, 0, radius, 0), 'enamel', '#f6f4ee', ball, (_, __, color) => {
    if (isDarkFacet[Math.floor(paintedVertices / 3)]) color.set('#1d1f24')
    paintedVertices += 1
  })
}
