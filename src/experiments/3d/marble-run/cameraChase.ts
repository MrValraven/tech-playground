import { MathUtils, Vector3 } from 'three'
import type { Camera } from 'three'
import type { Marble } from './marbleMachine'
import type { MarblePlayback } from './marblePlayback'

const CHASE_DISTANCE = 4
const CHASE_HEIGHT = 1.6
const TRANSITION_RATE = 0.75
const TURN_RATE = 2.2
const FOCUS_RATE = 7
const STEERING_SPEED = 0.45
const LONGEST_FRAME = 0.1

export interface OrbitingControls {
  enabled: boolean
  target: Vector3
  update: () => void
}

interface ChaseMoment {
  camera: Camera
  controls: OrbitingControls
  playback: MarblePlayback
  isFollowing: boolean
  frameSeconds: number
}

function chooseMarble(marbles: readonly Marble[]) {
  let chosen: Marble | null = null
  for (const marble of marbles) {
    if (marble.phase !== 'rolling' || marble.isInTray) continue
    if (!chosen || marble.position.y > chosen.position.y) chosen = marble
  }
  return chosen ?? marbles[0]
}

export function createCameraChase() {
  const homePosition = new Vector3()
  const homeTarget = new Vector3()
  const wantedHeading = new Vector3(0, 0, -1)
  const marblePosition = new Vector3()
  const focus = new Vector3()
  const chasePosition = new Vector3()
  const target = new Vector3()
  let followed: Marble | null = null
  let progress = 0
  let headingAngle = 0

  const aimAt = (marble: Marble) => {
    if (marble.phase === 'riding') {
      wantedHeading.set(-0.35, 0, -1).normalize()
    } else if (Math.hypot(marble.velocity.x, marble.velocity.z) > STEERING_SPEED) {
      wantedHeading.set(marble.velocity.x, 0, marble.velocity.z).normalize()
    }
    return Math.atan2(wantedHeading.x, wantedHeading.z)
  }

  const advance = ({ camera, controls, playback, isFollowing, frameSeconds }: ChaseMoment) => {
    if (!isFollowing && progress === 0) return
    const elapsed = Math.min(frameSeconds, LONGEST_FRAME)
    if (progress === 0) {
      homePosition.copy(camera.position)
      homeTarget.copy(controls.target)
      controls.enabled = false
    }

    const isStarting = !followed
    if (!followed || followed.phase === 'absent') followed = chooseMarble(playback.machine.marbles)
    marblePosition.lerpVectors(followed.previousPosition, followed.position, playback.blend)
    const wantedAngle = aimAt(followed)
    if (isStarting) {
      focus.copy(marblePosition)
      headingAngle = wantedAngle
    }
    const turn = MathUtils.euclideanModulo(wantedAngle - headingAngle + Math.PI, Math.PI * 2) - Math.PI
    headingAngle += turn * (1 - Math.exp(-TURN_RATE * elapsed))
    focus.lerp(marblePosition, 1 - Math.exp(-FOCUS_RATE * elapsed))
    chasePosition.set(
      focus.x - Math.sin(headingAngle) * CHASE_DISTANCE,
      focus.y + CHASE_HEIGHT,
      focus.z - Math.cos(headingAngle) * CHASE_DISTANCE
    )

    progress = MathUtils.clamp(progress + (isFollowing ? 1 : -1) * TRANSITION_RATE * elapsed, 0, 1)
    const share = MathUtils.smootherstep(progress, 0, 1)
    camera.position.lerpVectors(homePosition, chasePosition, share)
    camera.lookAt(target.lerpVectors(homeTarget, focus, share))

    if (progress > 0) return
    controls.target.copy(homeTarget)
    controls.enabled = true
    controls.update()
    followed = null
  }

  return { advance }
}
