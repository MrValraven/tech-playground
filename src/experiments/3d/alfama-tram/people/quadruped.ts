import type { FabricName, FigureCanvas, Influence, Triple } from './figureMesh'
import type { JointFrames, LimbShape } from './jointFrames'
import { bendLimb, createBasis, setYaw, turnBasis } from './jointFrames'
import { turnFrom, turnTowards } from './figure'
import { ease, glideLevel } from './treads'

const BONE = { rump: 0, chest: 1, head: 2, tail: 3, tailTip: 4, firstLeg: 5, collar: 13, hand: 14 } as const
const NOWHERE: Triple = [0, 0, 0]

export interface Breed {
  kind: 'cat' | 'dog'
  size: number
  legs: number
  length: number
  girth: number
  coat: string
  chest: string
  trim?: string
  fabric?: FabricName
  hasFloppyEars: boolean
  collar?: string
}

interface BeastMeasures {
  height: number
  half: number
  neckRise: number
  neckReach: number
}

const measure = ({ size, legs, length, kind }: Breed): BeastMeasures => ({
  height: size * legs,
  half: (size * length) / 2,
  neckRise: size * (kind === 'dog' ? 0.36 : 0.2),
  neckReach: size * (kind === 'dog' ? 0.2 : 0.22),
})

const legSpots = (breed: Breed, { half }: BeastMeasures): Triple[] => {
  const spread = breed.size * breed.girth * 0.55
  return [
    [spread, 0, half],
    [-spread, 0, half],
    [spread, 0, -half],
    [-spread, 0, -half],
  ]
}

