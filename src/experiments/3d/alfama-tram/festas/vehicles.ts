import { CylinderGeometry, ExtrudeGeometry, SphereGeometry, TorusGeometry, Vector2 } from 'three'
import type { BufferGeometry, Matrix4 } from 'three'
import { block, roundedOutline } from '../geometryKit'
import { pickFrom } from '../random'
import { standAt } from './canopies'
import type { Dressing } from './dressing'
import { bentTube, rod, stretched } from './workshop'

function sideProfile(corners: [number, number][], radius: number, thickness: number): BufferGeometry {
  const bevel = 0.03
  return new ExtrudeGeometry(roundedOutline(corners.map(([x, y]) => new Vector2(x, y)), radius), {
    depth: thickness - bevel * 2,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 3,
    curveSegments: 6,
  }).translate(0, 0, -thickness / 2 + bevel)
}

export function parkScooter({ addSturdy, addFine, addSign }: Dressing, frame: Matrix4, color: string) {
  const wheelReach = { front: 0.62, back: -0.55 }
  for (const x of [wheelReach.front, wheelReach.back]) {
    addSturdy(standAt(frame, x, 0.215, 0), 'rubber', '#1e1f22', new TorusGeometry(0.155, 0.058, 8, 20))
    addSturdy(standAt(frame, x, 0.215, 0), 'zinc', '#c9ced0', [
      new CylinderGeometry(0.108, 0.108, 0.05, 16).rotateX(Math.PI / 2),
      new CylinderGeometry(0.03, 0.03, 0.12, 8).rotateX(Math.PI / 2),
    ])
  }
  addSturdy(frame, 'enamel', color, [
    sideProfile([[-0.86, 0.46], [-0.8, 0.68], [-0.12, 0.72], [-0.03, 0.3], [-0.3, 0.25], [-0.52, 0.45]], 0.06, 0.32),
    ...[-1, 1].map(side => stretched(new SphereGeometry(1, 16, 10), 0.32, 0.17, 0.09).translate(-0.5, 0.5, side * 0.16)),
    sideProfile([[-0.1, 0.24], [-0.1, 0.32], [0.36, 0.32], [0.42, 0.24]], 0.03, 0.34),
    new CylinderGeometry(0.21, 0.25, 0.62, 18, 1, true, -1.15 + Math.PI / 2, 2.3).translate(0.2, 0.62, 0),
    stretched(new SphereGeometry(0.225, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), 1, 0.92, 0.46).translate(wheelReach.front, 0.25, 0),
    stretched(new SphereGeometry(0.115, 14, 10), 1, 0.95, 1.05).translate(0.4, 1.0, 0),
  ])
  addSturdy(frame, 'rubber', '#26242a', [
    sideProfile([[-0.84, 0.7], [-0.82, 0.79], [-0.4, 0.8], [-0.1, 0.77], [-0.1, 0.71]], 0.035, 0.28),
    block(0.36, 0.012, 0.26, 0.14, 0.352, 0),
    ...[-1, 1].map(side => rod([0.345, 1.045, side * 0.23], [0.32, 1.045, side * 0.35], 0.019, 8)),
  ])
  addSturdy(frame, 'zinc', '#d3d7d8', [
    rod([wheelReach.front, 0.23, 0.07], [0.42, 0.92, 0.05], 0.017, 7),
    rod([wheelReach.front, 0.23, -0.07], [0.42, 0.92, -0.05], 0.017, 7),
    bentTube([[0.32, 1.045, -0.34], [0.37, 1.05, -0.16], [0.4, 1.07, 0], [0.37, 1.05, 0.16], [0.32, 1.045, 0.34]], 0.012, 14, 6),
    ...[-1, 1].flatMap(side => [
      rod([0.36, 1.05, side * 0.24], [0.35, 1.24, side * 0.32], 0.006, 5),
      new CylinderGeometry(0.058, 0.058, 0.014, 14).rotateZ(Math.PI / 2).translate(0.35, 1.27, side * 0.33),
    ]),
    new CylinderGeometry(0.064, 0.064, 0.03, 16).rotateZ(Math.PI / 2).translate(0.5, 1.005, 0),
    rod([-0.2, 0.26, 0.12], [-0.28, 0, 0.22], 0.012, 6),
    rod([-0.2, 0.26, -0.12], [-0.28, 0, -0.22], 0.012, 6),
    rod([-0.2, 0.22, -0.13], [-0.82, 0.3, -0.17], 0.034, 9, 0.042),
  ])
  addFine(frame, 'ceramic', '#fff6dc', new CylinderGeometry(0.053, 0.053, 0.034, 16).rotateZ(Math.PI / 2).translate(0.503, 1.005, 0))
  addFine(frame, 'enamel', '#d02a22', block(0.03, 0.05, 0.12, -0.875, 0.6, 0))
  const box = standAt(frame, -0.72, 1.04, 0)
  addSturdy(box, 'paint', '#e8a92c', [block(0.46, 0.42, 0.46), block(0.48, 0.05, 0.48, 0, 0.215, 0)])
  addSturdy(box, 'iron', '#30343a', block(0.4, 0.04, 0.3, 0, -0.23, 0))
  addSign('petiscos', 0.42, 0.13, standAt(box, 0, 0.02, 0.2315))
  addSign('petiscos', 0.42, 0.13, standAt(box, 0, 0.02, -0.2315, Math.PI))
  addSign('petiscos', 0.42, 0.13, standAt(box, -0.2315, 0.02, 0, -Math.PI / 2))
}

