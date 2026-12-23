import type { Act, Casting } from './casting'
import { isRainy } from './casting'
import type { Path, PathSpot } from './network'
import { groundOn, samplePath } from './network'
import { Beast, sketchBeast } from './quadruped'
import type { Breed } from './quadruped'
import { pickFrom, randomBetween } from '../random'
import type { RandomSource } from '../random'

const COATS: Pick<Breed, 'coat' | 'chest' | 'trim' | 'fabric'>[] = [
  { coat: '#d98a3e', chest: '#f3dcc0', trim: '#b5652a', fabric: 'pinstripe' },
  { coat: '#1d1b1e', chest: '#1d1b1e' },
  { coat: '#8b857c', chest: '#e8e2d8', trim: '#57524c', fabric: 'pinstripe' },
  { coat: '#f0ebe1', chest: '#f7f3ea' },
  { coat: '#2a2628', chest: '#f3efe6' },
  { coat: '#e9dcc4', chest: '#fbf5ea', trim: '#c4722f', fabric: 'blossom' },
]

const DOGS: Omit<Breed, 'kind'>[] = [
  { size: 0.62, legs: 0.62, length: 0.86, girth: 0.2, coat: '#c98f4f', chest: '#f1e2c8', hasFloppyEars: true, collar: '#c9362b' },
  { size: 0.5, legs: 0.36, length: 1.15, girth: 0.21, coat: '#6e3f24', chest: '#b9793f', hasFloppyEars: true, collar: '#2c6aa8' },
  { size: 0.56, legs: 0.66, length: 0.82, girth: 0.18, coat: '#f3eee4', chest: '#ffffff', trim: '#2a2624', fabric: 'blossom', hasFloppyEars: false, collar: '#2f8f7a' },
  { size: 0.72, legs: 0.68, length: 0.9, girth: 0.2, coat: '#2b2725', chest: '#c9a06a', hasFloppyEars: false, collar: '#f0a51f' },
  { size: 0.46, legs: 0.5, length: 0.8, girth: 0.23, coat: '#d9b98a', chest: '#f0dfc2', hasFloppyEars: true, collar: '#7c4a8c' },
  { size: 0.76, legs: 0.66, length: 0.9, girth: 0.21, coat: '#e0b56b', chest: '#f2d9a4', hasFloppyEars: true, collar: '#24303a' },
]

export function adoptDog(casting: Casting, index: number) {
  const row = casting.claimRow()
  const breed: Breed = { kind: 'dog', ...DOGS[index % DOGS.length] }
  sketchBeast({ solid: casting.solid, detail: casting.detail }, breed)
  return new Beast(row, breed)
}

function adoptCat(casting: Casting, index: number) {
  const row = casting.claimRow()
  const breed: Breed = { kind: 'cat', size: 0.4, legs: 0.56, length: 0.86, girth: 0.17, hasFloppyEars: false, ...COATS[index % COATS.length] }
  sketchBeast({ solid: casting.solid, detail: casting.detail }, breed)
  return new Beast(row, breed)
}

type Mode = 'asleep' | 'sitting' | 'stretching' | 'strolling'

export interface Perch {
  x: number
  y: number
  z: number
  heading: number
}

function settle(cat: Beast, mode: Mode, elapsed: number) {
  const { aim } = cat
  cat.wag = 0
  aim.headYaw = 0
  aim.frontReach = 0
  aim.hindReach = 0
  aim.curl = 0
  if (mode === 'asleep') {
    aim.rump = 0.52
    aim.chest = 0.46
    aim.curl = 0.95
    aim.headPitch = 0.75
    aim.tailLift = -0.12
    aim.tailCurl = 0
    aim.frontReach = 0.2
    aim.hindReach = 0.3
    return
  }
  if (mode === 'sitting') {
    aim.rump = 0.46
    aim.chest = 1.12
    aim.hindReach = 0.5
    aim.frontReach = -0.12
    aim.headPitch = 0.02 + Math.sin(elapsed * 0.6 + cat.row) * 0.16
    aim.headYaw = Math.sin(elapsed * 0.35 + cat.row) * 0.9
    aim.tailLift = -0.35
    aim.tailCurl = 0.3
    return
  }
  if (mode === 'stretching') {
    aim.rump = 1.1
    aim.chest = 0.5
    aim.frontReach = 0.85
    aim.hindReach = -0.2
    aim.headPitch = -0.35
    aim.tailLift = 0.95
    aim.tailCurl = 0.4
    return
  }
  aim.rump = 1
  aim.chest = 0.96
  aim.headPitch = 0.08
  aim.tailLift = 0.95
  aim.tailCurl = 0.5
}