export function sketchBeast(canvas: FigureCanvas, breed: Breed) {
  const measures = measure(breed)
  const { height, half, neckRise, neckReach } = measures
  const { size, girth, coat, trim, fabric, chest: chestColor, kind } = breed
  const isDog = kind === 'dog'
  const wide = size * girth
  const back = height + size * 0.02
  const fur = { color: coat, trim, fabric }
  const spine = (_x: number, _y: number, z: number): Influence => {
    const share = Math.min(1, Math.max(0, (z + half * 0.6) / (half * 1.2)))
    return [
      [BONE.rump, 1 - share],
      [BONE.chest, share],
    ]
  }
  canvas.solid.loft(
    [
      { at: [0, back, -half - size * 0.17], side: wide * 0.4, front: size * 0.1, back: size * 0.12 },
      { at: [0, back, -half], side: wide * 0.86, front: size * 0.17, back: size * 0.19 },
      { at: [0, back + size * 0.02, -half * 0.2], side: wide * 0.88, front: size * 0.15, back: size * (isDog ? 0.13 : 0.19) },
      { at: [0, back, half * 0.7], side: wide, front: size * 0.18, back: size * 0.24 },
      { at: [0, back + size * 0.04, half + size * 0.14], side: wide * 0.72, front: size * 0.15, back: size * 0.17 },
    ],
    { axis: 'z', segments: 9, joints: spine, color: (_x, y) => (y < back - size * 0.13 ? chestColor : coat), trim, fabric, start: 'round', end: 'round' }
  )
  const neck: Influence = [
    [BONE.chest, 0.5],
    [BONE.head, 0.5],
  ]
  const headY = back + neckRise
  const headZ = half + size * 0.08 + neckReach
  canvas.solid.tube([[0, back + size * 0.02, half + size * 0.02], [0, back + neckRise * 0.55, half + size * 0.05 + neckReach * 0.5], [0, headY, headZ]], size * (isDog ? 0.125 : 0.105), { joints: (_x, y) => (y > back + neckRise * 0.75 ? [[BONE.head, 1]] : y > back + neckRise * 0.3 ? neck : [[BONE.chest, 1]]), ...fur }, 7)
  const head: Influence = [[BONE.head, 1]]
  const muzzle = isDog ? 0.32 : 0.15
  canvas.solid.loft(
    [
      { at: [0, headY + size * 0.03, headZ - size * 0.13], side: size * 0.09, front: size * 0.08 },
      { at: [0, headY + size * 0.05, headZ - size * 0.02], side: size * 0.15, front: size * 0.13 },
      { at: [0, headY + size * 0.04, headZ + size * 0.08], side: size * 0.13, front: size * 0.11 },
      { at: [0, headY, headZ + size * 0.16], side: size * 0.075, front: size * 0.055 },
      { at: [0, headY - size * 0.015, headZ + size * muzzle], side: size * 0.05, front: size * 0.04 },
    ],
    { axis: 'z', segments: 8, joints: head, color: (_x, _y, z) => (z > headZ + size * 0.13 ? chestColor : coat), start: 'round', end: 'round' }
  )
  canvas.detail.blob([0, headY + size * 0.01, headZ + size * (muzzle + 0.02)], [size * 0.028, size * 0.022, size * 0.02], { joints: head, color: isDog ? '#1a1514' : '#c9776f' }, 5, 1)
  for (const sign of [1, -1]) {
    canvas.detail.blob([sign * size * 0.075, headY + size * 0.075, headZ + size * 0.115], [size * 0.022, size * 0.026, size * 0.02], { joints: head, color: isDog ? '#17110e' : '#8fae3a' }, 5, 1)
    if (breed.hasFloppyEars) {
      canvas.solid.loft(
        [
          { at: [sign * size * 0.17, headY - size * 0.1, headZ - size * 0.02], side: size * 0.02, front: size * 0.05 },
          { at: [sign * size * 0.17, headY + size * 0.03, headZ - size * 0.02], side: size * 0.024, front: size * 0.075 },
          { at: [sign * size * 0.11, headY + size * 0.13, headZ - size * 0.03], side: size * 0.03, front: size * 0.05 },
        ],
        { segments: 5, joints: head, color: trim ?? coat, start: 'round', end: 'round' }
      )
    } else {
      canvas.solid.loft(
        [
          { at: [sign * size * 0.09, headY + size * 0.11, headZ - size * 0.03], side: size * 0.05, front: size * 0.024 },
          { at: [sign * size * 0.115, headY + size * (isDog ? 0.3 : 0.26), headZ - size * 0.035], side: size * 0.006, front: size * 0.006 },
        ],
        { segments: 5, joints: head, color: coat }
      )
    }
  }
  if (breed.collar) {
    canvas.detail.tube(
      Array.from({ length: 8 }, (_, index): Triple => {
        const angle = (index / 8) * Math.PI * 2
        return [Math.cos(angle) * size * 0.135, back + neckRise * 0.42 - Math.sin(angle) * size * 0.07, half + size * 0.07 + neckReach * 0.4 + Math.sin(angle) * size * 0.12]
      }),
      size * 0.022,
      { joints: neck, color: breed.collar },
      4,
      true
    )
  }
  const tailLength = size * (isDog ? 0.42 : 0.62)
  const tailStart = -half - size * 0.15
  canvas.solid.tube(
    [[0, back + size * 0.06, tailStart], [0, back + size * 0.06, tailStart - tailLength * 0.33], [0, back + size * 0.06, tailStart - tailLength * 0.66], [0, back + size * 0.06, tailStart - tailLength]],
    share => size * (isDog ? 0.05 - share * 0.03 : 0.04 - share * 0.014),
    {
      joints: (_x, _y, z) => {
        const share = Math.min(1, Math.max(0, (tailStart - z) / tailLength))
        return share < 0.2 ? [[BONE.tail, 1]] : [[BONE.tail, 1 - share], [BONE.tailTip, share]]
      },
      color: coat,
      trim,
      fabric,
    },
    5
  )
  legSpots(breed, measures).forEach(([x, , z], index) => {
    const upper = BONE.firstLeg + index * 2
    const knee = height * 0.5
    canvas.solid.loft(
      [
        { at: [x, size * 0.03, z], side: size * 0.045, front: size * 0.05 },
        { at: [x, knee * 0.6, z], side: size * 0.036, front: size * 0.04 },
        { at: [x, knee, z], side: size * 0.045, front: size * 0.05 },
        { at: [x * 0.92, height * 0.86, z], side: size * 0.07, front: size * (index > 1 ? 0.13 : 0.1) },
        { at: [x * 0.8, height * 1.05, z], side: size * 0.06, front: size * 0.09 },
      ],
      {
        segments: 6,
        joints: (_x, y) => {
          const share = Math.min(1, Math.max(0, (y - knee + size * 0.04) / (size * 0.08)))
          return [
            [upper, share],
            [upper + 1, 1 - share],
          ]
        },
        color: (_x, y) => (y < size * 0.12 && breed.trim ? chestColor : coat),
        trim,
        fabric,
      }
    )
    canvas.detail.blob([x, size * 0.03, z + size * 0.03], [size * 0.055, size * 0.032, size * 0.075], { joints: [[upper + 1, 1]], color: chestColor }, 6, 2)
  })
}

const rump = createBasis()
const chest = createBasis()
const head = createBasis()
const tail = createBasis()
const flat = createBasis()
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

