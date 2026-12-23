import { spots } from '../neighbourhood'
import type { RouteKind, Spot } from '../neighbourhood'
import type { Act, Actor } from './casting'
import { Casting } from './casting'
import { adoptDog, napOnPerch, strollAlong } from './cats'
import { danceTogether } from './dancing'
import { kickAbout } from './football'
import {
  castLine,
  fillCafe,
  gatherAtKiosk,
  keepStall,
  leanFromWindow,
  meetAndChat,
  playFado,
  shareBench,
  sitOnDoorstep,
  takeInView,
  tendGrill,
  waitTables,
} from './gatherings'
import { LANE_WIDTH, createNetwork, isLevelAround, samplePath } from './network'
import type { Path, PathSpot } from './network'
import { createObstacles, isClear, toWorld } from './obstacles'
import type { Obstacle } from './obstacles'
import { flockPigeons } from './pigeons'
import type { Roost } from './pigeons'
import { isCrossingRoute, isInRoad } from './roadSafety'
import { sketchCane, sketchLeash, sketchWheelchair } from './sketchProps'
import type { Age } from './wardrobe'
import { Party } from './walkers'
import type { Aid, Bond } from './walkers'
import { randomBetween } from '../random'

const PEOPLE_COUNT = 160
const PIGEON_COUNT = 24
const STROLLING_CATS = 5

const PULL: Record<RouteKind, number> = { crossing: 0, square: 1.7, quay: 0.55, pavement: 0.6, stairs: 0.8, road: 0 }

const FLAT_KINDS: RouteKind[] = ['quay', 'square']

type Station = (casting: Casting, spot: Spot, index: number) => Act[]

const STATIONS: Record<Spot['kind'], Station> = {
  bench: shareBench,
  busker: playFado,
  cafe: (casting, spot, index) => [...fillCafe(casting, spot), ...(index === 0 ? waitTables(casting, spot) : [])],
  dance: danceTogether,
  doorstep: sitOnDoorstep,
  fishing: castLine,
  football: (casting, spot) => [kickAbout(casting, spot)],
  grill: tendGrill,
  kiosk: gatherAtKiosk,
  marketStall: keepStall,
  viewpoint: takeInView,
  window: leanFromWindow,
}

const PRIORITY: Spot['kind'][] = ['busker', 'dance', 'grill', 'football', 'cafe', 'marketStall', 'kiosk', 'doorstep', 'window', 'fishing', 'viewpoint', 'bench']
const STATIONED_LIMIT = 82

function fillSpots(casting: Casting) {
  const acts: Act[] = []
  const seen = new Map<Spot['kind'], number>()
  for (const kind of PRIORITY) {
    for (const spot of spots.filter(candidate => candidate.kind === kind)) {
      if (casting.actors.length >= STATIONED_LIMIT) return acts
      const index = seen.get(kind) ?? 0
      seen.set(kind, index + 1)
      acts.push(...STATIONS[kind](casting, spot, index))
    }
  }
  return acts
}

const probe: PathSpot = { x: 0, y: 0, z: 0, directionX: 1, directionZ: 0 }

function chatBesidePaths(casting: Casting, paths: Path[], obstacles: Obstacle[], groupCount: number) {
  const { random } = casting
  const acts: Act[] = []
  const roomy = paths.filter(({ route, length }) => route.kind !== 'stairs' && !isCrossingRoute(route) && length > 8)
  for (let attempt = 0, placed = 0; attempt < 500 && placed < groupCount; attempt++) {
    const path = roomy[attempt % roomy.length]
    samplePath(path, random() * path.length, probe)
    const side = random() < 0.5 ? 1 : -1
    const offset = side * (LANE_WIDTH[path.route.kind] + randomBetween(random, 0.9, 1.7))
    const x = probe.x + probe.directionZ * offset
    const z = probe.z - probe.directionX * offset
    if (isInRoad(probe.y, z, 1.3) || !isLevelAround(x, probe.y, z, 1.05) || !isClear(obstacles, x, probe.y, z, 1)) continue
    const size = random() < 0.35 ? 2 : random() < 0.75 ? 3 : 4
    acts.push(...meetAndChat(casting, { x, y: probe.y, z }, size))
    obstacles.push({ x, y: probe.y, z, reach: 0.95 })
    placed++
  }
  return acts
}