export function napOnPerch(casting: Casting, perch: Perch, index: number): Act {
  const cat = adoptCat(casting, index)
  const rank = casting.nextRank()
  const seed = casting.random() * 60
  Object.assign(cat, perch)
  cat.ground = () => perch.y
  casting.beasts.push(cat)
  return {
    update(mood) {
      cat.isWanted = mood.crowd > 0 && rank < mood.crowd + 0.25 && !(isRainy(mood) && index % 2 === 0)
      const moment = (mood.elapsed + seed) % 60
      settle(cat, moment < 34 ? 'asleep' : moment < 39 ? 'stretching' : 'sitting', mood.elapsed)
    },
  }
}

const BEND_REACH = 0.8
const spot: PathSpot = { x: 0, y: 0, z: 0, directionX: 1, directionZ: 0 }
const behind: PathSpot = { ...spot }
const beyond: PathSpot = { ...spot }

export function strollAlong(casting: Casting, path: Path, index: number): Act {
  const cat = adoptCat(casting, index)
  const { random } = casting
  const rank = casting.nextRank()
  const edge = randomBetween(random, 0.5, 0.75) * pickFrom(random, [1, -1])
  let distance = random() * path.length
  let direction = pickFrom(random, [1, -1])
  let mode: Mode = 'strolling'
  let remaining = randomBetween(random, 4, 10)
  cat.ground = (x, z) => groundOn(path, distance, x, z)
  casting.beasts.push(cat)
  const place = () => {
    samplePath(path, distance - BEND_REACH, behind)
    samplePath(path, distance + BEND_REACH, beyond)
    samplePath(path, distance, spot)
    const chordX = beyond.x - behind.x
    const chordZ = beyond.z - behind.z
    const chord = Math.hypot(chordX, chordZ)
    if (chord > 0.01) {
      spot.directionX = chordX / chord
      spot.directionZ = chordZ / chord
    }
    cat.x = spot.x + spot.directionZ * edge
    cat.z = spot.z - spot.directionX * edge
    cat.y = groundOn(path, distance, cat.x, cat.z)
  }
  place()
  return {
    update(mood) {
      cat.isWanted = mood.crowd > 0 && rank < mood.crowd + 0.2 && !isRainy(mood)
      remaining -= mood.frameTime
      if (remaining < 0) {
        mode = nextMode(random, mode)
        remaining = mode === 'strolling' ? randomBetween(random, 5, 12) : mode === 'stretching' ? 3 : randomBetween(random, 8, 20)
        if (random() < 0.4) direction = -direction
      }
      if (mode === 'strolling') {
        distance += direction * 0.55 * mood.frameTime
        if (distance < 0.5 || distance > path.length - 0.5) {
          direction = distance < 0.5 ? 1 : -1
          distance = Math.min(path.length - 0.5, Math.max(0.5, distance))
        }
        place()
        cat.headTowards(Math.atan2(spot.directionX * direction, spot.directionZ * direction), 1 - Math.exp(-4 * mood.frameTime))
      }
      settle(cat, mode, mood.elapsed)
    },
  }
}

function nextMode(random: RandomSource, mode: Mode): Mode {
  if (mode === 'strolling') return pickFrom(random, ['sitting', 'stretching', 'sitting'])
  if (mode === 'stretching') return 'strolling'
  return pickFrom(random, ['stretching', 'strolling'])
}