export class Beast {
  readonly breed: Breed
  readonly row: number
  private readonly measures: BeastMeasures
  private readonly legs: LimbShape[]
  private readonly stances: Triple[]
  private readonly pivots: { rump: Triple; chest: Triple; head: Triple; tail: Triple; tailTip: Triple }
  x = 0
  y = 0
  z = 0
  heading = 0
  presence = 0
  isWanted = false
  isCrossingRoad = false
  ground: (x: number, z: number) => number = () => this.y
  aim = { rump: 1, chest: 1, headYaw: 0, headPitch: 0, tailLift: 0.3, tailCurl: 0.3, curl: 0, frontReach: 0, hindReach: 0 }
  private shown = { ...this.aim }
  wag = 0
  private phase = 0
  private speed = 0
  private lastX = 0
  private lastZ = 0
  private clock = 0
  private rumpLevel = 0
  private chestLevel = 0
  private isSettled = false
  private readonly pawLevels = [0, 0, 0, 0]
  private readonly pawLiftLevels = [0, 0, 0, 0]
  private readonly isPawDown = [true, true, true, true]
  collarX = 0
  collarY = 0
  collarZ = 0

  constructor(row: number, breed: Breed) {
    this.row = row
    this.breed = breed
    this.measures = measure(breed)
    const { height, half, neckRise, neckReach } = this.measures
    const { size } = breed
    this.stances = legSpots(breed, this.measures)
    this.pivots = {
      rump: [0, height, -half],
      chest: [0, height, half],
      head: [0, height + neckRise * 0.7, half + neckReach * 0.7],
      tail: [0, height + size * 0.08, -half - size * 0.15],
      tailTip: [0, height + size * 0.08, -half - size * 0.15 - size * (breed.kind === 'dog' ? 0.21 : 0.31)],
    }
    this.legs = this.stances.map(([x, , z], index) => ({
      upperJoint: BONE.firstLeg + index * 2,
      lowerJoint: BONE.firstLeg + index * 2 + 1,
      upperPivot: [x, height, z],
      lowerPivot: [x, height * 0.5, z],
      upperLength: height * 0.5,
      lowerLength: height * 0.5 - size * 0.02,
      hingeSign: z > 0 ? 1 : -1,
    }))
  }

  update(frames: JointFrames, frameTime: number) {
    const wanted = this.isWanted ? 1 : 0
    if (this.presence !== wanted) {
      this.presence = clamp(this.presence + (wanted > this.presence ? 1.7 : -1.7) * frameTime, 0, 1)
      if (this.presence === 0) frames.hide(this.row)
    }
    if (this.presence === 0) {
      this.lastX = this.x
      this.lastZ = this.z
      this.isSettled = false
      return
    }
    this.clock += frameTime
    const share = 1 - Math.exp(-5 * frameTime)
    const keys = Object.keys(this.shown) as (keyof typeof this.shown)[]
    for (const key of keys) this.shown[key] += (this.aim[key] - this.shown[key]) * share
    const travelled = Math.hypot(this.x - this.lastX, this.z - this.lastZ)
    this.lastX = this.x
    this.lastZ = this.z
    this.speed += (Math.min(4, travelled / Math.max(frameTime, 0.001)) - this.speed) * (1 - Math.exp(-10 * frameTime))
    this.pose(frames, travelled, frameTime)
  }