interface PartyRecipe {
  ages: Age[]
  bond: Bond
  pace: [number, number]
  aid?: Aid
  hasDog?: boolean
  trade?: 'jogger'
  isHomebody?: boolean
  held?: 'iceCream' | 'flowers' | 'phone'
  kinds?: RouteKind[]
}

const RECIPES: PartyRecipe[] = [
  { ages: ['adult', 'adult'], bond: 'handInHand', pace: [0.85, 1.05] },
  { ages: ['adult'], bond: 'alone', pace: [1.1, 1.45] },
  { ages: ['adult', 'child'], bond: 'handInHand', pace: [0.8, 0.95], isHomebody: true },
  { ages: ['elder'], bond: 'alone', pace: [0.5, 0.68], aid: 'cane' },
  { ages: ['adult'], bond: 'alone', pace: [0.9, 1.15], hasDog: true },
  { ages: ['adult'], bond: 'alone', pace: [1, 1.35] },
  { ages: ['adult', 'adult'], bond: 'sideBySide', pace: [0.85, 1] },
  { ages: ['adult'], bond: 'alone', pace: [0.8, 1], aid: 'wheelchair', isHomebody: true, kinds: FLAT_KINDS },
  { ages: ['adult'], bond: 'alone', pace: [0.9, 1.2], held: 'flowers' },
  { ages: ['adult', 'adult'], bond: 'handInHand', pace: [0.75, 0.95], isHomebody: true, kinds: ['square', 'quay'] },
  { ages: ['child'], bond: 'alone', pace: [1.3, 2.3], isHomebody: true, kinds: ['square'] },
  { ages: ['adult'], bond: 'alone', pace: [2.5, 3], trade: 'jogger', isHomebody: true, kinds: ['quay'] },
  { ages: ['elder', 'elder'], bond: 'handInHand', pace: [0.55, 0.7] },
  { ages: ['adult'], bond: 'alone', pace: [0.95, 1.4] },
  { ages: ['adult'], bond: 'alone', pace: [0.8, 1.1], held: 'phone' },
  { ages: ['adult', 'child'], bond: 'handInHand', pace: [0.75, 0.9] },
  { ages: ['adult'], bond: 'alone', pace: [0.85, 1.1], hasDog: true, isHomebody: true, kinds: ['quay'] },
  { ages: ['child', 'child'], bond: 'sideBySide', pace: [1, 1.2] },
  { ages: ['adult'], bond: 'alone', pace: [0.9, 1.2], held: 'iceCream' },
  { ages: ['adult'], bond: 'alone', pace: [1.05, 1.4] },
]

function choosePath(casting: Casting, paths: Path[], kinds?: RouteKind[]) {
  const choices = paths.filter(({ route }) => !isCrossingRoute(route) && (!kinds || kinds.includes(route.kind)))
  const pool = choices.length > 0 ? choices : paths
  const weights = pool.map(({ route, length }) => length * PULL[route.kind])
  let ticket = casting.random() * weights.reduce((total, weight) => total + weight, 0)
  const index = weights.findIndex(weight => (ticket -= weight) <= 0)
  return pool[Math.max(0, index)]
}

