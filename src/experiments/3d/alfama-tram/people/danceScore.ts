export const LANE = {
  progress: 0,
  spin: 1,
  followerTurn: 2,
  leaderTurn: 3,
  radius: 4,
  surge: 5,
  gap: 6,
  shift: 7,
  rise: 8,
  lift: 9,
  release: 10,
  leaderGaze: 11,
  followerGaze: 12,
} as const

type Lane = keyof typeof LANE
type Rhythm = readonly number[]

const LANES = Object.keys(LANE) as Lane[]
const LANE_COUNT = LANES.length
const FULL_TURN = Math.PI * 2
const GROWING: readonly Lane[] = ['progress', 'spin', 'followerTurn']

export const createSample = () => new Float64Array(LANE_COUNT)

export const smoothly = (value: number) => {
  const share = Math.min(1, Math.max(0, value))
  return share * share * share * (share * (share * 6 - 15) + 10)
}

interface Footfall {
  landing: number
  width: number
  heel: number
}

interface Passage {
  beats: number
  footfalls: readonly [readonly Footfall[], readonly Footfall[]]
  lanes: Partial<Record<Lane, Rhythm>>
  followerSpin?: Rhythm
}

const step = (landing: number, width: number, heel = 0): Footfall => ({ landing, width, heel })

const WALTZ_STEPS: Passage['footfalls'] = [
  [step(0, 0.09), step(2, 0.075), step(4, 0.125)],
  [step(1, -0.125), step(3, -0.09), step(5, -0.075)],
]

const SWAY_STEPS: Passage['footfalls'] = [
  [step(0, 0.16), step(4, -0.02, 0.34)],
  [step(1, 0.02, 0.34), step(3, -0.16)],
]

const repeat = (rhythm: Rhythm, times: number) => Array.from({ length: times }, () => rhythm).flat()
const portion = (total: number, rhythm: Rhythm) => {
  const sum = rhythm.reduce((amount, value) => amount + value, 0)
  return rhythm.map(value => (value / sum) * total)
}
const doubled = (footfalls: Passage['footfalls']): Passage['footfalls'] => {
  const twice = (steps: readonly Footfall[]) => [...steps, ...steps.map(({ landing, width, heel }) => step(landing + 6, width, heel))]
  return [twice(footfalls[0]), twice(footfalls[1])]
}

const SURGING = [0.85, 1.1, 1, 1.1, 1.1, 0.85]
const SWINGING = [0.11, -0.11, 0.11, -0.11, 0.11, -0.11]
const SWAYING = [0.075, 0.095, 0.08, -0.075, -0.095, -0.08]
const WALTZ_RISE = repeat([-1, 0.35, 0.75], 2)

