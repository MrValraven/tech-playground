import { Matrix4, Vector3 } from 'three'
import type { Performer } from '../../cast/performer'
import type { Capsule } from '../cloth/collisions'
import { CapsuleTrail } from '../cloth/collisions'
import { TICKS_PER_STEP } from '../fringe/fringeChains'
import type { FringeChains } from '../fringe/fringeChains'
import { rememberAll } from '../memory'
import { skirted } from './bodyOutlines'
import { BodyShell } from './bodyShell'

const SKIRT_OVER_THIGH = 0.035
const STANDING = 0.72
const upright = new Vector3(0, 1, 0)
const across = new Vector3()
const ahead = new Vector3()
const centre = new Vector3()
const frame = new Matrix4()

const uprightness = ({ from, to }: Capsule) => (from.y - to.y) / (from.distanceTo(to) + 1e-6)

export class SkirtGuard {
  private readonly shell: BodyShell
  private readonly trail = new CapsuleTrail(2)
  private readonly hips: Capsule
  private readonly thighs: Capsule[]
  private readonly laps: Capsule[]
  private isStanding = true

  constructor({ colliders, physique }: Performer) {
    const named = (name: string) => colliders.filter(limb => limb.name.includes(name))
    this.shell = new BodyShell(physique, skirted)
    this.hips = named('hips')[0]
    this.thighs = named('Thigh')
    this.laps = this.thighs.map(({ from, to, radius }) => ({ from, to, radius: radius + SKIRT_OVER_THIGH }))
  }

  follow(isFirst: boolean) {
    const { from, to } = this.hips
    centre.addVectors(from, to).multiplyScalar(0.5)
    across.subVectors(from, to).setY(0).normalize()
    ahead.crossVectors(across, upright)
    this.shell.follow(frame.makeBasis(across, upright, ahead).setPosition(centre), isFirst)
    this.trail.follow(this.laps, isFirst)
    this.isStanding = this.thighs.some(thigh => uprightness(thigh) > STANDING)
  }

  remember() {
    const { isStanding } = this
    const restoreParts = rememberAll(this.shell.remember(), this.trail.remember())
    return () => {
      restoreParts()
      this.isStanding = isStanding
    }
  }

  keepOut(fringe: FringeChains, progress: number, progressStep: number) {
    if (!fringe.hasJustStepped) return
    const { places, earlier, thickness } = fringe
    this.trail.moveTo(progress, progressStep * TICKS_PER_STEP)
    this.trail.keepOut(places, earlier, thickness, 0.2)
    if (this.isStanding) this.shell.keepOut(places, earlier, thickness, progress, progressStep * TICKS_PER_STEP, 0.2)
  }
}