function sendWalkers(casting: Casting, paths: Path[], obstacles: Obstacle[], total: number) {
  const parties: Party[] = []
  let dogs = 0
  for (let index = 0; casting.actors.length < total; index++) {
    const recipe = RECIPES[index % RECIPES.length]
    const rank = casting.nextRank()
    const members: Actor[] = recipe.ages.map((age, member) =>
      casting.enlist(
        rank,
        {
          age,
          trade: recipe.trade,
          held: member === 0 ? recipe.held : undefined,
          isBare: recipe.aid !== undefined || (recipe.ages.length > 1 && member === 1),
          isFree: recipe.aid === undefined && recipe.trade === undefined && !recipe.hasDog,
        },
        canvas => {
          if (recipe.aid === 'cane') sketchCane(canvas)
          if (recipe.aid === 'wheelchair') sketchWheelchair(canvas, '#2f6f9f')
        }
      )
    )
    let dog
    if (recipe.hasDog) {
      dog = adoptDog(casting, dogs++)
      sketchLeash({ solid: casting.solid, detail: casting.detail }, '#a5402f')
      casting.beasts.push(dog)
    }
    const path = choosePath(casting, paths, recipe.kinds)
    parties.push(
      new Party(
        {
          members,
          bond: recipe.bond,
          pace: randomBetween(casting.random, ...recipe.pace),
          path,
          distance: casting.random() * path.length,
          isHomebody: recipe.isHomebody ?? (path.route.kind === 'square' && casting.random() < 0.4),
          aid: recipe.aid,
          dog,
        },
        casting.random,
        obstacles,
        parties
      )
    )
  }
  return parties
}

function findRoosts(paths: Path[], obstacles: Obstacle[]): Roost[] {
  const roosts: Roost[] = []
  const reach = 1.25
  for (const kind of ['square', 'quay'] as const) {
    for (const path of paths.filter(({ route }) => route.kind === kind)) {
      for (let distance = 0; distance < path.length; distance += 1.3) {
        samplePath(path, distance, probe)
        for (const offset of [0, 1.1, -1.1]) {
          const x = probe.x + probe.directionZ * offset
          const z = probe.z - probe.directionX * offset
          const isApart = roosts.every(roost => Math.hypot(roost.x - x, roost.z - z) > 6)
          if (isApart && !isInRoad(probe.y, z, reach + 0.3) && isLevelAround(x, probe.y, z, reach) && isClear(obstacles, x, probe.y, z, 0.7)) roosts.push({ x, y: probe.y, z, reach })
        }
      }
    }
  }
  return roosts.slice(0, 5)
}

function invitePets(casting: Casting, paths: Path[]) {
  const acts: Act[] = []
  const quiet = paths.filter(({ route }) => route.kind === 'stairs' || route.kind === 'pavement')
  for (let index = 0; index < STROLLING_CATS && quiet.length > 0; index++) {
    acts.push(strollAlong(casting, quiet[(index * 5 + 2) % quiet.length], index))
  }
  spots
    .filter(({ kind }) => kind === 'doorstep' || kind === 'viewpoint' || kind === 'fishing')
    .slice(0, 6)
    .forEach((spot, index) => {
      const side = index % 2 === 0 ? 1 : -1
      const { x, y, z } = toWorld(spot, side * (spot.kind === 'fishing' ? 0.75 : 1.05), spot.kind === 'fishing' ? -0.7 : 0)
      acts.push(napOnPerch(casting, { x, y, z, heading: spot.turn + side * 0.7 }, index + 1))
    })
  return acts
}

export function castStreetLife() {
  const casting = new Casting(1755)
  const paths = createNetwork()
  const obstacles = createObstacles()
  const acts = fillSpots(casting)
  acts.push(...chatBesidePaths(casting, paths, obstacles, 5))
  const parties = sendWalkers(casting, paths, obstacles, Math.max(PEOPLE_COUNT, casting.actors.length + 40))
  acts.push(...parties)
  acts.push(...invitePets(casting, paths))
  const roosts = findRoosts(paths, obstacles)
  if (roosts.length > 0) acts.push(flockPigeons(casting, roosts, parties, PIGEON_COUNT))
  return { casting, acts }
}
