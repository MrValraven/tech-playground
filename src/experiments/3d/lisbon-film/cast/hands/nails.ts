import { Vector3 } from 'three'
import { fingerBone, sideSign } from '../body/skeleton'
import type { Side } from '../body/skeleton'
import type { GarmentMesh } from '../body/tailoring/garmentMesh'
import { onlyBone } from '../body/tailoring/influences'
import { mix, smooth } from '../body/turning'
import { FINGER, fingerPlans, knuckleSpots, THUMB_CURL } from './handPlan'
import { fingerDistance } from './handShape'

const NAIL_WRAP = 1.02
const ray = new Vector3()

export function layNails(mesh: GarmentMesh, side: Side, color: string, place: (point: Vector3) => Vector3) {
  fingerPlans.forEach(({ direction, lengths, radii }, finger) => {
    const along = new Vector3(...direction)
    const outward = finger === FINGER.thumb ? new Vector3(...THUMB_CURL).negate() : new Vector3(1, 0, 0)
    outward.addScaledVector(along, -outward.dot(along)).normalize()
    const across = new Vector3().crossVectors(along, outward)
    const knuckle = new Vector3(...knuckleSpots[finger][2])
    const nailLength = lengths[2] * 0.46
    const start = lengths[2] - radii[3] * 0.42 - nailLength
    mesh.sheet({
      joints: onlyBone(fingerBone(side, finger, 2)),
      color,
      fabric: 'nail',
      columns: 8,
      rows: 9,
      isOutlined: false,
      isFlipped: sideSign(side) < 0,
      weaveSize: [1, 1],
      surface: (share, lengthwise, target) => {
        const rounding = Math.sqrt(Math.max(0, 1 - Math.abs(lengthwise * 2 - 1) ** 6))
        const turned = (share - 0.5) * 2 * NAIL_WRAP * mix(0.5, 1, rounding)
        const reach = start + lengthwise * nailLength
        const lifted = 0.00055 * smooth(lengthwise, -0.05, 0.16) + 0.0009 * smooth(lengthwise, 0.82, 1.05) - 0.0007 * smooth(Math.abs(turned), NAIL_WRAP * 0.72, NAIL_WRAP) - 0.0003 * (1 - rounding)
        ray.copy(outward).multiplyScalar(Math.cos(turned)).addScaledVector(across, Math.sin(turned))
        target.copy(knuckle).addScaledVector(along, reach).addScaledVector(ray, radii[3] * 0.8)
        for (let pass = 0; pass < 6; pass++) target.addScaledVector(ray, lifted - fingerDistance(finger, target.x, target.y, target.z, 0))
        return place(target)
      },
    })
  })
}