const PASSAGES = {
  turning: {
    beats: 6,
    footfalls: WALTZ_STEPS,
    lanes: {
      progress: portion(0.31, SURGING),
      spin: portion(3.6, SURGING),
      surge: [0.02, 0.05, 0.04, -0.02, -0.05, -0.04],
      shift: SWINGING,
      rise: WALTZ_RISE,
      followerGaze: [0, 0, 0, 0, 0.2, 0.2],
    },
  },
  drifting: {
    beats: 6,
    footfalls: WALTZ_STEPS,
    lanes: {
      progress: portion(0.38, SURGING),
      spin: portion(1.9, SURGING),
      surge: [0.02, 0.08, 0.08, 0, -0.07, -0.06],
      shift: SWINGING,
      rise: WALTZ_RISE,
      leaderGaze: [0.4, 0.7, 0.9, 0.9, 0.6, 0.3],
      followerGaze: [0.2, 0.6, 0.9, 1, 0.8, 0.4],
    },
  },
  returning: {
    beats: 6,
    footfalls: WALTZ_STEPS,
    lanes: {
      progress: portion(0.3, SURGING),
      spin: portion(-1.9, SURGING),
      surge: [-0.04, -0.09, -0.06, 0.04, 0.09, 0.05],
      shift: SWINGING,
      rise: WALTZ_RISE,
    },
  },
  swaying: {
    beats: 6,
    footfalls: SWAY_STEPS,
    lanes: {
      progress: portion(0.08, repeat([1], 6)),
      spin: portion(0.5, [0.6, 0.6, 1.2, 1.2, 1.2, 1.2]),
      leaderTurn: [0.1, 0.22, 0.2, -0.02, -0.1, -0.04],
      followerTurn: [-0.1, -0.22, -0.2, 0.02, 0.1, 0.04],
      shift: SWAYING,
      rise: [-0.5, 0.15, 0.35, -0.5, 0.15, 0.35],
      leaderGaze: [0.3, 0.8, 1, 1, 0.8, 0.4],
      followerGaze: [0.1, 0.1, 0.3, 0.7, 0.9, 0.5],
    },
  },
  underArm: {
    beats: 12,
    footfalls: doubled(WALTZ_STEPS),
    lanes: {
      progress: portion(0.36, repeat([1], 12)),
      spin: portion(1.5, [1.4, 1.2, 1, 0.8, 0.5, 0.4, 0.4, 0.4, 0.6, 0.9, 1.1, 1.3]),
      leaderTurn: [0, -0.2, -0.45, -0.6, -0.65, -0.65, -0.65, -0.65, -0.6, -0.45, -0.2, 0],
      gap: [0.02, 0.02, 0.01, -0.01, -0.03, -0.03, -0.03, -0.02, 0, 0.03, 0.05, 0.03],
      shift: repeat(SWINGING, 2),
      rise: repeat([-0.7, 0.35, 0.6], 4),
      lift: [0, 0.3, 0.95, 1, 1, 1, 1, 1, 1, 1, 0.45, 0],
      release: [0.1, 0.7, 1, 1, 1, 1, 1, 1, 1, 1, 0.75, 0.1],
      leaderGaze: [0.3, 0.7, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.6],
      followerGaze: [0.2, 0.6, 1, 1, 0.9, 0.7, 0.7, 0.7, 0.9, 1, 1, 0.7],
    },
    followerSpin: portion(-FULL_TURN, [0, 0.1, 0.5, 0.85, 1, 1, 1, 0.85, 0.5, 0.1, 0, 0]),
  },
  openOut: {
    beats: 12,
    footfalls: doubled(WALTZ_STEPS),
    lanes: {
      progress: portion(0.36, repeat([1], 12)),
      spin: portion(1.7, [1.3, 1, 0.8, 0.7, 0.7, 0.7, 0.7, 0.8, 1, 1.2, 1.3, 1.3]),
      gap: [0, 0.06, 0.16, 0.26, 0.31, 0.32, 0.31, 0.26, 0.16, 0.06, 0, 0],
      leaderTurn: [0, 0, -0.15, -0.4, -0.55, -0.6, -0.5, -0.35, -0.15, 0, 0, 0],
      followerTurn: [0, 0, 0.15, 0.4, 0.55, 0.6, 0.5, 0.35, 0.15, 0, 0, 0],
      shift: repeat(SWINGING, 2),
      rise: repeat([-0.8, 0.3, 0.7], 4),
      release: [0, 0.4, 0.95, 1, 1, 1, 1, 1, 0.9, 0.45, 0.05, 0],
      leaderGaze: [0.3, 0.7, 1, 1, 0.9, 0.8, 0.8, 0.9, 1, 1, 0.8, 0.4],
      followerGaze: [0.3, 0.7, 1, 1, 0.8, 0.7, 0.8, 0.9, 1, 1, 0.8, 0.4],
    },
  },
} satisfies Record<string, Passage>

export type PassageName = keyof typeof PASSAGES

export interface DanceManner {
  passages: readonly PassageName[]
  energy: number
  isTurningLeft: boolean
  orbit: number
  drift: number
}

const SWING_BEATS = 0.8
const PIVOT_BEATS = 0.24

export interface FootPhase {
  footfall: number
  travel: number
  placeBeat: number
  aimBeat: number
  heel: number
  swing: number
  sinceLanding: number
  untilLift: number
}

export const createFootPhase = (): FootPhase => ({ footfall: 0, travel: 0, placeBeat: 0, aimBeat: 0, heel: 0, swing: 0, sinceLanding: 0, untilLift: 0 })

class FootTrack {
  readonly footfalls: readonly Footfall[]
  readonly plants: Float64Array
  private readonly latest: Int16Array

  constructor(footfalls: Footfall[], beats: number) {
    const shifted = ({ landing, width, heel }: Footfall, cycles: number) => step(landing + cycles * beats, width, heel)
    this.footfalls = [shifted(footfalls[footfalls.length - 1], -1), ...footfalls, shifted(footfalls[0], 1), shifted(footfalls[1], 1)]
    this.latest = Int16Array.from({ length: beats }, (_, beat) => this.footfalls.findLastIndex(({ landing }) => landing <= beat))
    this.plants = Float64Array.from(this.footfalls, ({ landing }, index) => {
      const next = this.footfalls[index + 1]
      return next ? (landing + next.landing - SWING_BEATS) / 2 : landing
    })
  }

  sharesFloor(index: number, other: FootTrack, otherIndex: number) {
    const lifts = this.footfalls[index + 1].landing - SWING_BEATS
    const otherLifts = other.footfalls[otherIndex + 1].landing - SWING_BEATS
    return this.footfalls[index].landing < otherLifts && other.footfalls[otherIndex].landing < lifts
  }