  private pose(frames: JointFrames, travelled: number, frameTime: number) {
    const { shown, breed, measures, pivots, heading } = this
    const { size } = breed
    const { height, half } = measures
    const strideLength = height * (1.5 + clamp(this.speed, 0, 2.5) * 0.45)
    this.phase = (this.phase + travelled / strideLength) % 1
    const gait = clamp(this.speed / 0.35, 0, 1)
    const sine = Math.sin(heading)
    const cosine = Math.cos(heading)
    const breath = 1 + Math.sin(this.clock * 1.7 + this.row) * 0.012 * (1 - gait)
    const bounce = Math.abs(Math.sin(this.phase * Math.PI * 2)) * gait * height * 0.04
    const curledHalf = half * (1 - shown.curl * 0.35)
    const rumpX = this.x - sine * curledHalf
    const rumpZ = this.z - cosine * curledHalf
    const chestX = this.x + sine * curledHalf
    const chestZ = this.z + cosine * curledHalf
    const settling = this.isSettled ? 1 - Math.exp(-9 * frameTime) : 1
    this.isSettled = true
    this.rumpLevel += (glideLevel(rumpX, rumpZ, this.ground(rumpX, rumpZ)) - this.rumpLevel) * settling
    this.chestLevel += (glideLevel(chestX, chestZ, this.ground(chestX, chestZ)) - this.chestLevel) * settling
    const rumpY = this.rumpLevel + height * shown.rump * 0.94 * breath + bounce
    const chestY = this.chestLevel + height * shown.chest * 0.94 * breath + bounce
    const pitch = -Math.atan2(chestY - rumpY, curledHalf * 2)

    this.beginFrames(frames)
    turnFrom(rump, heading - shown.curl * 0.9, pitch, 0)
    turnFrom(chest, heading + shown.curl * 0.9, pitch * 0.85, 0)
    frames.write(BONE.rump, rump, rumpX, rumpY, rumpZ, pivots.rump)
    frames.write(BONE.chest, chest, chestX, chestY, chestZ, pivots.chest)

    const neckY = pivots.head[1] - pivots.chest[1]
    const neckZ = pivots.head[2] - pivots.chest[2]
    turnBasis(head, chest, shown.headYaw + shown.curl * 0.8, shown.headPitch - pitch * 0.8 + Math.sin(this.phase * Math.PI * 4) * gait * 0.06, 0)
    const headX = chestX + chest[3] * neckY + chest[6] * neckZ
    const headY = chestY + chest[4] * neckY + chest[7] * neckZ
    const headZ = chestZ + chest[5] * neckY + chest[8] * neckZ
    frames.write(BONE.head, head, headX, headY, headZ, pivots.head)
    this.collarX = headX
    this.collarY = headY - size * 0.02
    this.collarZ = headZ

    const tailY = pivots.tail[1] - pivots.rump[1]
    const tailZ = pivots.tail[2] - pivots.rump[2]
    const swish = Math.sin(this.clock * (4 + this.wag * 14)) * (0.12 + this.wag * 0.5) * (1 - shown.curl)
    turnBasis(tail, rump, swish - shown.curl * 1.5, shown.tailLift + pitch * -0.4, 0)
    const tailX = rumpX + rump[3] * tailY + rump[6] * tailZ
    const tailHeight = rumpY + rump[4] * tailY + rump[7] * tailZ
    const tailDepth = rumpZ + rump[5] * tailY + rump[8] * tailZ
    frames.write(BONE.tail, tail, tailX, tailHeight, tailDepth, pivots.tail)
    const tipReach = pivots.tailTip[2] - pivots.tail[2]
    turnBasis(flat, tail, swish * 0.7 - shown.curl * 1.1, shown.tailCurl, 0)
    frames.write(BONE.tailTip, flat, tailX + tail[6] * tipReach, tailHeight + tail[7] * tipReach, tailDepth + tail[8] * tipReach, pivots.tailTip)

    const duty = clamp(0.64 - this.speed * 0.08, 0.42, 0.64)
    this.stances.forEach(([sideways, , ahead], index) => {
      const isFront = ahead > 0
      const basis = isFront ? chest : rump
      const originX = isFront ? chestX : rumpX
      const originY = isFront ? chestY : rumpY
      const originZ = isFront ? chestZ : rumpZ
      const startX = originX + basis[0] * sideways
      const startY = originY + basis[1] * sideways
      const startZ = originZ + basis[2] * sideways
      const cycle = (this.phase + (index === 0 || index === 3 ? 0 : 0.5) + (isFront ? 0 : 0.04)) % 1
      const isDown = cycle < duty
      const swing = isDown ? 0 : (cycle - duty) / (1 - duty)
      const offset = (isDown ? 0.5 - cycle / duty : swing - 0.5) * duty * strideLength * gait
      const reach = offset + (isFront ? shown.frontReach : shown.hindReach) * height
      const footX = startX + sine * reach
      const footZ = startZ + cosine * reach
      const isTouchingDown = isDown && !this.isPawDown[index]
      if (!isDown && this.isPawDown[index]) this.pawLiftLevels[index] = this.pawLevels[index]
      this.isPawDown[index] = isDown
      if (!isDown || isTouchingDown) {
        const landingReach = isDown ? 0 : (1 - swing) * (1 - duty) * strideLength * (1 + duty / (1 - duty)) * gait
        const landingLevel = this.ground(footX + sine * landingReach, footZ + cosine * landingReach)
        this.pawLevels[index] = this.pawLiftLevels[index] + (landingLevel - this.pawLiftLevels[index]) * (isDown ? 1 : ease(swing * 1.2))
      }
      this.pawLevels[index] += (this.ground(footX, footZ) - this.pawLevels[index]) * (settling === 1 ? 1 : (1 - Math.exp(-12 * frameTime)) * (1 - gait))
      const footY = this.pawLevels[index] + size * 0.02 + Math.sin(swing * Math.PI) * height * 0.24 * gait
      bendLimb(frames, this.legs[index], startX, startY, startZ, footX, footY, footZ, isFront ? -sine : sine, 0.1, isFront ? -cosine : cosine)
    })
  }

  private beginFrames(frames: JointFrames) {
    frames.begin(this.row, this.x, this.y, this.z, this.presence * this.presence * (3 - 2 * this.presence))
  }

  tetherTo(frames: JointFrames, handX: number, handY: number, handZ: number) {
    if (this.presence === 0) return
    this.beginFrames(frames)
    setYaw(flat, 0)
    frames.write(BONE.collar, flat, this.collarX, this.collarY, this.collarZ, NOWHERE)
    frames.write(BONE.hand, flat, handX, handY, handZ, NOWHERE)
  }

  headTowards(heading: number, share: number) {
    this.heading = turnTowards(this.heading, heading, share)
  }
}
