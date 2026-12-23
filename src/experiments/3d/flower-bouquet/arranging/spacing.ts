import { Vector3 } from 'three'
import { headDirection } from './placement'
import type { HeadPosition } from './placement'

export interface SpacedHead {
  head: HeadPosition
  angularRadius: number
}

const ROUNDS = 80
const CLOSENESS = 0.86
const LOWEST_POLAR = 90

function nudgeApart(first: Vector3, second: Vector3, wanted: number) {
  const angle = first.angleTo(second)
  if (angle >= wanted) return
  const push = (wanted - angle) * 0.4
  const away = first.clone().sub(second).normalize()
  first.addScaledVector(away, push * 0.5).normalize()
  second.addScaledVector(away, -push * 0.5).normalize()
}

function toHead(direction: Vector3, head: HeadPosition): HeadPosition {
  const polar = (Math.acos(Math.min(1, Math.max(-1, direction.y))) * 180) / Math.PI
  const around = (Math.atan2(direction.x, direction.z) * 180) / Math.PI
  return { ...head, polar: Math.min(LOWEST_POLAR, polar), around }
}

export function spaceHeads(heads: SpacedHead[]): HeadPosition[] {
  const directions = heads.map(({ head }) => headDirection(head))
  for (let round = 0; round < ROUNDS; round++) {
    for (let first = 0; first < heads.length; first++) {
      for (let second = first + 1; second < heads.length; second++) {
        const wanted = (heads[first].angularRadius + heads[second].angularRadius) * CLOSENESS
        nudgeApart(directions[first], directions[second], wanted)
      }
      const lowest = Math.cos((LOWEST_POLAR * Math.PI) / 180)
      if (directions[first].y < lowest) directions[first].setY(lowest).normalize()
    }
  }
  return heads.map(({ head }, index) => toHead(directions[index], head))
}