  read(beat: number, cycleStart: number, phase: FootPhase) {
    const { footfalls, plants } = this
    const local = beat - cycleStart
    const index = this.latest[Math.floor(local)]
    const current = footfalls[index]
    const next = footfalls[index + 1]
    const liftOff = next.landing - SWING_BEATS
    const plant = plants[index]
    const nextPlant = plants[index + 1]
    phase.swing = Math.max(0, (local - liftOff) / SWING_BEATS)
    phase.sinceLanding = local - current.landing
    phase.untilLift = liftOff - local
    const travel = smoothly(phase.swing)
    const pivot = smoothly(phase.sinceLanding / (liftOff - current.landing)) * 2 - 1
    phase.placeBeat = cycleStart + plant + (nextPlant - plant) * travel
    phase.aimBeat = phase.placeBeat + PIVOT_BEATS * (pivot - 2 * travel)
    phase.footfall = index
    phase.travel = travel
    phase.heel = current.heel + (next.heel - current.heel) * travel
  }
}

export class DanceScore {
  readonly beats: number
  private readonly knots: Float64Array
  private readonly growth = new Float64Array(LANE_COUNT)
  readonly tracks: readonly [FootTrack, FootTrack]

  constructor({ passages, energy, isTurningLeft, orbit, drift }: DanceManner) {
    const chosen: Passage[] = passages.map(name => PASSAGES[name])
    this.beats = chosen.reduce((total, { beats }) => total + beats, 0)
    this.knots = new Float64Array(this.beats * LANE_COUNT)
    const amounts: Record<Lane, number> = {
      progress: 1,
      spin: (isTurningLeft ? 1 : -1) * energy,
      followerTurn: 1,
      leaderTurn: 1,
      radius: 1,
      surge: energy,
      gap: 1,
      shift: 0.55 + energy * 0.45,
      rise: energy,
      lift: 1,
      release: 1,
      leaderGaze: 1,
      followerGaze: 1,
    }
    const footfalls: [Footfall[], Footfall[]] = [[], []]
    let start = 0
    for (const passage of chosen) {
      for (let beat = 0; beat < passage.beats; beat++) this.writeBeat(start + beat, beat, passage, amounts, orbit, drift)
      passage.footfalls.forEach((steps, track) => footfalls[track].push(...steps.map(({ landing, width, heel }) => step(landing + start, width, heel))))
      start += passage.beats
    }
    this.tracks = [new FootTrack(footfalls[0], this.beats), new FootTrack(footfalls[1], this.beats)]
    this.balanceProgress()
    this.closeCircle()
  }

  private writeBeat(beat: number, passageBeat: number, passage: Passage, amounts: Record<Lane, number>, orbit: number, drift: number) {
    const { knots, growth } = this
    for (const lane of LANES) {
      const slot = LANE[lane]
      const value = (passage.lanes[lane]?.[passageBeat] ?? 0) * amounts[lane]
      if (lane === 'followerTurn') {
        knots[beat * LANE_COUNT + slot] = growth[slot] + value
        growth[slot] += passage.followerSpin?.[passageBeat] ?? 0
      } else if (GROWING.includes(lane)) {
        knots[beat * LANE_COUNT + slot] = growth[slot]
        growth[slot] += value
      } else if (lane === 'radius') knots[beat * LANE_COUNT + slot] = orbit + Math.sin((beat / this.beats) * FULL_TURN * 3 + drift) * 0.05
      else knots[beat * LANE_COUNT + slot] = value
    }
  }

  private balanceProgress() {
    const { knots, beats } = this
    const pace = this.growth[LANE.progress] / beats
    let stray = 0
    for (let beat = 0; beat < beats; beat++) stray += (knots[beat * LANE_COUNT + LANE.progress] - pace * beat) / beats
    for (let beat = 0; beat < beats; beat++) knots[beat * LANE_COUNT + LANE.progress] -= stray
  }

  private closeCircle() {
    const { knots, growth, beats } = this
    const travelled = growth[LANE.progress]
    const turns = Math.round((growth[LANE.spin] - travelled) / FULL_TURN)
    const stretch = (travelled + turns * FULL_TURN) / growth[LANE.spin]
    growth[LANE.spin] *= stretch
    for (let beat = 0; beat < beats; beat++) knots[beat * LANE_COUNT + LANE.spin] *= stretch
  }

  get pace() {
    return this.growth[LANE.progress] / this.beats
  }

  read(beat: number, sample: Float64Array) {
    const { knots, growth, beats } = this
    const whole = Math.floor(beat)
    const share = beat - whole
    const rest = 1 - share
    const squared = share * share
    const cubed = squared * share
    sample.fill(0)
    for (let offset = 0; offset < 4; offset++) {
      const knot = whole + offset - 1
      const cycle = Math.floor(knot / beats)
      const start = (knot - cycle * beats) * LANE_COUNT
      const weight =
        offset === 0 ? (rest * rest * rest) / 6
        : offset === 1 ? (3 * cubed - 6 * squared + 4) / 6
        : offset === 2 ? (-3 * cubed + 3 * squared + 3 * share + 1) / 6
        : cubed / 6
      for (let lane = 0; lane < LANE_COUNT; lane++) sample[lane] += (knots[start + lane] + growth[lane] * cycle) * weight
    }
  }

  readFoot(track: 0 | 1, beat: number, phase: FootPhase) {
    this.tracks[track].read(beat, Math.floor(beat / this.beats) * this.beats, phase)
  }
}
