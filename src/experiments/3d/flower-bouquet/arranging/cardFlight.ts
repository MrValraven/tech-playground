import { Matrix4, Quaternion, Vector3 } from 'three'
import type { PerspectiveCamera } from 'three'
import { CARD_SIZE } from '../wrapping/card'

const WIDTH_SHARE = 0.84
const HEIGHT_SHARE = 0.5
const FORWARD_OF_BOUQUET = 2.7
const LEAD_RATE = 7.5
const FOLLOW_RATE = 6.2
const LONGEST_SPRING_STEP = 1 / 240
const SETTLED_DISTANCE = 0.0002
const SETTLED_SPEED = 0.002
const WIDEST_LEVELLING = 0.3

function aroundPoint(rest: Matrix4, angle: number) {
  const pivot = new Vector3().setFromMatrixPosition(rest)
  return new Matrix4()
    .makeTranslation(pivot)
    .multiply(new Matrix4().makeRotationY(angle))
    .multiply(new Matrix4().makeTranslation(pivot.negate()))
}

function blend(from: number, to: number, share: number) {
  return from + (to - from) * share
}

export class CardFlight {
  readonly matrix: Matrix4
  isOut = false
  raised = 0
  private lead = 0
  private speed = 0
  private readonly rest: Matrix4

  constructor(rest: Matrix4) {
    this.rest = rest.clone()
    this.matrix = rest.clone()
  }

  get isMoving() {
    return this.raised !== (this.isOut ? 1 : 0)
  }

  bringOut() {
    this.isOut = true
  }

  putBack() {
    this.isOut = false
  }

  step(seconds: number, camera: PerspectiveCamera, turn: number) {
    this.glide(seconds)
    const nearestTurn = Math.atan2(Math.sin(turn), Math.cos(turn))
    const levelling = Math.max(-WIDEST_LEVELLING, Math.min(WIDEST_LEVELLING, -nearestTurn))
    const levelRest = this.rest.clone().premultiply(aroundPoint(this.rest, levelling))
    if (this.raised === 0) {
      this.matrix.copy(levelRest)
      return
    }
    const turnMatrix = new Matrix4().makeRotationY(turn)
    const position = new Vector3()
    const facing = new Quaternion()
    const scale = new Vector3()
    turnMatrix.clone().multiply(levelRest).decompose(position, facing, scale)

    const seen = position.sub(camera.position).applyQuaternion(camera.quaternion.clone().invert())
    const restDepth = -seen.z
    const readingDepth = camera.position.length() - FORWARD_OF_BOUQUET
    const visibleHeight = 2 * Math.tan((camera.fov * Math.PI) / 360)
    const readingSize = Math.min(
      (visibleHeight * camera.aspect * WIDTH_SHARE) / CARD_SIZE.width,
      (visibleHeight * HEIGHT_SHARE) / CARD_SIZE.height,
    )
    const sizeOnScreen = Math.pow(scale.x / restDepth, 1 - this.raised) * Math.pow(readingSize, this.raised)
    const depth = blend(restDepth, readingDepth, 1 - (1 - this.raised) ** 2)
    const lowered = 1 - this.raised
    const place = new Vector3((seen.x / restDepth) * lowered, (seen.y / restDepth) * lowered, -1)
      .multiplyScalar(depth)
      .applyQuaternion(camera.quaternion)
      .add(camera.position)
    this.matrix
      .compose(place, facing.slerp(camera.quaternion, this.raised), scale.setScalar(sizeOnScreen * depth))
      .premultiply(turnMatrix.invert())
  }

  private glide(seconds: number) {
    const goal = this.isOut ? 1 : 0
    const steps = Math.max(1, Math.ceil(seconds / LONGEST_SPRING_STEP))
    const stride = seconds / steps
    for (let step = 0; step < steps; step++) {
      this.lead += (goal - this.lead) * (1 - Math.exp(-LEAD_RATE * stride))
      const pull = FOLLOW_RATE * FOLLOW_RATE * (this.lead - this.raised) - 2 * FOLLOW_RATE * this.speed
      this.speed += pull * stride
      this.raised += this.speed * stride
    }
    if (Math.abs(goal - this.raised) < SETTLED_DISTANCE && Math.abs(this.speed) < SETTLED_SPEED) {
      this.lead = goal
      this.raised = goal
      this.speed = 0
    }
  }
}