export function parkBicycle({ addSturdy, addFine, place, random }: Dressing, frame: Matrix4, color: string, hasBasket: boolean) {
  const back = -0.52
  const front = 0.54
  const wheelRadius = 0.335
  for (const x of [back, front]) {
    const wheel = standAt(frame, x, wheelRadius + 0.012, 0)
    addSturdy(wheel, 'rubber', '#222326', new TorusGeometry(wheelRadius, 0.014, 5, 30))
    addFine(wheel, 'zinc', '#cfd3d4', [
      new TorusGeometry(wheelRadius - 0.018, 0.007, 4, 28),
      new CylinderGeometry(0.02, 0.02, 0.09, 8).rotateX(Math.PI / 2),
      ...Array.from({ length: 14 }, (_, spoke) => {
        const angle = (spoke / 14) * Math.PI * 2
        const edge = wheelRadius - 0.02
        return rod([0, 0, spoke % 2 === 0 ? 0.03 : -0.03], [Math.cos(angle) * edge, Math.sin(angle) * edge, 0], 0.0018, 3)
      }),
    ])
    addSturdy(wheel, 'paint', color, new TorusGeometry(wheelRadius + 0.03, 0.016, 4, 14, x === back ? 2.2 : 1.7).rotateZ(x === back ? 0.75 : 0.9))
  }
  const crank: [number, number, number] = [-0.08, 0.29, 0]
  const saddleBase: [number, number, number] = [-0.24, 0.78, 0]
  const headTop: [number, number, number] = [0.34, 0.86, 0]
  const headLow: [number, number, number] = [0.385, 0.68, 0]
  addSturdy(frame, 'paint', color, [
    rod(crank, saddleBase, 0.015, 7),
    rod(crank, headLow, 0.017, 7),
    rod([-0.215, 0.7, 0], headTop, 0.014, 7),
    rod(headLow, headTop, 0.019, 8),
    ...[-1, 1].flatMap(side => [
      rod(crank, [back, wheelRadius, side * 0.05], 0.009, 5),
      rod([-0.21, 0.69, side * 0.012], [back, wheelRadius, side * 0.05], 0.008, 5),
      bentTube([[0.385, 0.68, side * 0.03], [0.44, 0.52, side * 0.045], [front, wheelRadius, side * 0.05]], 0.01, 8, 5),
    ]),
  ])
  addSturdy(frame, 'zinc', '#c7ccce', [
    rod(saddleBase, [-0.265, 0.89, 0], 0.011, 6),
    rod(headTop, [0.32, 0.97, 0], 0.011, 6),
    bentTube([[0.12, 0.98, -0.27], [0.27, 1.0, -0.23], [0.33, 0.97, 0], [0.27, 1.0, 0.23], [0.12, 0.98, 0.27]], 0.01, 18, 5),
    new TorusGeometry(0.085, 0.006, 4, 20).translate(crank[0], crank[1], 0.045),
    rod([-0.08, 0.29, 0.06], [0.0, 0.15, 0.06], 0.008, 5),
    rod([-0.08, 0.29, -0.06], [-0.16, 0.43, -0.06], 0.008, 5),
    rod([-0.1, 0.24, 0.05], [-0.18, 0, 0.17], 0.008, 5),
  ])
  addSturdy(frame, 'wood', '#7a4322', [
    stretched(new SphereGeometry(1, 12, 8), 0.135, 0.035, 0.085).translate(-0.29, 0.915, 0),
    stretched(new SphereGeometry(1, 10, 6), 0.12, 0.024, 0.03).translate(-0.18, 0.915, 0),
    ...[-1, 1].map(side => rod([0.19, 0.99, side * 0.255], [0.08, 0.975, side * 0.28], 0.015, 7)),
  ])
  if (!hasBasket) return
  const basket = standAt(frame, 0.53, 0.76, 0)
  addSturdy(basket, 'wood', '#c08d50', [
    ...[0, 0.06, 0.12, 0.18].map(height => new TorusGeometry(0.14 + height * 0.16, 0.009, 4, 16).rotateX(Math.PI / 2).translate(0, height, 0)),
    new CylinderGeometry(0.165, 0.138, 0.19, 16, 1, true).translate(0, 0.093, 0),
    new CylinderGeometry(0.138, 0.138, 0.01, 16),
  ])
  for (let flower = 0; flower < 9; flower++) {
    const angle = flower * 2.39996
    const reach = Math.sqrt((flower + 0.5) / 9) * 0.12
    place('bloom', standAt(basket, Math.cos(angle) * reach, 0.25 - reach * 0.4, Math.sin(angle) * reach, angle), pickFrom(random, ['#ffd23f', '#e2324a', '#fbf4ea', '#f07fb1']))
  }
  place('sprig', standAt(basket, 0, 0.06, 0), '#5a9640')
}
